from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    APP_NAME: str = "FixMate AI Backend"
    APP_ENV: str = "development"
    DEBUG: bool = True
    HOST: str = "0.0.0.0"
    PORT: int = 8000

    # Gemini API Configuration
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    # Security / JWT Configuration
    JWT_SECRET_KEY: str = "fixmate-dev-secret-change-in-production-9f8e7d6c"
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRE_MINUTES: int = 1440
    ADMIN_EMAILS: str = ""

    # CORS
    CORS_ORIGINS: str = "*"

    # Paths
    SQLITE_DB_PATH: str = str(BASE_DIR / "fixmate.db")
    KNOWLEDGE_BASE_DIR: str = str(BASE_DIR.parent / "knowledge_base")
    CHROMA_PERSIST_DIR: str = str(BASE_DIR.parent / "vector_db" / "chroma_db")
    CHROMA_COLLECTION_NAME: str = "fixmate_knowledge_base"
    UPLOAD_DIR: str = str(BASE_DIR / "uploads")

    # Upload Limits
    MAX_IMAGE_SIZE_BYTES: int = 5 * 1024 * 1024  # 5 MB
    MAX_PDF_SIZE_BYTES: int = 15 * 1024 * 1024  # 15 MB

    # RAG Parameters
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"
    CHUNK_SIZE: int = 800
    CHUNK_OVERLAP: int = 100
    RETRIEVAL_TOP_K: int = 4
    SIMILARITY_THRESHOLD: float = 0.25
    HYBRID_FALLBACK_THRESHOLD: float = 0.35

    # Serper Google Search Fallback
    SERPER_API_KEY: str = ""
    SERPER_TIMEOUT_SECONDS: float = 10.0
    SERPER_MAX_RESULTS: int = 8
    SERPER_CACHE_TTL_SECONDS: int = 600
    ENABLE_SAFE_WEB_FETCH: bool = True

    # Rate limits
    RATE_LIMIT_CHAT: str = "30/minute"
    RATE_LIMIT_AUTH: str = "20/minute"

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        raw = self.CORS_ORIGINS.strip()
        if raw == "*" or not raw:
            return ["*"]
        return [o.strip() for o in raw.split(",") if o.strip()]

    @property
    def admin_email_list(self) -> List[str]:
        return [e.strip().lower() for e in self.ADMIN_EMAILS.split(",") if e.strip()]

    def resolve_path(self, raw_path: str) -> Path:
        p = Path(raw_path)
        if p.is_absolute():
            return p
        return (BASE_DIR / p).resolve()


@lru_cache()
def get_settings() -> Settings:
    return Settings()
