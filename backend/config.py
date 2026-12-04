"""Application configuration loaded from environment variables and .env."""

from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path


def _load_dotenv_file(env_path: Path) -> None:
    """Load key=value pairs from a .env file without overriding OS env vars."""
    if not env_path.is_file():
        return

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip()

        if len(value) >= 2 and (
            (value.startswith('"') and value.endswith('"'))
            or (value.startswith("'") and value.endswith("'"))
        ):
            value = value[1:-1]

        if key:
            os.environ.setdefault(key, value)


@dataclass(frozen=True)
class Settings:
    """Typed application settings."""

    app_name: str
    app_env: str
    log_level: str
    db_host: str
    db_port: int
    db_name: str
    db_user: str
    db_password: str
    database_url: str | None
    cors_origins: list[str]
    admin_api_key: str

    def db_connect_kwargs(self) -> dict[str, object]:
        """Return safe connection arguments for psycopg.connect."""
        if self.database_url:
            return {"conninfo": self.database_url}
        return {
            "host": self.db_host,
            "port": self.db_port,
            "dbname": self.db_name,
            "user": self.db_user,
            "password": self.db_password,
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Load and cache settings from backend/.env and environment variables."""
    backend_dir = Path(__file__).resolve().parent
    _load_dotenv_file(backend_dir / ".env")

    raw_origins = os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    )
    cors_origins = [
        origin.strip() for origin in raw_origins.split(",") if origin.strip()
    ]

    return Settings(
        app_name=os.getenv("APP_NAME", "NER Landslide Risk Monitoring API"),
        app_env=os.getenv("APP_ENV", "development"),
        log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
        db_host=os.getenv("DB_HOST", "localhost"),
        db_port=int(os.getenv("DB_PORT", "5432")),
        db_name=os.getenv("DB_NAME", "ner_landslide"),
        db_user=os.getenv("DB_USER", "postgres"),
        db_password=os.getenv("DB_PASSWORD", ""),
        database_url=os.getenv("DATABASE_URL") or None,
        cors_origins=cors_origins,
        admin_api_key=os.getenv("ADMIN_API_KEY", ""),
    )
