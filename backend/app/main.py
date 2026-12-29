from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException
from sqlalchemy import select, text
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.auth import router as auth_router
from app.database import engine, get_db
from app.models import Base, Deal
from app.schemas import DealOut, deal_to_out


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Runs when the server starts."""
    # Creates tables that don't exist yet. It never changes existing tables.
    Base.metadata.create_all(engine)
    yield


app = FastAPI(title="Tolikart API", lifespan=lifespan)
app.include_router(auth_router)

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
def list_deals(db: DbSession) -> list[DealOut]:
    """Returns every deal with its product and price levels."""
    query = (
        select(Deal)
        # Load the linked rows now, instead of running extra queries per deal.
        .options(joinedload(Deal.product), selectinload(Deal.price_levels))
        .order_by(Deal.id)
    )
    deals = db.scalars(query).all()

    return [deal_to_out(deal) for deal in deals]


@app.get("/api/deals/{deal_id}")
def get_deal(deal_id: int, db: DbSession) -> DealOut:
    """Returns one deal, or 404 if it doesn't exist."""
    deal = db.get(Deal, deal_id)

    if deal is None:
        raise HTTPException(status_code=404, detail="Deal not found")

    return deal_to_out(deal)
    
