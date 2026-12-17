import hashlib
import logging
from pathlib import Path
from typing import Any, Dict, List, Tuple

import chromadb
from pypdf import PdfReader

from app.core.config import get_settings
from app.database.connection import get_db_connection, init_database
from app.rag.chunking import chunk_document_pages
from app.rag.embeddings import embed_texts

logger = logging.getLogger("fixmate.rag.ingest")


def compute_file_sha256(file_path: Path) -> str:
    hasher = hashlib.sha256()
    with file_path.open("rb") as f:
        for block in iter(lambda: f.read(65536), b""):
            hasher.update(block)
    return hasher.hexdigest()


def extract_pdf_pages(pdf_path: Path) -> List[Tuple[int, str]]:
    """Extract readable text page-by-page using PyPDF, safely handling empty/corrupted PDFs."""
    pages: List[Tuple[int, str]] = []
    try:
        reader = PdfReader(str(pdf_path))
        if reader.is_encrypted:
            try:
                reader.decrypt("")
            except Exception:
                logger.warning("Skipping encrypted PDF: %s", pdf_path)
                return []

        for idx, page in enumerate(reader.pages, start=1):
            try:
                text = (page.extract_text() or "").strip()
            except Exception as exc:
                logger.warning("Failed extracting page %d of %s: %s", idx, pdf_path.name, exc)
                text = ""
            if text:
                pages.append((idx, text))
    except Exception as exc:
        logger.warning("Unreadable PDF %s skipped: %s", pdf_path, exc)
        return []
    return pages


def get_chroma_collection():
    settings = get_settings()
    persist_dir = settings.resolve_path(settings.CHROMA_PERSIST_DIR)
    persist_dir.mkdir(parents=True, exist_ok=True)
    client = chromadb.PersistentClient(path=str(persist_dir))
    return client.get_or_create_collection(
        name=settings.CHROMA_COLLECTION_NAME,
        metadata={"hnsw:space": "cosine"},
    )


def delete_document_vectors(document_path: str) -> int:
    """Remove only vectors belonging to the specified document_path in ChromaDB."""
    collection = get_chroma_collection()
    existing = collection.get(where={"document_path": document_path})
    ids = existing.get("ids") or []
    if ids:
        collection.delete(ids=ids)
    return len(ids)


def ingest_single_pdf(
    pdf_path: Path,
    category: str,
    doc_key: str,
    force_reindex: bool = False,
) -> Dict[str, Any]:
    """Ingest or update a single PDF document and track version/status in SQLite."""
    settings = get_settings()
    init_database()
    collection = get_chroma_collection()
    file_hash = compute_file_sha256(pdf_path)

    with get_db_connection() as conn:
        existing = conn.execute(
            "SELECT id, file_hash, version, page_count, chunk_count FROM ingested_documents WHERE document_path = ?",
            (doc_key,),
        ).fetchone()

    if existing and existing["file_hash"] == file_hash and not force_reindex:
        return {
            "status": "duplicate_skipped",
            "document_path": doc_key,
            "document_name": pdf_path.name,
            "category": category,
            "page_count": existing["page_count"],
            "chunk_count": existing["chunk_count"],
            "version": existing["version"],
            "error_message": None,
        }

    pages = extract_pdf_pages(pdf_path)
    if not pages:
        err_msg = "No extractable text found (empty, scanned-image-only, encrypted, or corrupted PDF)."
        with get_db_connection() as conn:
            conn.execute(
                """
                INSERT INTO ingested_documents
                (document_path, document_name, category, file_hash, page_count, chunk_count, version, status, error_message)
                VALUES (?, ?, ?, ?, 0, 0, 1, 'failed', ?)
                ON CONFLICT(document_path) DO UPDATE SET
                    status = 'failed',
                    error_message = excluded.error_message,
                    ingested_at = datetime('now')
                """,
                (doc_key, pdf_path.name, category, file_hash, err_msg),
            )
            conn.commit()
        return {
            "status": "failed",
            "document_path": doc_key,
            "document_name": pdf_path.name,
            "category": category,
            "page_count": 0,
            "chunk_count": 0,
            "version": existing["version"] if existing else 1,
            "error_message": err_msg,
        }

    chunks = chunk_document_pages(
        pages=pages,
        document_name=pdf_path.name,
        document_path=doc_key,
        category=category,
        file_hash=file_hash,
        chunk_size=settings.CHUNK_SIZE,
        overlap=settings.CHUNK_OVERLAP,
    )
    if not chunks:
        return {
            "status": "failed",
            "document_path": doc_key,
            "document_name": pdf_path.name,
            "category": category,
            "page_count": len(pages),
            "chunk_count": 0,
            "version": existing["version"] if existing else 1,
            "error_message": "Chunking produced zero chunks.",
        }

    # Remove only prior vectors for this specific document_path
    delete_document_vectors(doc_key)

    next_version = (
        int(existing["version"]) + 1
        if existing and existing["file_hash"] != file_hash
        else (int(existing["version"]) if existing else 1)
    )
    for c in chunks:
        c.metadata["version"] = next_version

    embeddings = embed_texts([c.text for c in chunks])
    collection.upsert(
        ids=[c.chunk_id for c in chunks],
        documents=[c.text for c in chunks],
        embeddings=embeddings,
        metadatas=[c.metadata for c in chunks],
    )

    with get_db_connection() as conn:
        conn.execute(
            """
            INSERT INTO ingested_documents
            (document_path, document_name, category, file_hash, page_count, chunk_count, version, status, error_message)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'indexed', NULL)
            ON CONFLICT(document_path) DO UPDATE SET
                document_name = excluded.document_name,
                category = excluded.category,
                file_hash = excluded.file_hash,
                page_count = excluded.page_count,
                chunk_count = excluded.chunk_count,
                version = excluded.version,
                status = 'indexed',
                error_message = NULL,
                ingested_at = datetime('now')
            """,
            (doc_key, pdf_path.name, category, file_hash, len(pages), len(chunks), next_version),
        )
        conn.commit()

    return {
        "status": "indexed",
        "document_path": doc_key,
        "document_name": pdf_path.name,
        "category": category,
        "page_count": len(pages),
        "chunk_count": len(chunks),
        "version": next_version,
        "error_message": None,
    }


def ingest_knowledge_base(force_reindex: bool = False) -> Dict[str, int | List[str]]:
    """Ingest all PDF documents from knowledge_base/<category>/ into persistent ChromaDB."""
    settings = get_settings()
    init_database()

    kb_dir = settings.resolve_path(settings.KNOWLEDGE_BASE_DIR)

    if not kb_dir.exists():
        return {
            "files_scanned": 0,
            "files_ingested": 0,
            "files_skipped_duplicate": 0,
            "files_skipped_unreadable": 0,
            "chunks_stored": 0,
            "errors": [f"Knowledge base directory not found: {kb_dir}"],
        }

    pdf_files = sorted(kb_dir.rglob("*.pdf"))
    stats: Dict[str, int | List[str]] = {
        "files_scanned": len(pdf_files),
        "files_ingested": 0,
        "files_skipped_duplicate": 0,
        "files_skipped_unreadable": 0,
        "chunks_stored": 0,
        "errors": [],
    }

    for pdf_path in pdf_files:
        rel_path = pdf_path.relative_to(kb_dir)
        category = rel_path.parts[0].lower() if len(rel_path.parts) > 1 else "general"
        doc_key = str(rel_path).replace("\\", "/")

        res = ingest_single_pdf(
            pdf_path=pdf_path,
            category=category,
            doc_key=doc_key,
            force_reindex=force_reindex,
        )
        if res["status"] == "indexed":
            stats["files_ingested"] = int(stats["files_ingested"]) + 1
            stats["chunks_stored"] = int(stats["chunks_stored"]) + int(res["chunk_count"])
        elif res["status"] == "duplicate_skipped":
            stats["files_skipped_duplicate"] = int(stats["files_skipped_duplicate"]) + 1
        else:
            stats["files_skipped_unreadable"] = int(stats["files_skipped_unreadable"]) + 1
            if res.get("error_message"):
                errs = stats["errors"]
                if isinstance(errs, list):
                    errs.append(f"{doc_key}: {res['error_message']}")

    return stats


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    result = ingest_knowledge_base()
    print("Ingestion complete:", result)
