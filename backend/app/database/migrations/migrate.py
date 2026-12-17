import sqlite3
from typing import Set

from app.core.config import get_settings


def _get_columns(conn: sqlite3.Connection, table_name: str) -> Set[str]:
    rows = conn.execute(f"PRAGMA table_info({table_name})").fetchall()
    return {row[1] for row in rows}


def run_migrations(conn: sqlite3.Connection) -> None:
    """Apply idempotent, non-destructive migrations preserving all existing data."""
    conn.execute("PRAGMA foreign_keys = ON;")

    # 1. Core tables (idempotent)
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            preferred_language TEXT NOT NULL DEFAULT 'en',
            role TEXT NOT NULL DEFAULT 'user',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS conversations (
            id TEXT PRIMARY KEY,
            user_id INTEGER,
            title TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'general',
            language TEXT NOT NULL DEFAULT 'en',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
            content TEXT NOT NULL,
            structured_json TEXT,
            sources_json TEXT,
            feedback INTEGER,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS ingested_documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            document_path TEXT NOT NULL UNIQUE,
            document_name TEXT NOT NULL,
            category TEXT NOT NULL,
            file_hash TEXT NOT NULL,
            page_count INTEGER NOT NULL DEFAULT 0,
            chunk_count INTEGER NOT NULL DEFAULT 0,
            version INTEGER NOT NULL DEFAULT 1,
            status TEXT NOT NULL DEFAULT 'indexed',
            error_message TEXT,
            ingested_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        """
    )

    # 2. Safe column additions for existing databases
    user_cols = _get_columns(conn, "users")
    if "role" not in user_cols:
        conn.execute("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';")

    doc_cols = _get_columns(conn, "ingested_documents")
    if "version" not in doc_cols:
        conn.execute("ALTER TABLE ingested_documents ADD COLUMN version INTEGER NOT NULL DEFAULT 1;")
    if "status" not in doc_cols:
        conn.execute("ALTER TABLE ingested_documents ADD COLUMN status TEXT NOT NULL DEFAULT 'indexed';")
    if "error_message" not in doc_cols:
        conn.execute("ALTER TABLE ingested_documents ADD COLUMN error_message TEXT;")

    msg_cols = _get_columns(conn, "messages")
    if "search_mode" not in msg_cols:
        conn.execute("ALTER TABLE messages ADD COLUMN search_mode TEXT DEFAULT 'internal_first';")
    if "source_type" not in msg_cols:
        conn.execute("ALTER TABLE messages ADD COLUMN source_type TEXT DEFAULT 'internal_kb';")
    if "web_sources_json" not in msg_cols:
        conn.execute("ALTER TABLE messages ADD COLUMN web_sources_json TEXT;")
    if "fallback_triggered" not in msg_cols:
        conn.execute("ALTER TABLE messages ADD COLUMN fallback_triggered INTEGER NOT NULL DEFAULT 0;")
    if "retrieval_info_json" not in msg_cols:
        conn.execute("ALTER TABLE messages ADD COLUMN retrieval_info_json TEXT;")

    # Ensure at least the primary/first user or configured ADMIN_EMAILS hold admin role
    settings = get_settings()
    for admin_email in settings.admin_email_list:
        conn.execute("UPDATE users SET role = 'admin' WHERE lower(email) = ?", (admin_email,))

    admin_count = conn.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'").fetchone()[0]
    if admin_count == 0:
        first_user = conn.execute("SELECT id FROM users ORDER BY id ASC LIMIT 1").fetchone()
        if first_user:
            conn.execute("UPDATE users SET role = 'admin' WHERE id = ?", (first_user[0],))

    # 3. Advanced feature tables
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS diagnostic_sessions (
            id TEXT PRIMARY KEY,
            user_id INTEGER,
            conversation_id TEXT,
            initial_problem TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'general',
            language TEXT NOT NULL DEFAULT 'en',
            status TEXT NOT NULL DEFAULT 'in_progress',
            answers_json TEXT NOT NULL DEFAULT '[]',
            current_question TEXT,
            question_count INTEGER NOT NULL DEFAULT 0,
            summary TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS error_images (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            conversation_id TEXT,
            filename TEXT NOT NULL,
            stored_path TEXT NOT NULL,
            mime_type TEXT NOT NULL,
            file_size INTEGER NOT NULL,
            extracted_text TEXT NOT NULL DEFAULT '',
            detected_category TEXT NOT NULL DEFAULT 'general',
            analysis_json TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS error_analyses (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            raw_input TEXT NOT NULL,
            detected_os_or_lang TEXT,
            detected_codes_json TEXT NOT NULL DEFAULT '[]',
            category TEXT NOT NULL DEFAULT 'general',
            language TEXT NOT NULL DEFAULT 'en',
            explanation TEXT NOT NULL,
            solutions_json TEXT,
            confidence_label TEXT,
            sources_json TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS troubleshooting_runs (
            id TEXT PRIMARY KEY,
            user_id INTEGER,
            conversation_id TEXT,
            message_id INTEGER,
            problem_title TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'general',
            steps_json TEXT NOT NULL,
            completed_steps_json TEXT NOT NULL DEFAULT '[]',
            current_step_index INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'in_progress',
            resolved_by_step INTEGER,
            feedback_note TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS evaluation_runs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            run_name TEXT NOT NULL,
            dataset_size INTEGER NOT NULL,
            top_k INTEGER NOT NULL,
            avg_precision_at_k REAL NOT NULL,
            avg_recall_at_k REAL NOT NULL,
            avg_mrr REAL NOT NULL,
            avg_rag_latency_ms REAL NOT NULL,
            avg_basic_latency_ms REAL NOT NULL,
            rag_source_match_rate REAL NOT NULL,
            results_json TEXT NOT NULL,
            methodology_note TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS device_profiles (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            os_name TEXT NOT NULL,
            os_version TEXT NOT NULL DEFAULT '',
            device_type TEXT NOT NULL DEFAULT 'Laptop / Desktop',
            device_model TEXT NOT NULL DEFAULT '',
            available_ram TEXT NOT NULL DEFAULT '',
            storage_info TEXT NOT NULL DEFAULT '',
            software_details TEXT NOT NULL DEFAULT '',
            consent_granted INTEGER NOT NULL DEFAULT 1,
            collection_source TEXT NOT NULL DEFAULT 'manual',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS personalized_solutions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            conversation_id TEXT,
            device_profile_id INTEGER,
            image_id INTEGER,
            diagnostic_session_id TEXT,
            problem_summary TEXT NOT NULL,
            detected_error TEXT NOT NULL DEFAULT '',
            device_info_json TEXT NOT NULL DEFAULT '{}',
            root_causes_json TEXT NOT NULL DEFAULT '[]',
            recommended_solutions_json TEXT NOT NULL DEFAULT '[]',
            steps_json TEXT NOT NULL DEFAULT '[]',
            safety_warnings_json TEXT NOT NULL DEFAULT '[]',
            general_suggestions_json TEXT NOT NULL DEFAULT '[]',
            kb_supported INTEGER NOT NULL DEFAULT 1,
            resolution_status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_conversations_user_id ON conversations(user_id);
        CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);
        CREATE INDEX IF NOT EXISTS idx_diag_user_id ON diagnostic_sessions(user_id);
        CREATE INDEX IF NOT EXISTS idx_img_user_id ON error_images(user_id);
        CREATE INDEX IF NOT EXISTS idx_err_user_id ON error_analyses(user_id);
        CREATE INDEX IF NOT EXISTS idx_ts_user_id ON troubleshooting_runs(user_id);
        CREATE INDEX IF NOT EXISTS idx_dev_user_id ON device_profiles(user_id);
        CREATE INDEX IF NOT EXISTS idx_pers_user_id ON personalized_solutions(user_id);
        """
    )
    conn.commit()
