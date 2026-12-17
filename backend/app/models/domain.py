from dataclasses import dataclass, field
from typing import Dict, List, Optional


@dataclass
class TextChunk:
    chunk_id: str
    text: str
    document_name: str
    category: str
    page_number: int
    chunk_index: int
    file_hash: str
    metadata: Dict[str, str | int] = field(default_factory=dict)


@dataclass
class RetrievedChunk:
    chunk_id: str
    text: str
    document_name: str
    category: str
    page_number: int
    similarity_score: float
