from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    SERVICE_NAME: str = "NusaJalur Integration Service"
    VERSION: str = "1.0.0"

    # Shared secret with the core service on the STB. Every /v1 and /log request must send it
    # as X-Internal-Key. Empty = the service refuses all data requests (fail closed).
    INTERNAL_KEY: Optional[str] = None

    # Partner APIs. Keys live only here (CT 101), never on the STB or in the app.
    KEL1_BASE_URL: str = "https://bertigasamatitut.stei.fun"
    KEL1_API_KEY: Optional[str] = None
    KEL2_BASE_URL: str = "https://coffee.stei.fun"
    KEL2_API_KEY: Optional[str] = None
    KEL3_BASE_URL: str = "https://ciciclaypot.stei.fun"
    KEL3_API_KEY: Optional[str] = None
    WEATHER_BASE_URL: str = "https://api.open-meteo.com/v1/forecast"

    # Resilience
    PARTNER_TIMEOUT_SECONDS: float = 5.0
    RETRY_DELAY_SECONDS: float = 0.3
    CACHE_MAX_ENTRIES: int = 300
    LOG_MAX_ENTRIES: int = 200
    # Last good partner data on disk (Docker volume), so it survives restarts. Empty = memory only.
    CACHE_PATH: str = "data/partner_cache.db"
    CACHE_DISK_MAX_ENTRIES: int = 1000

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
