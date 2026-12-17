import json
from typing import Any, Dict, List, Optional

from app.database.connection import get_db_connection


class HistoryRepository:
    """Data access layer for users, conversations, messages, and feedback."""

    @staticmethod
    def create_user(
        full_name: str, email: str, password_hash: str, preferred_language: str = "en"
    ) -> Dict[str, Any]:
        from app.core.config import get_settings

        settings = get_settings()
        with get_db_connection() as conn:
            existing_count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
            role = (
                "admin"
                if existing_count == 0 or email.lower() in settings.admin_email_list
                else "user"
            )
            cur = conn.execute(
                """
                INSERT INTO users (full_name, email, password_hash, preferred_language, role)
                VALUES (?, ?, ?, ?, ?)
                """,
                (full_name, email, password_hash, preferred_language, role),
            )
            conn.commit()
            row = conn.execute(
                "SELECT id, full_name, email, preferred_language, role, created_at FROM users WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
            return dict(row)

    @staticmethod
    def get_user_by_email(email: str) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            row = conn.execute(
                "SELECT * FROM users WHERE email = ?",
                (email,),
            ).fetchone()
            return dict(row) if row else None

    @staticmethod
    def get_user_by_id(user_id: int) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            row = conn.execute(
                "SELECT id, full_name, email, preferred_language, role, created_at FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
            return dict(row) if row else None

    @staticmethod
    def update_user_language(user_id: int, language: str) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            conn.execute(
                "UPDATE users SET preferred_language = ? WHERE id = ?",
                (language, user_id),
            )
            conn.commit()
            row = conn.execute(
                "SELECT id, full_name, email, preferred_language, role, created_at FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
            return dict(row) if row else None

    @staticmethod
    def ensure_conversation(
        conversation_id: str,
        user_id: Optional[int],
        title: str,
        category: str,
        language: str,
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            existing = conn.execute(
                "SELECT * FROM conversations WHERE id = ?",
                (conversation_id,),
            ).fetchone()
            if existing:
                conn.execute(
                    """
                    UPDATE conversations
                    SET updated_at = datetime('now'), language = ?, category = ?
                    WHERE id = ?
                    """,
                    (language, category, conversation_id),
                )
                conn.commit()
                updated = conn.execute(
                    "SELECT * FROM conversations WHERE id = ?",
                    (conversation_id,),
                ).fetchone()
                return dict(updated)

            conn.execute(
                """
                INSERT INTO conversations (id, user_id, title, category, language)
                VALUES (?, ?, ?, ?, ?)
                """,
                (conversation_id, user_id, title[:120], category, language),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM conversations WHERE id = ?",
                (conversation_id,),
            ).fetchone()
            return dict(row)

    @staticmethod
    def add_message(
        conversation_id: str,
        role: str,
        content: str,
        structured: Optional[Dict[str, Any]] = None,
        sources: Optional[List[Dict[str, Any]]] = None,
        search_mode: str = "internal_first",
        source_type: str = "internal_kb",
        web_sources: Optional[List[Dict[str, Any]]] = None,
        fallback_triggered: bool = False,
        retrieval_info: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        with get_db_connection() as conn:
            cur = conn.execute(
                """
                INSERT INTO messages (
                    conversation_id, role, content, structured_json, sources_json,
                    search_mode, source_type, web_sources_json, fallback_triggered, retrieval_info_json
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    conversation_id,
                    role,
                    content,
                    json.dumps(structured) if structured is not None else None,
                    json.dumps(sources) if sources is not None else None,
                    search_mode,
                    source_type,
                    json.dumps(web_sources) if web_sources is not None else None,
                    1 if fallback_triggered else 0,
                    json.dumps(retrieval_info) if retrieval_info is not None else None,
                ),
            )
            conn.execute(
                "UPDATE conversations SET updated_at = datetime('now') WHERE id = ?",
                (conversation_id,),
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM messages WHERE id = ?",
                (cur.lastrowid,),
            ).fetchone()
            return dict(row)

    @staticmethod
    def get_recent_messages(conversation_id: str, limit: int = 8) -> List[Dict[str, Any]]:
        with get_db_connection() as conn:
            rows = conn.execute(
                """
                SELECT role, content, created_at
                FROM messages
                WHERE conversation_id = ?
                ORDER BY id DESC
                LIMIT ?
                """,
                (conversation_id, limit),
            ).fetchall()
            return [dict(r) for r in reversed(rows)]

    @staticmethod
    def list_conversations(user_id: Optional[int] = None) -> List[Dict[str, Any]]:
        with get_db_connection() as conn:
            if user_id is not None:
                rows = conn.execute(
                    """
                    SELECT c.id AS conversation_id, c.title, c.category, c.language,
                           c.created_at, c.updated_at,
                           COUNT(m.id) AS message_count,
                           (SELECT content FROM messages WHERE conversation_id = c.id AND role = 'user' ORDER BY id DESC LIMIT 1) AS last_question,
                           (SELECT content FROM messages WHERE conversation_id = c.id AND role = 'assistant' ORDER BY id DESC LIMIT 1) AS last_answer
                    FROM conversations c
                    LEFT JOIN messages m ON m.conversation_id = c.id
                    WHERE c.user_id = ? OR c.user_id IS NULL
                    GROUP BY c.id
                    ORDER BY c.updated_at DESC
                    """,
                    (user_id,),
                ).fetchall()
            else:
                rows = conn.execute(
                    """
                    SELECT c.id AS conversation_id, c.title, c.category, c.language,
                           c.created_at, c.updated_at,
                           COUNT(m.id) AS message_count,
                           (SELECT content FROM messages WHERE conversation_id = c.id AND role = 'user' ORDER BY id DESC LIMIT 1) AS last_question,
                           (SELECT content FROM messages WHERE conversation_id = c.id AND role = 'assistant' ORDER BY id DESC LIMIT 1) AS last_answer
                    FROM conversations c
                    LEFT JOIN messages m ON m.conversation_id = c.id
                    GROUP BY c.id
                    ORDER BY c.updated_at DESC
                    """
                ).fetchall()
            return [dict(r) for r in rows]

    @staticmethod
    def get_conversation_detail(
        conversation_id: str, user_id: Optional[int] = None
    ) -> Optional[Dict[str, Any]]:
        with get_db_connection() as conn:
            if user_id is not None:
                conv = conn.execute(
                    "SELECT * FROM conversations WHERE id = ? AND (user_id = ? OR user_id IS NULL)",
                    (conversation_id, user_id),
                ).fetchone()
            else:
                conv = conn.execute(
                    "SELECT * FROM conversations WHERE id = ?",
                    (conversation_id,),
                ).fetchone()

            if not conv:
                return None

            msgs = conn.execute(
                """
                SELECT id, role, content, structured_json, sources_json,
                       search_mode, source_type, web_sources_json, fallback_triggered,
                       retrieval_info_json, feedback, created_at
                FROM messages
                WHERE conversation_id = ?
                ORDER BY id ASC
                """,
                (conversation_id,),
            ).fetchall()

            formatted_msgs = []
            for m in msgs:
                item = dict(m)
                item["structured_json"] = (
                    json.loads(item["structured_json"]) if item["structured_json"] else None
                )
                item["sources_json"] = (
                    json.loads(item["sources_json"]) if item["sources_json"] else None
                )
                item["web_sources_json"] = (
                    json.loads(item["web_sources_json"]) if item.get("web_sources_json") else None
                )
                item["retrieval_info_json"] = (
                    json.loads(item["retrieval_info_json"])
                    if item.get("retrieval_info_json")
                    else None
                )
                item["fallback_triggered"] = bool(item.get("fallback_triggered", 0))
                formatted_msgs.append(item)

            return {
                "conversation_id": conv["id"],
                "title": conv["title"],
                "category": conv["category"],
                "language": conv["language"],
                "created_at": conv["created_at"],
                "updated_at": conv["updated_at"],
                "messages": formatted_msgs,
            }

    @staticmethod
    def delete_conversation(conversation_id: str, user_id: Optional[int] = None) -> bool:
        with get_db_connection() as conn:
            if user_id is not None:
                cur = conn.execute(
                    "DELETE FROM conversations WHERE id = ? AND (user_id = ? OR user_id IS NULL)",
                    (conversation_id, user_id),
                )
            else:
                cur = conn.execute(
                    "DELETE FROM conversations WHERE id = ?",
                    (conversation_id,),
                )
            conn.commit()
            return cur.rowcount > 0

    @staticmethod
    def set_message_feedback(message_id: int, is_helpful: bool) -> bool:
        with get_db_connection() as conn:
            cur = conn.execute(
                "UPDATE messages SET feedback = ? WHERE id = ?",
                (1 if is_helpful else -1, message_id),
            )
            conn.commit()
            return cur.rowcount > 0
