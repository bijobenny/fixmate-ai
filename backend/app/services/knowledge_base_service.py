from typing import Any, Dict, List

from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings
from app.core.security import resolve_safe_subpath, safe_filename
from app.database.models import KnowledgeBaseRepository
from app.rag.ingest import (
    delete_document_vectors,
    get_chroma_collection,
    ingest_knowledge_base,
    ingest_single_pdf,
)

ALLOWED_KB_CATEGORIES = (
    "computer",
    "network",
    "printer",
    "mobile",
    "software",
    "programming",
)


class KnowledgeBaseService:
    @staticmethod
    def list_documents() -> Dict[str, Any]:
        docs = KnowledgeBaseRepository.list_documents()
        total_chunks = 0
        try:
            total_chunks = get_chroma_collection().count()
        except Exception:
            total_chunks = 0
        return {
            "documents": docs,
            "total_documents": len(docs),
            "total_chroma_chunks": total_chunks,
        }

    @staticmethod
    async def upload_pdf(
        file: UploadFile,
        category: str,
        replace_existing: bool = True,
    ) -> Dict[str, Any]:
        settings = get_settings()
        clean_category = category.strip().lower()
        if clean_category not in ALLOWED_KB_CATEGORIES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid category. Choose one of: {', '.join(ALLOWED_KB_CATEGORIES)}",
            )

        clean_name = safe_filename(file.filename or "guide.pdf", (".pdf",))
        raw_bytes = await file.read()
        if not raw_bytes:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded PDF file is empty.",
            )
        if len(raw_bytes) > settings.MAX_PDF_SIZE_BYTES:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail=f"PDF exceeds maximum size of {settings.MAX_PDF_SIZE_BYTES // (1024 * 1024)} MB.",
            )
        if not raw_bytes.lstrip().startswith(b"%PDF"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid PDF header. Please upload a valid PDF document.",
            )

        kb_dir = settings.resolve_path(settings.KNOWLEDGE_BASE_DIR)
        cat_dir = resolve_safe_subpath(kb_dir, clean_category)
        cat_dir.mkdir(parents=True, exist_ok=True)
        target_path = resolve_safe_subpath(cat_dir, clean_name)
        doc_key = f"{clean_category}/{clean_name}"

        existing = KnowledgeBaseRepository.get_document_by_path(doc_key)
        if existing and not replace_existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Document '{doc_key}' already exists. Enable replace_existing to overwrite it.",
            )

        target_path.write_bytes(raw_bytes)
        result = ingest_single_pdf(
            pdf_path=target_path,
            category=clean_category,
            doc_key=doc_key,
            force_reindex=replace_existing,
        )
        return result

    @staticmethod
    def delete_document(doc_id: int) -> Dict[str, Any]:
        doc = KnowledgeBaseRepository.get_document_by_id(doc_id)
        if not doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Document id {doc_id} not found.",
            )

        doc_path_rel = doc["document_path"]
        removed_vectors = delete_document_vectors(doc_path_rel)
        KnowledgeBaseRepository.delete_document_record(doc_id)

        settings = get_settings()
        kb_dir = settings.resolve_path(settings.KNOWLEDGE_BASE_DIR)
        try:
            parts = [p for p in doc_path_rel.split("/") if p]
            disk_path = resolve_safe_subpath(kb_dir, *parts)
            if disk_path.exists() and disk_path.is_file():
                disk_path.unlink()
        except Exception:
            pass

        return {
            "deleted": True,
            "document_id": doc_id,
            "document_path": doc_path_rel,
            "removed_vectors": removed_vectors,
        }

    @staticmethod
    def reindex_all(force_reindex: bool = False) -> Dict[str, Any]:
        stats = ingest_knowledge_base(force_reindex=force_reindex)
        return {"status": "completed", "stats": stats}
