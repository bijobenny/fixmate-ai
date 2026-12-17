from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.errors import RateLimitExceeded

from app.api import (
    analytics,
    auth,
    chat,
    device_diagnosis,
    diagnosis,
    error_analyzer,
    evaluation,
    history,
    image_analysis,
    knowledge_base,
    troubleshooting,
)
from app.core.config import get_settings
from app.core.security import limiter
from app.database.connection import init_database
from app.rag.ingest import get_chroma_collection, ingest_knowledge_base

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("fixmate.main")
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Initializing FixMate AI SQLite database and migrations...")
    init_database()
    try:
        collection = get_chroma_collection()
        logger.info(
            "ChromaDB collection '%s' ready with %d chunks.",
            settings.CHROMA_COLLECTION_NAME,
            collection.count(),
        )
    except Exception as exc:
        logger.warning("ChromaDB startup check warning: %s", exc)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="2.0.0",
    description="Interactive Evidence-Grounded RAG Technical Diagnosis & Troubleshooting Assistant API",
    lifespan=lifespan,
)

app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(_request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={"detail": f"Rate limit exceeded: {exc.detail}"},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(chat.router)
app.include_router(history.router)
app.include_router(device_diagnosis.router)
app.include_router(diagnosis.router)
app.include_router(image_analysis.router)
app.include_router(error_analyzer.router)
app.include_router(troubleshooting.router)
app.include_router(knowledge_base.router)
app.include_router(analytics.router)
app.include_router(evaluation.router)


@app.get("/api/health", tags=["Health"])
def health_check() -> dict:
    chroma_chunks = 0
    try:
        chroma_chunks = get_chroma_collection().count()
    except Exception:
        chroma_chunks = -1

    gemini_configured = bool(
        settings.GEMINI_API_KEY
        and settings.GEMINI_API_KEY.strip() != "your_gemini_api_key_here"
    )
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": "2.0.0",
        "environment": settings.APP_ENV,
        "chroma_chunks": chroma_chunks,
        "gemini_configured": gemini_configured,
        "gemini_model": settings.GEMINI_MODEL,
        "embedding_model": settings.EMBEDDING_MODEL_NAME,
        "similarity_threshold": settings.SIMILARITY_THRESHOLD,
    }


@app.post("/api/rag/ingest", tags=["RAG Management"])
def trigger_ingestion(force_reindex: bool = False) -> dict:
    stats = ingest_knowledge_base(force_reindex=force_reindex)
    return {"status": "completed", "stats": stats}
