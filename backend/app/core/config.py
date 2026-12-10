import os
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "NusaJalur Backend"
    PROJECT_SLUG: str = "matchabaobei"
    ENVIRONMENT: str = "production"
    DEBUG: bool = False

    HOST: str = "0.0.0.0"
    PORT: int = 8000
    BASE_URL: str = "https://matchabaobei.stei.fun"
    API_V1_PREFIX: str = "/api/v1"

    # JWT Authentication
    JWT_SECRET_KEY: str = "supersecretjwtkey_matchabaobei_tst2026_change_in_production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours

    # Database Configuration (SQLite WAL mode)
    DATABASE_URL: str = "sqlite:///./data/nusajalur.db"

    # B2B Server-to-Server X-API-Key
    DEFAULT_API_KEY: str = "nj_live_matchabaobei_tst2026_secret_key"
    DEFAULT_API_KEY_NAME: str = "Belva Health & Wellbeing Group"

    # Cloudflare Tunnel
    TUNNEL_TOKEN: Optional[str] = None

    # Service area: trail lists only show this city (empty = all cities).
    # Older Jakarta rows stay in the database but are no longer listed.
    SERVICE_CITY: str = "Bandung"

    # Partner Integrations (Kel 1, Kel 2, Kel 3) - Server-side only
    KEL1_BASE_URL: str = "https://bertigasamatitut.stei.fun"
    KEL1_API_KEY: Optional[str] = None
    WEATHER_BASE_URL: str = "https://api.open-meteo.com/v1/forecast"
    KEL2_BASE_URL: str = "https://coffee.stei.fun"
    KEL2_API_KEY: Optional[str] = None
    KEL3_BASE_URL: str = "https://ciciclaypot.stei.fun"
    KEL3_API_KEY: Optional[str] = None
    PARTNER_TIMEOUT_SECONDS: float = 4.0

    # Where partner data comes from:
    #   local  = this service calls Kel 1/2/3 & Open-Meteo itself (original behaviour, default)
    #   remote = ask the integration service on Proxmox CT 101 (partner keys live there only)
    INTEGRATION_MODE: str = "local"
    INTEGRATION_URL: Optional[str] = None  # e.g. http://100.x.y.z:8100 (Tailscale IP of CT 101)
    INTEGRATION_INTERNAL_KEY: Optional[str] = None  # shared secret, same as INTERNAL_KEY on CT 101
    INTEGRATION_TIMEOUT_SECONDS: float = 12.0

    # Keep the last good partner data on disk (next to the database) so it survives restarts.
    # Empty path = partner_cache.db in the same folder as DATABASE_URL.
    PARTNER_CACHE_PERSIST: bool = True
    PARTNER_CACHE_PATH: str = ""

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )


settings = Settings()
