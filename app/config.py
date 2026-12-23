from pydantic import model_validator
from pydantic_settings import BaseSettings

_MIN_SECRET_LENGTH = 32


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://tellingtree:tellingtree_dev_password@localhost:5432/tellingtree_db"
    environment: str = "development"

    jwt_secret_key: str = "dev-secret-key-change-in-prod"
    jwt_algorithm: str = "HS256"
    jwt_access_token_expire_minutes: int = 30
    jwt_refresh_token_expire_minutes: int = 60 * 24 * 7

    cors_origins: list[str] = ["http://localhost:3000", "http://localhost:5173"]

    max_upload_size_bytes: int = 100 * 1024 * 1024       # 100 MB general limit
    max_gedcom_size_bytes: int = 50 * 1024 * 1024        # 50 MB for GEDCOM files
    max_zip_backup_size_bytes: int = 2 * 1024 * 1024 * 1024  # 2 GB for ZIP backups
    storage_path: str = "storage/media"

    # Email (Brevo SMTP relay — leave blank to disable email features)
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_name: str = "TellingTree"
    smtp_from_email: str = ""
    app_url: str = "http://localhost"  # Base URL for reset links

    # Only enable behind a proxy that overwrites X-Forwarded-For with the real client IP
    trust_proxy_headers: bool = False

    model_config = {"env_file": ".env", "extra": "ignore"}

    @model_validator(mode="after")
    def _check_production_secret(self):
        if self.environment == "production" and (
            len(self.jwt_secret_key) < _MIN_SECRET_LENGTH
        ):
            raise ValueError(
                f"JWT_SECRET_KEY must be a random value of at least {_MIN_SECRET_LENGTH} characters in production. "
                "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(64))\""
            )
        return self


settings = Settings()
