import logging
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from sqlalchemy import select, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.admin import router as admin_router
from app.auth import router as auth_router
from app.closing import settle_deals
from app.database import engine, get_db
from app.migrate import run_migrations
from app.models import Deal
from app.orders import count_orders
from app.orders import router as orders_router
from app.payments import router as payments_router
from app.providers import Provider
from app.providers.base import ProviderError
from app.schemas import DealOut, OrderCounts, deal_to_out
from app.simulated_payments import router as simulated_payments_router

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Runs when the server starts."""
    # Brings the tables up to date. If this fails, the server doesn't start,
    # and Render keeps the previous version running.
    run_migrations(engine)
    yield


app = FastAPI(title="Tolikart API", lifespan=lifespan)
app.include_router(auth_router)
app.include_router(orders_router)
app.include_router(payments_router)
app.include_router(simulated_payments_router)
app.include_router(admin_router)


@app.exception_handler(ProviderError)
def payments_unavailable(request: Request, error: ProviderError) -> JSONResponse:
    logger.error("Payment provider error: %s", error)
    return JSONResponse(
        status_code=503, content={"detail": "Payments aren't available right now"}
    )


# Endpoints that need the database take a parameter of this type.
DbSession = Annotated[Session, Depends(get_db)]


@app.get("/api/health")
def health(db: DbSession):
    """Checks that the API is running and can reach the database."""
    try:
        db.execute(text("SELECT 1"))
    except OperationalError:
        raise HTTPException(status_code=503, detail="Database unavailable")

    return {"status": "ok"}


@app.get("/api/deals")
def list_deals(db: DbSession, provider: Provider) -> list[DealOut]:
    """Returns the current round of every product, with its price levels."""
    settle_deals(db, provider)

    query = (
        select(Deal)
        # Load the linked rows now, instead of running extra queries per deal.
        .options(joinedload(Deal.product), selectinload(Deal.price_levels))
        .where(Deal.closed_at.is_(None))
        # By product, so a new round keeps its place in the list.
        .order_by(Deal.product_id)
    )
    deals = db.scalars(query).all()

    counts = count_orders(db)

    return [deal_to_out(deal, *counts.get(deal.id, OrderCounts())) for deal in deals]


@app.get("/api/deals/{deal_id}")
def get_deal(deal_id: int, db: DbSession, provider: Provider) -> DealOut:
    """Returns one deal, open or closed, or 404 if it doesn't exist."""
    settle_deals(db, provider)

    deal = db.get(Deal, deal_id)

    if deal is None:
        raise HTTPException(status_code=404, detail="Deal not found")

    counts = count_orders(db, deal.id).get(deal.id, OrderCounts())
    return deal_to_out(deal, *counts)
