import time
from typing import Any, Dict, List

from app.core.config import get_settings
from app.database.models import EvaluationRepository
from app.rag.generator import (
    GeminiConfigurationError,
    GeminiGenerationError,
    generate_basic_ungrounded_response,
    generate_rag_response,
)
from app.rag.retriever import retrieve_relevant_chunks
from app.schemas.advanced import EvaluationRunRequest

# Reproducible benchmark dataset aligned with the FixMate AI knowledge base
EVALUATION_DATASET: List[Dict[str, Any]] = [
    {
        "id": "eval-1",
        "question": "My laptop is running very slowly and the cooling fan is loud.",
        "category": "computer",
        "expected_documents": ["sample_computer_troubleshooting_guide.pdf"],
    },
    {
        "id": "eval-2",
        "question": "Wi-Fi is connected but websites will not load.",
        "category": "network",
        "expected_documents": ["sample_network_wifi_troubleshooting_guide.pdf"],
    },
    {
        "id": "eval-3",
        "question": "My wireless printer shows Offline even though it is powered on.",
        "category": "printer",
        "expected_documents": ["sample_printer_troubleshooting_guide.pdf"],
    },
    {
        "id": "eval-4",
        "question": "My smartphone is overheating and battery drains fast.",
        "category": "mobile",
        "expected_documents": ["sample_mobile_troubleshooting_guide.pdf"],
    },
    {
        "id": "eval-5",
        "question": "Application fails to launch with VCRUNTIME140.dll was not found.",
        "category": "software",
        "expected_documents": ["sample_software_troubleshooting_guide.pdf"],
    },
    {
        "id": "eval-6",
        "question": "I installed fastapi with pip but Python throws ModuleNotFoundError.",
        "category": "programming",
        "expected_documents": ["sample_programming_errors_guide.pdf"],
    },
]

METHODOLOGY_NOTE = (
    "Automated retrieval metrics (Precision@K, Recall@K, MRR, Source Match Rate) are computed "
    "deterministically from ChromaDB cosine search against verified ground-truth source documents. "
    "Basic Gemini baseline responses (Mode A) have 0 source citations because no retrieval is performed. "
    "Answer relevance and human resolution success require human/rubric evaluation and are not fabricated."
)


class EvaluationService:
    @staticmethod
    def get_dataset() -> Dict[str, Any]:
        return {
            "dataset": EVALUATION_DATASET,
            "total_cases": len(EVALUATION_DATASET),
            "methodology_note": METHODOLOGY_NOTE,
        }

    @staticmethod
    def run_evaluation(payload: EvaluationRunRequest) -> Dict[str, Any]:
        k = payload.top_k
        threshold = payload.similarity_threshold
        settings = get_settings()
        has_key = bool(
            settings.GEMINI_API_KEY
            and settings.GEMINI_API_KEY.strip() != "your_gemini_api_key_here"
        )

        case_results: List[Dict[str, Any]] = []
        precisions: List[float] = []
        recalls: List[float] = []
        mrrs: List[float] = []
        rag_latencies: List[float] = []
        basic_latencies: List[float] = []
        source_hits = 0

        for item in EVALUATION_DATASET:
            expected = set(item["expected_documents"])

            # Mode B: FixMate AI RAG retrieval (+ optional live Gemini generation)
            t0 = time.perf_counter()
            retrieved = retrieve_relevant_chunks(
                query=item["question"],
                category=item["category"],
                top_k=k,
                similarity_threshold=threshold,
            )

            rag_answer_preview = ""
            if payload.include_live_gemini and has_key and retrieved:
                try:
                    ans, _ = generate_rag_response(
                        question=item["question"],
                        retrieved_chunks=retrieved,
                        language="en",
                    )
                    rag_answer_preview = ans[:220]
                except (GeminiConfigurationError, GeminiGenerationError) as exc:
                    rag_answer_preview = f"Gemini error: {exc}"

            rag_ms = round((time.perf_counter() - t0) * 1000.0, 2)
            rag_latencies.append(rag_ms)

            # Deduplicate retrieved document names while preserving rank order
            ranked_docs: List[str] = []
            for ch in retrieved:
                if ch.document_name not in ranked_docs:
                    ranked_docs.append(ch.document_name)

            # Chunk-level Precision@K and doc-level Recall@K + MRR
            relevant_chunks = sum(1 for ch in retrieved if ch.document_name in expected)
            precision_at_k = (
                round(relevant_chunks / len(retrieved), 4) if retrieved else 0.0
            )
            matched_docs = expected.intersection(ranked_docs)
            recall_at_k = round(len(matched_docs) / len(expected), 4) if expected else 0.0

            rr = 0.0
            for rank_idx, doc_name in enumerate(ranked_docs, start=1):
                if doc_name in expected:
                    rr = round(1.0 / rank_idx, 4)
                    break

            if matched_docs:
                source_hits += 1

            precisions.append(precision_at_k)
            recalls.append(recall_at_k)
            mrrs.append(rr)

            # Mode A: Basic Gemini without RAG (only if requested and key configured)
            basic_preview = "Skipped (enable include_live_gemini to benchmark Mode A LLM call)."
            basic_ms = 0.0
            if payload.include_live_gemini and has_key:
                tb0 = time.perf_counter()
                try:
                    basic_preview = generate_basic_ungrounded_response(
                        question=item["question"], language="en"
                    )[:220]
                except (GeminiConfigurationError, GeminiGenerationError) as exc:
                    basic_preview = f"Gemini error: {exc}"
                basic_ms = round((time.perf_counter() - tb0) * 1000.0, 2)
                basic_latencies.append(basic_ms)

            case_results.append(
                {
                    "id": item["id"],
                    "question": item["question"],
                    "category": item["category"],
                    "expected_documents": list(expected),
                    "retrieved_documents": ranked_docs,
                    "top_similarity": retrieved[0].similarity_score if retrieved else 0.0,
                    "precision_at_k": precision_at_k,
                    "recall_at_k": recall_at_k,
                    "reciprocal_rank": rr,
                    "rag_latency_ms": rag_ms,
                    "basic_latency_ms": basic_ms,
                    "rag_answer_preview": rag_answer_preview,
                    "basic_answer_preview": basic_preview,
                }
            )

        n = len(EVALUATION_DATASET)
        avg_p = round(sum(precisions) / n, 4) if n else 0.0
        avg_r = round(sum(recalls) / n, 4) if n else 0.0
        avg_mrr = round(sum(mrrs) / n, 4) if n else 0.0
        avg_rag_ms = round(sum(rag_latencies) / n, 2) if n else 0.0
        avg_basic_ms = (
            round(sum(basic_latencies) / len(basic_latencies), 2)
            if basic_latencies
            else 0.0
        )
        source_match_rate = round(source_hits / n, 4) if n else 0.0

        saved = EvaluationRepository.save_run(
            run_name=payload.run_name,
            dataset_size=n,
            top_k=k,
            avg_precision_at_k=avg_p,
            avg_recall_at_k=avg_r,
            avg_mrr=avg_mrr,
            avg_rag_latency_ms=avg_rag_ms,
            avg_basic_latency_ms=avg_basic_ms,
            rag_source_match_rate=source_match_rate,
            results=case_results,
            methodology_note=METHODOLOGY_NOTE,
        )
        return saved

    @staticmethod
    def list_runs() -> Dict[str, Any]:
        runs = EvaluationRepository.list_runs(limit=10)
        return {"runs": runs, "total": len(runs)}
