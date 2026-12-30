from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy import URL, make_url

ENV_FILE = Path(__file__).resolve().parent.parent / ".env"


class Settings(BaseSettings):
    """Values read from environment variables or backend/.env.

    Locally, the app builds its database address from the POSTGRES_* values
    (the Docker database). When deployed, DATABASE_URL (the full connection
    string from Neon) is set instead and takes priority.
    """

    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")

    postgres_user: str | None = None
    postgres_password: str | None = None
    postgres_db: str | None = None
    external_database_url: str | None = Field(default=None, validation_alias="DATABASE_URL")
    # Signs simulated payment results. SecretStr hides it if settings are printed.
    payment_signing_secret: SecretStr | None = None
    # Render sets RENDER=true on its servers.
    on_render: bool = Field(default=False, validation_alias="RENDER")

    def database_url(self, database_name: str) -> URL:
        """Address of a database on the local Docker PostgreSQL server."""
        if not (self.postgres_user and self.postgres_password):
            raise RuntimeError(
                "Set DATABASE_URL, or POSTGRES_USER, POSTGRES_PASSWORD and "
                "POSTGRES_DB in backend/.env (see backend/.env.example)."
            )
        return URL.create(
            "postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password,
            host="127.0.0.1",
            port=5432,
            database=database_name,
        )

    def app_database_url(self) -> URL:
        """Address of the database the app uses."""
        if self.external_database_url:
            # Neon gives "postgresql://..."; SQLAlchemy needs to be told to use psycopg 3.
            return make_url(self.external_database_url).set(drivername="postgresql+psycopg")
        return self.database_url(self.postgres_db)


settings = Settings()
