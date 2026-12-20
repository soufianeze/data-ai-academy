"""Configuration centralisée de l'application (variables d'environnement / fichier .env)."""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]

DEFAULT_SECRET = "dev-secret-a-changer-absolument-en-production-0123456789"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "DATA & AI ENGINEERING ACADEMY"
    ENVIRONMENT: str = "development"  # development | test | production

    DATABASE_URL: str = "postgresql+psycopg://academy:academy@localhost:5432/academy"

    # Sécurité / authentification
    SECRET_KEY: str = DEFAULT_SECRET
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    COOKIE_NAME: str = "academy_token"
    COOKIE_SECURE: bool = False
    BCRYPT_ROUNDS: int = 12
    ALLOW_REGISTRATION: bool = True
    LOGIN_RATE_LIMIT: int = 10  # tentatives par fenêtre de 5 minutes
    CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    # Fichiers
    CONTENT_DIR: Path = BACKEND_DIR / "content"
    STATIC_DIR: Path = BACKEND_DIR / "app" / "static"
    MEDIA_DIR: Path = BACKEND_DIR / "media"
    MAX_VIDEO_MB: int = 500
    MAX_DATASET_MB: int = 50

    # Initialisation
    ADMIN_EMAIL: str = "admin@academy.example"
    ADMIN_PASSWORD: str = "Admin123!"
    ADMIN_NAME: str = "Administrateur Academy"
    DEMO_DATA: bool = True

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _use_psycopg_driver(cls, value):
        """Accepte les URL postgres:// et postgresql:// des hébergeurs (Neon, Render…) en imposant psycopg 3."""
        if isinstance(value, str):
            value = value.strip()
            for prefix in ("postgres://", "postgresql://"):
                if value.startswith(prefix):
                    return "postgresql+psycopg://" + value[len(prefix):]
        return value

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def _split_origins(cls, value):
        if isinstance(value, str) and not value.strip().startswith("["):
            return [v.strip() for v in value.split(",") if v.strip()]
        return value

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() == "production"

    def check_production_safety(self) -> None:
        """Refuse de démarrer en production avec des secrets par défaut."""
        if not self.is_production:
            return
        if self.SECRET_KEY == DEFAULT_SECRET or len(self.SECRET_KEY) < 32:
            raise RuntimeError("SECRET_KEY doit être définie (32 caractères minimum) en production.")
        if self.ADMIN_PASSWORD == "Admin123!":
            raise RuntimeError("ADMIN_PASSWORD par défaut interdit en production.")


@lru_cache
def get_settings() -> Settings:
    return Settings()
