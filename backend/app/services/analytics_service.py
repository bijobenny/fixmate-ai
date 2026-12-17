from collections import Counter
import json
from typing import Any, Dict, List

from app.database.connection import get_db_connection
from app.rag.ingest import get_chroma_collection


class AnalyticsService:
    @staticmethod
    def get_overview() -> Dict[str, Any]:
        with get_db_connection() as conn:
            total_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            total_conversations = conn.execute("SELECT COUNT(*) FROM conversations").fetchone()[0]
            total_user_queries = conn.execute(
                "SELECT COUNT(*) FROM messages WHERE role = 'user'"
            ).fetchone()[0]
            total_error_analyses = conn.execute("SELECT COUNT(*) FROM error_analyses").fetchone()[0]
            total_image_analyses = conn.execute("SELECT COUNT(*) FROM error_images").fetchone()[0]

            # Category distribution across conversations
            cat_rows = conn.execute(
                """
                SELECT category, COUNT(*) AS count
                FROM conversations
                GROUP BY category
                ORDER BY count DESC
                """
            ).fetchall()
            category_distribution = [
                {"category": r["category"], "count": int(r["count"])} for r in cat_rows
            ]

            # Most common technical issues (recent/frequent conversation titles)
            issue_rows = conn.execute(
                """
                SELECT title, category, COUNT(*) AS count
                FROM conversations
                GROUP BY lower(title), category
                ORDER BY count DESC, MAX(updated_at) DESC
                LIMIT 6
                """
            ).fetchall()
            common_issues = [
                {"title": r["title"], "category": r["category"], "count": int(r["count"])}
                for r in issue_rows
            ]

            # Troubleshooting resolution stats
            ts_rows = conn.execute(
                "SELECT status, COUNT(*) AS count FROM troubleshooting_runs GROUP BY status"
            ).fetchall()
            ts_map = {r["status"]: int(r["count"]) for r in ts_rows}
            resolved_count = ts_map.get("resolved", 0)
            unresolved_count = ts_map.get("unresolved", 0)
            in_progress_count = ts_map.get("in_progress", 0)

            # Feedback stats
            helpful_count = conn.execute(
                "SELECT COUNT(*) FROM messages WHERE feedback = 1"
            ).fetchone()[0]
            not_helpful_count = conn.execute(
                "SELECT COUNT(*) FROM messages WHERE feedback = -1"
            ).fetchone()[0]

            # Most frequently retrieved documents from actual stored assistant sources_json
            source_rows = conn.execute(
                "SELECT sources_json FROM messages WHERE role = 'assistant' AND sources_json IS NOT NULL"
            ).fetchall()
            doc_counter: Counter[str] = Counter()
            for r in source_rows:
                try:
                    sources = json.loads(r["sources_json"])
                    seen_in_msg = set()
                    for s in sources:
                        name = s.get("document_name")
                        if name and name not in seen_in_msg:
                            doc_counter[name] += 1
                            seen_in_msg.add(name)
                except Exception:
                    continue

            top_documents = [
                {"document_name": name, "retrieval_count": cnt}
                for name, cnt in doc_counter.most_common(6)
            ]

            # Knowledge base stats
            kb_docs = conn.execute(
                "SELECT COUNT(*) AS doc_count, COALESCE(SUM(chunk_count), 0) AS chunk_sum FROM ingested_documents WHERE status = 'indexed'"
            ).fetchone()

        chroma_chunks = 0
        try:
            chroma_chunks = get_chroma_collection().count()
        except Exception:
            chroma_chunks = int(kb_docs["chunk_sum"])

        return {
            "total_users": int(total_users),
            "total_conversations": int(total_conversations),
            "total_troubleshooting_requests": int(
                total_user_queries + total_error_analyses + total_image_analyses
            ),
            "total_error_analyses": int(total_error_analyses),
            "total_image_analyses": int(total_image_analyses),
            "knowledge_base_documents": int(kb_docs["doc_count"]),
            "chroma_chunks": int(chroma_chunks),
            "resolution_stats": {
                "resolved": resolved_count,
                "unresolved": unresolved_count,
                "in_progress": in_progress_count,
            },
            "feedback_stats": {
                "helpful": int(helpful_count),
                "not_helpful": int(not_helpful_count),
            },
            "category_distribution": category_distribution,
            "common_issues": common_issues,
            "top_retrieved_documents": top_documents,
        }
