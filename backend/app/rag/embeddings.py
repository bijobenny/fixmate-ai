import threading
from typing import List

from sentence_transformers import SentenceTransformer

from app.core.config import get_settings

_model_lock = threading.Lock()
_cached_model: SentenceTransformer | None = None
_cached_model_name: str | None = None


def get_embedding_model() -> SentenceTransformer:
    """Thread-safe lazy singleton loader for SentenceTransformer embedding model."""
    global _cached_model, _cached_model_name
    settings = get_settings()
    model_name = settings.EMBEDDING_MODEL_NAME

    if _cached_model is not None and _cached_model_name == model_name:
        return _cached_model

    with _model_lock:
        if _cached_model is None or _cached_model_name != model_name:
            _cached_model = SentenceTransformer(model_name)
            _cached_model_name = model_name
    return _cached_model


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Convert a list of text chunks into normalized dense vector embeddings."""
    if not texts:
        return []
    model = get_embedding_model()
    vectors = model.encode(
        texts,
        normalize_embeddings=True,
        show_progress_bar=False,
    )
    return [vec.tolist() for vec in vectors]


def embed_query(query: str) -> List[float]:
    """Convert a user query string into a normalized embedding vector."""
    model = get_embedding_model()
    vector = model.encode(
        [query],
        normalize_embeddings=True,
        show_progress_bar=False,
    )[0]
    return vector.tolist()
