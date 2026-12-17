from dataclasses import dataclass
from typing import List

from app.models.domain import RetrievedChunk


@dataclass
class ConfidenceAssessment:
    level: str  # "High" | "Medium" | "Low" | "None"
    score: float  # 0.0 - 1.0 composite document relevance score
    matched_chunks: int
    matched_documents: int
    similarity_threshold: float
    explanation: str
    disclaimer: str


CONFIDENCE_DISCLAIMER = (
    "Retrieval confidence measures semantic relevance to your knowledge base documents, "
    "not a guarantee of solution correctness."
)


def compute_retrieval_confidence(
    chunks: List[RetrievedChunk],
    similarity_threshold: float = 0.25,
) -> ConfidenceAssessment:
    """Compute documented retrieval confidence from ChromaDB cosine similarity scores.

    Method:
    - max_sim: highest cosine similarity among chunks >= similarity_threshold
    - avg_sim: mean cosine similarity across retrieved chunks
    - doc_count: unique source PDFs retrieved
    - composite = 0.65 * max_sim + 0.35 * avg_sim + min(0.05, 0.02 * max(0, doc_count - 1))

    Bands:
    - High:   max_sim >= 0.50 and composite >= 0.45
    - Medium: max_sim >= 0.35 and composite >= 0.32
    - Low:    chunks exist >= threshold but below Medium band
    - None:   no chunks pass similarity_threshold
    """
    if not chunks:
        return ConfidenceAssessment(
            level="None",
            score=0.0,
            matched_chunks=0,
            matched_documents=0,
            similarity_threshold=round(similarity_threshold, 3),
            explanation="No knowledge base chunks exceeded the similarity threshold.",
            disclaimer=CONFIDENCE_DISCLAIMER,
        )

    scores = [c.similarity_score for c in chunks]
    max_sim = max(scores)
    avg_sim = sum(scores) / len(scores)
    unique_docs = len({c.document_name for c in chunks})
    composite = round(
        min(1.0, 0.65 * max_sim + 0.35 * avg_sim + min(0.05, 0.02 * max(0, unique_docs - 1))),
        4,
    )

    if max_sim >= 0.50 and composite >= 0.45:
        level = "High"
        explanation = (
            f"Strong semantic match (top similarity {max_sim:.2f}) across "
            f"{len(chunks)} chunk(s) from {unique_docs} document(s)."
        )
    elif max_sim >= 0.35 and composite >= 0.32:
        level = "Medium"
        explanation = (
            f"Moderate semantic match (top similarity {max_sim:.2f}) across "
            f"{len(chunks)} chunk(s) from {unique_docs} document(s)."
        )
    else:
        level = "Low"
        explanation = (
            f"Weak semantic match (top similarity {max_sim:.2f} >= threshold "
            f"{similarity_threshold:.2f}). Review sources carefully."
        )

    return ConfidenceAssessment(
        level=level,
        score=composite,
        matched_chunks=len(chunks),
        matched_documents=unique_docs,
        similarity_threshold=round(similarity_threshold, 3),
        explanation=explanation,
        disclaimer=CONFIDENCE_DISCLAIMER,
    )
