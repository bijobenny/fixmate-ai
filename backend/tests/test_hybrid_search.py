import sys
from pathlib import Path
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.database.connection import init_database  # noqa: E402
from app.main import app  # noqa: E402
from app.models.domain import RetrievedChunk  # noqa: E402
from app.schemas.chat import SolutionStep  # noqa: E402
from app.services.web_search_service import (  # noqa: E402
    SerperConfigurationError,
    WebSearchResult,
    _is_public_http_url,
    clear_search_cache,
)


@pytest.fixture(scope="module")
def hybrid_client(tmp_path_factory):
    tmp_dir = tmp_path_factory.mktemp("fixmate_hybrid")
    settings = get_settings()
    orig_db = settings.SQLITE_DB_PATH
    orig_upload = settings.UPLOAD_DIR
    settings.SQLITE_DB_PATH = str(tmp_dir / "hybrid_test.db")
    settings.UPLOAD_DIR = str(tmp_dir / "uploads")
    init_database()
    clear_search_cache()
    with TestClient(app) as client:
        yield client
    settings.SQLITE_DB_PATH = orig_db
    settings.UPLOAD_DIR = orig_upload


def _sample_internal_chunk(score: float = 0.62) -> RetrievedChunk:
    return RetrievedChunk(
        chunk_id="net_1",
        text="Step 1: Restart router. Step 2: Run ipconfig /flushdns to clear corrupted DNS cache.",
        document_name="sample_network_troubleshooting_guide.pdf",
        category="network",
        page_number=2,
        similarity_score=score,
    )


def _sample_web_result() -> WebSearchResult:
    return WebSearchResult(
        title="Fix Wi-Fi connection issues in Windows - Microsoft Support",
        url="https://support.microsoft.com/en-us/windows/fix-wi-fi-connection-issues-in-windows",
        domain="support.microsoft.com",
        snippet="Run the Network troubleshooter, reset TCP/IP stack, and update wireless network drivers.",
        position=1,
        favicon_url="https://www.google.com/s2/favicons?domain=support.microsoft.com&sz=64",
        credibility_score=0.92,
    )


def _fake_hybrid_gen(**kwargs):
    return {
        "answer_text": "Synthesized troubleshooting answer grounded in retrieved evidence.",
        "problem_summary": "Wi-Fi / network resolution summary.",
        "possible_causes": ["Stale DNS cache or router lease mismatch."],
        "step_by_step_solution": [
            SolutionStep(step=1, title="Flush DNS Cache", instruction="Run ipconfig /flushdns."),
            SolutionStep(step=2, title="Restart Router", instruction="Power cycle for 30 seconds."),
        ],
        "safety_warnings": [],
        "additional_tips": ["Keep wireless adapter drivers updated."],
        "conflict_notice": None,
        "evidence_breakdown": {
            "internal_pdf_supported": ["Run ipconfig /flushdns"] if kwargs.get("internal_chunks") else [],
            "web_search_supported": ["Reset TCP/IP stack"] if kwargs.get("web_results") else [],
            "general_ai_explanation": [],
        },
    }


def test_1_internal_pdf_answers_without_serper(hybrid_client):
    strong_chunks = [_sample_internal_chunk(0.68), _sample_internal_chunk(0.55)]
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks", return_value=strong_chunks),
        patch("app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate") as mock_web,
        patch("app.services.hybrid_chat_service.generate_hybrid_rag_response", side_effect=_fake_hybrid_gen),
    ):
        resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "My Wi-Fi is connected but there is no internet access",
                "category": "network",
                "language": "en",
                "search_mode": "internal_first",
            },
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_type"] == "internal_kb"
    assert data["fallback_triggered"] is False
    assert len(data["internal_sources"]) == 2
    assert data["web_sources"] == []
    mock_web.assert_not_called()


def test_2_uncovered_question_triggers_serper_fallback(hybrid_client):
    web_res = [_sample_web_result()]
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks", return_value=[]),
        patch(
            "app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate",
            return_value=("windows 11 kb5034441 error 0x80070643 fix", web_res),
        ) as mock_web,
        patch("app.services.hybrid_chat_service.generate_hybrid_rag_response", side_effect=_fake_hybrid_gen),
    ):
        resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "Windows 11 update KB5034441 fails with error 0x80070643",
                "category": "software",
                "search_mode": "internal_first",
            },
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_type"] == "web_search"
    assert data["fallback_triggered"] is True
    assert data["internal_sources"] == []
    assert len(data["web_sources"]) == 1
    assert data["web_sources"][0]["domain"] == "support.microsoft.com"
    assert "No Sufficient Internal Evidence Found." in data["processing_steps"]
    assert "Searching Google..." in data["processing_steps"]
    mock_web.assert_called_once()


def test_3_partial_weak_internal_evidence_combines_hybrid(hybrid_client):
    # Single chunk with similarity 0.28 < default HYBRID_FALLBACK_THRESHOLD (0.35) -> low/weak
    weak_chunks = [_sample_internal_chunk(0.28)]
    web_res = [_sample_web_result()]
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks", return_value=weak_chunks),
        patch(
            "app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate",
            return_value=("macos dns wifi timeout fix", web_res),
        ) as mock_web,
        patch("app.services.hybrid_chat_service.generate_hybrid_rag_response", side_effect=_fake_hybrid_gen),
    ):
        resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "DNS probe finished nxdomain on custom corporate VPN",
                "category": "network",
                "search_mode": "internal_first",
            },
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_type"] == "hybrid"
    assert data["fallback_triggered"] is True
    assert len(data["internal_sources"]) == 1
    assert len(data["web_sources"]) == 1
    mock_web.assert_called_once()


def test_4_manual_web_search_mode_runs_serper_directly(hybrid_client):
    web_res = [_sample_web_result()]
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks") as mock_rag,
        patch(
            "app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate",
            return_value=("latest python pip ssl certificate verify failed", web_res),
        ) as mock_web,
        patch("app.services.hybrid_chat_service.generate_hybrid_rag_response", side_effect=_fake_hybrid_gen),
    ):
        resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "Why is pip throwing SSL CERTIFICATE_VERIFY_FAILED?",
                "category": "programming",
                "search_mode": "web_search",
            },
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_type"] == "web_search"
    assert data["search_mode"] == "web_search"
    assert data["fallback_triggered"] is False
    mock_rag.assert_not_called()
    mock_web.assert_called_once()


def test_5_missing_serper_api_key_returns_graceful_explanation(hybrid_client):
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks", return_value=[]),
        patch(
            "app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate",
            side_effect=SerperConfigurationError(
                "SERPER_API_KEY is not configured in backend/.env. Set a valid key from serper.dev to enable Google Search fallback."
            ),
        ),
    ):
        resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "Obscure kernel panic error 0xDEADBEEF on custom board",
                "search_mode": "internal_first",
            },
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_type"] == "insufficient"
    assert "SERPER_API_KEY" in data["answer_text"]
    assert data["web_sources"] == []


def test_6_serper_empty_results_does_not_fabricate_answer(hybrid_client):
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks", return_value=[]),
        patch(
            "app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate",
            return_value=("xyzzy nonexistent bug", []),
        ),
        patch("app.services.hybrid_chat_service.generate_hybrid_rag_response") as mock_gen,
    ):
        resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "Fix xyzzy nonexistent quantum driver fault 99999",
                "search_mode": "internal_first",
            },
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_type"] == "insufficient"
    assert data["web_sources"] == []
    assert "could not find reliable troubleshooting guidance" in data["answer_text"].lower()
    mock_gen.assert_not_called()


def test_7_reopen_conversation_preserves_original_sources(hybrid_client):
    weak_chunks = [_sample_internal_chunk(0.28)]
    web_res = [_sample_web_result()]
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks", return_value=weak_chunks),
        patch(
            "app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate",
            return_value=("router dns reset windows", web_res),
        ),
        patch("app.services.hybrid_chat_service.generate_hybrid_rag_response", side_effect=_fake_hybrid_gen),
    ):
        chat_resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "Wi-Fi keeps dropping with DNS timeout on Windows 11",
                "category": "network",
                "search_mode": "hybrid",
            },
        )
    assert chat_resp.status_code == 200
    conv_id = chat_resp.json()["conversation_id"]

    hist_resp = hybrid_client.get(f"/api/history/{conv_id}")
    assert hist_resp.status_code == 200
    detail = hist_resp.json()
    assistant_msgs = [m for m in detail["messages"] if m["role"] == "assistant"]
    assert len(assistant_msgs) == 1
    saved = assistant_msgs[0]
    assert saved["source_type"] == "hybrid"
    assert saved["search_mode"] == "hybrid"
    assert len(saved["sources_json"]) == 1
    assert saved["sources_json"][0]["document_name"] == "sample_network_troubleshooting_guide.pdf"
    assert len(saved["web_sources_json"]) == 1
    assert saved["web_sources_json"][0]["domain"] == "support.microsoft.com"


def test_8_unrelated_general_question_skips_rag_and_serper(hybrid_client):
    with (
        patch("app.services.hybrid_chat_service.retrieve_relevant_chunks") as mock_rag,
        patch("app.services.hybrid_chat_service.WebSearchAgent.search_and_evaluate") as mock_web,
        patch(
            "app.services.hybrid_chat_service.generate_general_chat_reply",
            return_value={
                "answer_text": "Hello! Tell me which technical problem you would like to troubleshoot.",
                "problem_summary": "General greeting — no technical issue submitted yet.",
            },
        ),
    ):
        resp = hybrid_client.post(
            "/api/chat/hybrid",
            json={
                "question": "Hello, how are you?",
                "search_mode": "internal_first",
            },
        )
    assert resp.status_code == 200
    data = resp.json()
    assert data["source_type"] == "general_chat"
    assert data["fallback_triggered"] is False
    assert data["internal_sources"] == []
    assert data["web_sources"] == []
    mock_rag.assert_not_called()
    mock_web.assert_not_called()


def test_ssrf_url_validation_blocks_private_networks():
    assert _is_public_http_url("http://127.0.0.1:8000/api/health") is False
    assert _is_public_http_url("http://localhost/admin") is False
    assert _is_public_http_url("http://169.254.169.254/latest/meta-data/") is False
    assert _is_public_http_url("http://192.168.1.1/login") is False
    assert _is_public_http_url("file:///etc/passwd") is False
    assert _is_public_http_url("https://93.184.216.34/en-us/troubleshoot") is True
