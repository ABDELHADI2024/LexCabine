from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    PROJECT_NAME: str = "LexCabinet.ma"
    VERSION: str = "0.1.0"
    API_V1_STR: str = "/api/v1"
    
    # Database - SQLite for local MVP, switch to PostgreSQL later
    DATABASE_URL: str = "sqlite:///./cabinet_v1.db"
    
    # Supabase (optionnel) : Storage cloud pour les pieces televersees
    # STORAGE_BACKEND=supabase + SUPABASE_URL (https://<ref>.supabase.co) + SUPABASE_SERVICE_KEY (Settings > API)
    STORAGE_BACKEND: str = "local"
    SUPABASE_URL: str = ""
    SUPABASE_SERVICE_KEY: str = ""
    STORAGE_BUCKET: str = "pieces"

    # Security
    SECRET_KEY: str = "change-this-secret-key-in-production-lexcabinet-maroc-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    
    # CORS
    BACKEND_CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    
    class Config:
        env_file = ".env"
        case_sensitive = True


@lru_cache()
def get_settings() -> Settings:
    return Settings()
