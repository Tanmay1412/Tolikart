"""Alembic runs this file for every command. It connects to the app's database."""

from alembic import context

from app.database import engine
from app.models import Base


def migrate(connection) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


# app/migrate.py passes its own connection. The alembic command doesn't.
connection = context.config.attributes.get("connection")
if connection is not None:
    migrate(connection)
else:
    with engine.connect() as connection:
        migrate(connection)
