from typing import List, Optional

from app.core.config import get_settings
from app.models.domain import RetrievedChunk
from app.rag.embeddings import embed_query
from app.rag.ingest import get_chroma_collection


def retrieve_relevant_chunks(
    query: str,
    category: Optional[str] = None,
    top_k: Optional[int] = None,
    similarity_threshold: Optional[float] = None,
) -> List[RetrievedChunk]:
    """Perform semantic search in ChromaDB and return chunks passing similarity threshold."""
    settings = get_settings()
    k = top_k or settings.RETRIEVAL_TOP_K
    threshold = (
        similarity_threshold
        if similarity_threshold is not None
        else settings.SIMILARITY_THRESHOLD
    )

    collection = get_chroma_collection()
    if collection.count() == 0:
        return []

    query_vector = embed_query(query)
    n_results = min(k, collection.count())

    where_filter = None
    if category and category != "general":
        where_filter = {"category": category}

    raw = collection.query(
        query_embeddings=[query_vector],
        n_results=n_results,
        where=where_filter,
        include=["documents", "metadatas", "distances"],
    )

    # Fallback across all categories if category-filtered query yielded no results
    if (
        where_filter is not None
        and (not raw.get("documents") or not raw["documents"][0])
    ):
        raw = collection.query(
            query_embeddings=[query_vector],
            n_results=n_results,
            include=["documents", "metadatas", "distances"],
        )

    docs = raw.get("documents", [[]])[0]
    metas = raw.get("metadatas", [[]])[0]
    dists = raw.get("distances", [[]])[0]
    ids = raw.get("ids", [[]])[0]

    results: List[RetrievedChunk] = []
    for chunk_id, doc_text, meta, dist in zip(ids, docs, metas, dists):
        similarity = round(max(0.0, 1.0 - float(dist)), 4)
        if similarity >= threshold:
            results.append(
                RetrievedChunk(
                    chunk_id=str(chunk_id),
                    text=str(doc_text),
                    document_name=str(meta.get("document_name", "Unknown")),
                    category=str(meta.get("category", "general")),
                    page_number=int(meta.get("page_number", 1)),
                    similarity_score=similarity,
                )
            )

    # If category filter only returned below-threshold chunks, check global search once
    if not results and where_filter is not None:
        return retrieve_relevant_chunks(
            query=query,
            category=None,
            top_k=k,
            similarity_threshold=threshold,
        )

    results.sort(key=lambda c: c.similarity_score, reverse=True)
    return results
