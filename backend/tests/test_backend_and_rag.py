import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient

# Ensure backend/ is importable
BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.database.connection import init_database  # noqa: E402
from app.main import app  # noqa: E402
from app.rag.chunking import chunk_document_pages, split_text_with_overlap  # noqa: E402
from app.rag.embeddings import embed_query, embed_texts  # noqa: E402
from app.rag.generator import generate_rag_response  # noqa: E402
from app.rag.ingest import get_chroma_collection, ingest_knowledge_base  # noqa: E402
from app.rag.retriever import retrieve_relevant_chunks  # noqa: E402


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    """TestClient backed by an isolated temporary SQLite database and real ChromaDB KB."""
    tmp_dir = tmp_path_factory.mktemp("fixmate_test_db")
    settings = get_settings()
    settings.SQLITE_DB_PATH = str(tmp_dir / "test_fixmate.db")
    init_database()
    with TestClient(app) as c:
        yield c


def test_health_endpoint(client):
    resp = client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "chroma_chunks" in data
    assert "embedding_model" in data


def test_register_and_login_flow(client):
    reg_payload = {
        "full_name": "Test Student",
        "email": "student@fixmate.edu",
        "password": "StrongPassword123",
        "preferred_language": "en",
    }
    reg_resp = client.post("/api/auth/register", json=reg_payload)
    assert reg_resp.status_code == 201
    reg_data = reg_resp.json()
    assert "access_token" in reg_data
    assert reg_data["user"]["email"] == "student@fixmate.edu"

    # Duplicate email should fail with 409
    dup_resp = client.post("/api/auth/register", json=reg_payload)
    assert dup_resp.status_code == 409

    # Login with valid password
    login_resp = client.post(
        "/api/auth/login",
        json={"email": "student@fixmate.edu", "password": "StrongPassword123"},
    )
    assert login_resp.status_code == 200
    assert login_resp.json()["user"]["full_name"] == "Test Student"

    # Login with wrong password
    bad_resp = client.post(
        "/api/auth/login",
        json={"email": "student@fixmate.edu", "password": "WrongPassword"},
    )
    assert bad_resp.status_code == 401


def test_chunking_size_overlap_and_metadata():
    long_text = "Sentence one about Wi-Fi DNS resolution. " * 45
    chunks = split_text_with_overlap(long_text, chunk_size=800, overlap=100)
    assert len(chunks) >= 2
    for ch in chunks:
        assert len(ch) <= 820

    doc_chunks = chunk_document_pages(
        pages=[(1, long_text), (2, "Printer spooler guide page two.")],
        document_name="sample.pdf",
        document_path="network/sample.pdf",
        category="network",
        file_hash="abcdef1234567890",
        chunk_size=800,
        overlap=100,
    )
    assert len(doc_chunks) >= 3
    assert doc_chunks[0].metadata["document_name"] == "sample.pdf"
    assert doc_chunks[0].metadata["category"] == "network"
    assert doc_chunks[0].metadata["page_number"] == 1


def test_embeddings_and_chromadb_ingestion_and_retrieval():
    vecs = embed_texts(["Wi-Fi connected without internet", "Printer shows offline"])
    assert len(vecs) == 2
    assert len(vecs[0]) == 384  # all-MiniLM-L6-v2 embedding dimension

    q_vec = embed_query("How do I fix Wi-Fi no internet?")
    assert len(q_vec) == 384

    # Ingest real sample PDFs in knowledge_base/
    stats = ingest_knowledge_base()
    assert stats["files_scanned"] >= 5
    collection = get_chroma_collection()
    assert collection.count() > 0

    # Running again without force should skip duplicates
    stats_repeat = ingest_knowledge_base()
    assert stats_repeat["files_ingested"] == 0
    assert stats_repeat["files_skipped_duplicate"] >= 5

    # Semantic search should retrieve relevant chunks above threshold
    retrieved = retrieve_relevant_chunks(
        query="My Wi-Fi is connected but websites will not load",
        category="network",
    )
    assert len(retrieved) >= 1
    assert retrieved[0].category == "network"
    assert retrieved[0].similarity_score >= 0.25


def test_generator_empty_retrieval_honesty():
    # Empty retrieval must NOT call Gemini or invent solutions
    answer_en, struct_en = generate_rag_response(
        question="Quantum flux capacitor alignment issue",
        retrieved_chunks=[],
        language="en",
    )
    assert struct_en.found_in_knowledge_base is False
    assert "knowledge base" in answer_en.lower()

    answer_ml, struct_ml = generate_rag_response(
        question="Quantum flux capacitor alignment issue",
        retrieved_chunks=[],
        language="ml",
    )
    assert struct_ml.found_in_knowledge_base is False
    assert len(answer_ml) > 10


def test_chat_and_history_endpoints_with_mocked_gemini(client):
    # Ensure knowledge base is ingested
    ingest_knowledge_base()

    # Register & authenticate
    client.post(
        "/api/auth/register",
        json={
            "full_name": "Chat Tester",
            "email": "chattester@fixmate.edu",
            "password": "Password123",
            "preferred_language": "en",
        },
    )
    login_data = client.post(
        "/api/auth/login",
        json={"email": "chattester@fixmate.edu", "password": "Password123"},
    ).json()
    headers = {"Authorization": f"Bearer {login_data['access_token']}"}

    fake_gemini_json = """{
      "answer_text": "Flush your DNS cache and switch to 1.1.1.1 to resolve Wi-Fi connectivity.",
      "problem_summary": "Wi-Fi is associated locally but DNS resolution fails.",
      "possible_causes": ["Stale DNS cache", "Expired DHCP lease"],
      "step_by_step_solution": [
        {"step": 1, "title": "Flush DNS", "instruction": "Run ipconfig /flushdns in Command Prompt."}
      ],
      "safety_warnings": [],
      "additional_tips": ["Restart your router if other devices also fail."]
    }"""

    mock_interaction = MagicMock()
    mock_interaction.output_text = fake_gemini_json

    settings = get_settings()
    original_key = settings.GEMINI_API_KEY
    settings.GEMINI_API_KEY = "test-key-for-mocked-sdk"

    try:
        with patch("app.rag.generator.genai.Client") as mock_client_cls:
            mock_client_cls.return_value.interactions.create.return_value = mock_interaction
            chat_resp = client.post(
                "/api/chat",
                headers=headers,
                json={
                    "question": "My Wi-Fi is connected but there is no internet",
                    "category": "network",
                    "language": "en",
                },
            )
            mock_client_cls.return_value.interactions.create.assert_called_once()
            call_kwargs = mock_client_cls.return_value.interactions.create.call_args.kwargs
            assert call_kwargs["model"] == "gemini-3.5-flash-lite"
    finally:
        settings.GEMINI_API_KEY = original_key

    assert chat_resp.status_code == 200
    payload = chat_resp.json()
    conv_id = payload["conversation_id"]
    msg_id = payload["message_id"]
    assert payload["structured_solution"]["found_in_knowledge_base"] is True
    assert len(payload["sources"]) >= 1

    # Submit feedback
    fb_resp = client.post(
        "/api/chat/feedback",
        json={"message_id": msg_id, "is_helpful": True},
    )
    assert fb_resp.status_code == 200

    # List history
    hist_resp = client.get("/api/history", headers=headers)
    assert hist_resp.status_code == 200
    assert any(c["conversation_id"] == conv_id for c in hist_resp.json()["conversations"])

    # Fetch conversation detail
    detail_resp = client.get(f"/api/history/{conv_id}", headers=headers)
    assert detail_resp.status_code == 200
    assert len(detail_resp.json()["messages"]) == 2

    # Delete conversation
    del_resp = client.delete(f"/api/history/{conv_id}", headers=headers)
    assert del_resp.status_code == 200
    assert client.get(f"/api/history/{conv_id}", headers=headers).status_code == 404
