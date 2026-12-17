import json
from typing import Any, Dict, List, Optional

from app.database.connection import get_db_connection


class DiagnosticRepository:
    @staticmethod
    def create_session(
        session_id: str,
        user_id: Optional[int],
        initial_problem: str,
        category: str,
        language: str,
        current_question: Optional[str],
        conversation_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            conn.execute(
                """
                INSERT INTO diagnostic_sessions
                (id, user_id, conversation_id, initial_problem, category, language, status, answers_json, current_question, question_count)
                VALUES (?, ?, ?, ?, ?, ?, 'in_progress', '[]', ?, ?)
                """,
                (
                    session_id,
                    user_id,
                    conversation_id,
                    initial_problem,
                    category,
                    language,
                    current_question,
                    1 if current_question else 0,
                ),
            )
            conn.commit()
            return DiagnosticRepository.get_session(session_id)  # type: ignore

    @staticmethod
    def get_session(session_id: str) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            row = conn.execute(
                "SELECT * FROM diagnostic_sessions WHERE id = ?",
                (session_id,),
            ).fetchone()
            if not row:
                return None
            data = dict(row)
            data["answers"] = json.loads(data.get("answers_json") or "[]")
            return data

    @staticmethod
    def update_session(
        session_id: str,
        answers: List[Dict[str, str]],
        status: str,
        current_question: Optional[str],
        question_count: int,
        category: Optional[str] = None,
        summary: Optional[str] = None,
        conversation_id: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            conn.execute(
                """
                UPDATE diagnostic_sessions
                SET answers_json = ?,
                    status = ?,
                    current_question = ?,
                    question_count = ?,
                    category = COALESCE(?, category),
                    summary = COALESCE(?, summary),
                    conversation_id = COALESCE(?, conversation_id),
                    updated_at = datetime('now')
                WHERE id = ?
                """,
                (
                    json.dumps(answers),
                    status,
                    current_question,
                    question_count,
                    category,
                    summary,
                    conversation_id,
                    session_id,
                ),
            )
            conn.commit()
            return DiagnosticRepository.get_session(session_id)


class ImageRepository:
    @staticmethod
    def save_record(
        user_id: Optional[int],
        conversation_id: Optional[str],
        filename: str,
        stored_path: str,
        mime_type: str,
        file_size: int,
        extracted_text: str,
        detected_category: str,
        analysis: Dict[str, Any],
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO error_images
                (user_id, conversation_id, filename, stored_path, mime_type, file_size, extracted_text, detected_category, analysis_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    conversation_id,
                    filename,
                    stored_path,
                    mime_type,
                    file_size,
                    extracted_text,
                    detected_category,
                    json.dumps(analysis),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM error_images WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
            item = dict(row)
            item["analysis"] = json.loads(item.get("analysis_json") or "{}")
            return item

    @staticmethod
    def list_records(user_id: Optional[int] = None, limit: int = 20) -> List[Dict[str, Any]]:
        with get_db_connection() as conn:
            if user_id is not None:
                rows = conn.execute(
                    """
                    SELECT id, filename, mime_type, file_size, extracted_text, detected_category, created_at
                    FROM error_images
                    WHERE user_id = ? OR user_id IS NULL
                    ORDER BY id DESC LIMIT ?
                    """,
                    (user_id, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT id, filename, mime_type, file_size, extracted_text, detected_category, created_at
                    FROM error_images
                    ORDER BY id DESC LIMIT ?
                    """,
                    (limit,),
                ).fetchall()
            return [dict(r) for r in rows]


class ErrorAnalysisRepository:
    @staticmethod
    def save_analysis(
        user_id: Optional[int],
        raw_input: str,
        detected_os_or_lang: str,
        detected_codes: List[str],
        category: str,
        language: str,
        explanation: str,
        solutions: Dict[str, Any],
        confidence_label: str,
        sources: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO error_analyses
                (user_id, raw_input, detected_os_or_lang, detected_codes_json, category, language, explanation, solutions_json, confidence_label, sources_json)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    raw_input,
                    detected_os_or_lang,
                    json.dumps(detected_codes),
                    category,
                    language,
                    explanation,
                    json.dumps(solutions),
                    confidence_label,
                    json.dumps(sources),
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM error_analyses WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
            return dict(row)

    @staticmethod
    def list_recent(user_id: Optional[int] = None, limit: int = 15) -> List[Dict[str, Any]]:
        with get_db_connection() as conn:
            if user_id is not None:
                rows = conn.execute(
                    """
                    SELECT id, raw_input, detected_os_or_lang, detected_codes_json, category, language, explanation, confidence_label, created_at
                    FROM error_analyses
                    WHERE user_id = ? OR user_id IS NULL
                    ORDER BY id DESC LIMIT ?
                    """,
                    (user_id, limit),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT id, raw_input, detected_os_or_lang, detected_codes_json, category, language, explanation, confidence_label, created_at
                    FROM error_analyses
                    ORDER BY id DESC LIMIT ?
                    """,
                    (limit,),
                ).fetchall()
            items = []
            for r in rows:
                d = dict(r)
                d["detected_codes"] = json.loads(d.pop("detected_codes_json", "[]") or "[]")
                items.append(d)
            return items


class TroubleshootingRepository:
    @staticmethod
    def create_run(
        run_id: str,
        user_id: Optional[int],
        conversation_id: Optional[str],
        message_id: Optional[int],
        problem_title: str,
        category: str,
        steps: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            conn.execute(
                """
                INSERT INTO troubleshooting_runs
                (id, user_id, conversation_id, message_id, problem_title, category, steps_json, completed_steps_json, current_step_index, status)
                VALUES (?, ?, ?, ?, ?, ?, ?, '[]', 0, 'in_progress')
                """,
                (
                    run_id,
                    user_id,
                    conversation_id,
                    message_id,
                    problem_title[:160],
                    category,
                    json.dumps(steps),
                ),
            )
            conn.commit()
            return TroubleshootingRepository.get_run(run_id)  # type: ignore

    @staticmethod
    def get_run(run_id: str) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            row = conn.execute(
                "SELECT * FROM troubleshooting_runs WHERE id = ?",
                (run_id,),
            ).fetchone()
            if not row:
                return None
            data = dict(row)
            data["steps"] = json.loads(data.pop("steps_json", "[]") or "[]")
            data["completed_steps"] = json.loads(
                data.pop("completed_steps_json", "[]") or "[]"
            )
            return data

    @staticmethod
    def update_run(
        run_id: str,
        completed_steps: List[Dict[str, Any]],
        current_step_index: int,
        status: str,
        resolved_by_step: Optional[int] = None,
        feedback_note: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            conn.execute(
                """
                UPDATE troubleshooting_runs
                SET completed_steps_json = ?,
                    current_step_index = ?,
                    status = ?,
                    resolved_by_step = COALESCE(?, resolved_by_step),
                    feedback_note = COALESCE(?, feedback_note),
                    updated_at = datetime('now')
                WHERE id = ?
                """,
                (
                    json.dumps(completed_steps),
                    current_step_index,
                    status,
                    resolved_by_step,
                    feedback_note,
                    run_id,
                ),
            )
            conn.commit()
            return TroubleshootingRepository.get_run(run_id)


class KnowledgeBaseRepository:
    @staticmethod
    def list_documents() -> List[Dict[str, Any]]:
        with get_db_connection() as conn:
            rows = conn.execute(
                """
                SELECT id, document_path, document_name, category, file_hash,
                       page_count, chunk_count, version, status, error_message, ingested_at
                FROM ingested_documents
                ORDER BY ingested_at DESC, id DESC
                """
            ).fetchall()
            return [dict(r) for r in rows]

    @staticmethod
    def get_document_by_id(doc_id: int) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            row = conn.execute(
                "SELECT * FROM ingested_documents WHERE id = ?",
                (doc_id,),
            ).fetchone()
            return dict(row) if row else None

    @staticmethod
    def get_document_by_path(doc_path: str) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            row = conn.execute(
                "SELECT * FROM ingested_documents WHERE document_path = ?",
                (doc_path,),
            ).fetchone()
            return dict(row) if row else None

    @staticmethod
    def delete_document_record(doc_id: int) -> bool:
        with get_db_connection() as conn:
            cur = conn.execute("DELETE FROM ingested_documents WHERE id = ?", (doc_id,))
            conn.commit()
            return cur.rowcount > 0


class EvaluationRepository:
    @staticmethod
    def save_run(
        run_name: str,
        dataset_size: int,
        top_k: int,
        avg_precision_at_k: float,
        avg_recall_at_k: float,
        avg_mrr: float,
        avg_rag_latency_ms: float,
        avg_basic_latency_ms: float,
        rag_source_match_rate: float,
        results: List[Dict[str, Any]],
        methodology_note: str,
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO evaluation_runs
                (run_name, dataset_size, top_k, avg_precision_at_k, avg_recall_at_k, avg_mrr, avg_rag_latency_ms, avg_basic_latency_ms, rag_source_match_rate, results_json, methodology_note)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    run_name,
                    dataset_size,
                    top_k,
                    avg_precision_at_k,
                    avg_recall_at_k,
                    avg_mrr,
                    avg_rag_latency_ms,
                    avg_basic_latency_ms,
                    rag_source_match_rate,
                    json.dumps(results),
                    methodology_note,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM evaluation_runs WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
            data = dict(row)
            data["results"] = json.loads(data.pop("results_json", "[]") or "[]")
            return data

    @staticmethod
    def list_runs(limit: int = 10) -> List[Dict[str, Any]]:
        with get_db_connection() as conn:
            rows = conn.execute(
                "SELECT * FROM evaluation_runs ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["results"] = json.loads(d.pop("results_json", "[]") or "[]")
                out.append(d)
            return out


class DeviceRepository:
    @staticmethod
    def save_profile(
        user_id: Optional[int],
        os_name: str,
        os_version: str,
        device_type: str,
        device_model: str,
        available_ram: str,
        storage_info: str,
        software_details: str,
        consent_granted: bool,
        collection_source: str,
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO device_profiles
                (user_id, os_name, os_version, device_type, device_model, available_ram, storage_info, software_details, consent_granted, collection_source)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    os_name,
                    os_version,
                    device_type,
                    device_model,
                    available_ram,
                    storage_info,
                    software_details,
                    1 if consent_granted else 0,
                    collection_source,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM device_profiles WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)

    @staticmethod
    def get_latest(user_id: Optional[int] = None) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            if user_id is not None:
                row = conn.execute(
                    "SELECT * FROM device_profiles WHERE user_id = ? ORDER BY id DESC LIMIT 1",
                    (user_id,),
                ).fetchone()
            else:
                row = conn.execute(
                    "SELECT * FROM device_profiles ORDER BY id DESC LIMIT 1"
                ).fetchone()
            return dict(row) if row else None


class PersonalizedSolutionRepository:
    @staticmethod
    def save_solution(
        user_id: Optional[int],
        conversation_id: Optional[str],
        device_profile_id: Optional[int],
        image_id: Optional[int],
        diagnostic_session_id: Optional[str],
        problem_summary: str,
        detected_error: str,
        device_info: Dict[str, Any],
        root_causes: List[str],
        recommended_solutions: List[str],
        steps: List[Dict[str, Any]],
        safety_warnings: List[str],
        general_suggestions: List[str],
        kb_supported: bool,
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO personalized_solutions
                (user_id, conversation_id, device_profile_id, image_id, diagnostic_session_id,
                 problem_summary, detected_error, device_info_json, root_causes_json,
                 recommended_solutions_json, steps_json, safety_warnings_json, general_suggestions_json, kb_supported)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    user_id,
                    conversation_id,
                    device_profile_id,
                    image_id,
                    diagnostic_session_id,
                    problem_summary,
                    detected_error,
                    json.dumps(device_info),
                    json.dumps(root_causes),
                    json.dumps(recommended_solutions),
                    json.dumps(steps),
                    json.dumps(safety_warnings),
                    json.dumps(general_suggestions),
                    1 if kb_supported else 0,
                ),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM personalized_solutions WHERE id = ?", (cur.lastrowid,)
            ).fetchone()
            return dict(row)
