import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Generator

from fastapi import HTTPException, status

from app.core.config import get_settings
from app.database.migrations.migrate import run_migrations


def get_db_path() -> Path:
    settings = get_settings()
    db_path = settings.resolve_path(settings.SQLITE_DB_PATH)
    db_path.parent.mkdir(parents=True, exist_ok=True)
    return db_path


def init_database() -> None:
    """Initialize SQLite schema and apply idempotent non-destructive migrations."""
    db_path = get_db_path()
    conn = sqlite3.connect(str(db_path))
    try:
        run_migrations(conn)
    except sqlite3.Error as exc:
        raise RuntimeError(f"Failed to initialize SQLite database: {exc}") from exc
    finally:
        conn.close()


@contextmanager
def get_db_connection() -> Generator[sqlite3.Connection, None, None]:
    """Yield a SQLite connection with row_factory and foreign keys enabled."""
    db_path = get_db_path()
    conn: sqlite3.Connection | None = None
    try:
        conn = sqlite3.connect(str(db_path), check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        yield conn
    except sqlite3.Error as exc:
        if conn:
            conn.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database error: {exc}",
        ) from exc
    finally:
        if conn:
            conn.close()
