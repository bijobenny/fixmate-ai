from fastapi import APIRouter, Depends, File, Form, UploadFile

from app.core.security import require_admin_user
from app.services.knowledge_base_service import KnowledgeBaseService

router = APIRouter(prefix="/api/kb", tags=["Admin Knowledge Base"])


@router.get("/documents")
def list_kb_documents(_admin: dict = Depends(require_admin_user)) -> dict:
    return KnowledgeBaseService.list_documents()


@router.post("/upload")
async def upload_kb_document(
    file: UploadFile = File(...),
    category: str = Form(...),
    replace_existing: bool = Form(default=True),
    _admin: dict = Depends(require_admin_user),
) -> dict:
    result = await KnowledgeBaseService.upload_pdf(
        file=file,
        category=category,
        replace_existing=replace_existing,
    )
    return {"status": "ok", "document": result}


@router.delete("/documents/{doc_id}")
def delete_kb_document(
    doc_id: int,
    _admin: dict = Depends(require_admin_user),
) -> dict:
    return KnowledgeBaseService.delete_document(doc_id)


@router.post("/reindex")
def reindex_kb(
    force_reindex: bool = False,
    _admin: dict = Depends(require_admin_user),
) -> dict:
    return KnowledgeBaseService.reindex_all(force_reindex=force_reindex)
