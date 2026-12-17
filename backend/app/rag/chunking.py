import re
from typing import Dict, List, Tuple

from app.models.domain import TextChunk


def normalize_whitespace(text: str) -> str:
    """Clean extracted PDF text while preserving paragraph breaks."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_text_with_overlap(
    text: str,
    chunk_size: int = 800,
    overlap: int = 100,
) -> List[str]:
    """Split text into ~chunk_size chunks with ~overlap characters, preferring sentence/word boundaries."""
    cleaned = normalize_whitespace(text)
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    if overlap >= chunk_size:
        overlap = max(0, chunk_size // 4)

    chunks: List[str] = []
    start = 0
    total_len = len(cleaned)

    while start < total_len:
        end = min(start + chunk_size, total_len)

        if end < total_len:
            # Prefer breaking near paragraph, sentence, or space boundary in the final 25% of the chunk
            search_start = start + int(chunk_size * 0.65)
            window = cleaned[search_start:end]
            split_offset = -1
            for sep in ("\n\n", "\n", ". ", "? ", "! ", " "):
                pos = window.rfind(sep)
                if pos != -1:
                    split_offset = search_start + pos + len(sep)
                    break
            if split_offset > start:
                end = split_offset

        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= total_len:
            break

        next_start = max(end - overlap, start + 1)
        start = next_start

    return chunks


def chunk_document_pages(
    pages: List[Tuple[int, str]],
    document_name: str,
    document_path: str,
    category: str,
    file_hash: str,
    chunk_size: int = 800,
    overlap: int = 100,
) -> List[TextChunk]:
    """Convert extracted (page_number, text) pairs into TextChunk objects with preserved metadata."""
    results: List[TextChunk] = []
    global_idx = 0

    for page_number, page_text in pages:
        page_chunks = split_text_with_overlap(
            page_text,
            chunk_size=chunk_size,
            overlap=overlap,
        )
        for chunk_text in page_chunks:
            chunk_id = f"{file_hash[:12]}_p{page_number}_c{global_idx}"
            meta: Dict[str, str | int] = {
                "document_name": document_name,
                "document_path": document_path,
                "category": category,
                "page_number": page_number,
                "chunk_index": global_idx,
                "file_hash": file_hash,
            }
            results.append(
                TextChunk(
                    chunk_id=chunk_id,
                    text=chunk_text,
                    document_name=document_name,
                    category=category,
                    page_number=page_number,
                    chunk_index=global_idx,
                    file_hash=file_hash,
                    metadata=meta,
                )
            )
            global_idx += 1

    return results
