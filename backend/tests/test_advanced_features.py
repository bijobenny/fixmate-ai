import io
import sys
from pathlib import Path
from unittest.mock import MagicMock, patch

from fpdf import FPDF
from PIL import Image
import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.database.connection import init_database  # noqa: E402
from app.main import app  # noqa: E402
from app.models.domain import RetrievedChunk  # noqa: E402
from app.rag.confidence import CONFIDENCE_DISCLAIMER, compute_retrieval_confidence  # noqa: E402
from app.rag.ingest import get_chroma_collection, ingest_knowledge_base  # noqa: E402
from app.services.error_analysis_service import detect_error_signatures  # noqa: E402


@pytest.fixture(scope="module")
def env_client(tmp_path_factory):
    tmp_dir = tmp_path_factory.mktemp("fixmate_adv")
    settings = get_settings()
    orig_db = settings.SQLITE_DB_PATH
    orig_upload = settings.UPLOAD_DIR
    settings.SQLITE_DB_PATH = str(tmp_dir / "adv_test.db")
    settings.UPLOAD_DIR = str(tmp_dir / "uploads")
    init_database()
    ingest_knowledge_base()
    with TestClient(app) as c:
        yield c
    settings.SQLITE_DB_PATH = orig_db
    settings.UPLOAD_DIR = orig_upload


def _make_pdf_bytes(text: str) -> bytes:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=12)
    pdf.multi_cell(0, 8, text)
    return bytes(pdf.output())


def _make_png_bytes() -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=(16, 28, 61))
    img.save(buf, format="PNG")
    return buf.getvalue()


def test_confidence_calculation_bands():
    none_c = compute_retrieval_confidence([], similarity_threshold=0.25)
    assert none_c.level == "None"
    assert none_c.disclaimer == CONFIDENCE_DISCLAIMER

    high_chunks = [
        RetrievedChunk("1", "t1", "docA.pdf", "network", 1, 0.72),
        RetrievedChunk("2", "t2", "docB.pdf", "network", 2, 0.58),
    ]
    high_c = compute_retrieval_confidence(high_chunks, similarity_threshold=0.25)
    assert high_c.level == "High"
    assert high_c.matched_documents == 2

    low_chunks = [RetrievedChunk("3", "t3", "docC.pdf", "network", 1, 0.27)]
    low_c = compute_retrieval_confidence(low_chunks, similarity_threshold=0.25)
    assert low_c.level == "Low"


def test_error_signature_detection():
    os_lang, codes = detect_error_signatures(
        "Traceback (most recent call last): ModuleNotFoundError: No module named 'fastapi'"
    )
    assert os_lang == "Python"
    assert "ModuleNotFoundError" in codes

    os_net, net_codes = detect_error_signatures("Chrome error DNS_PROBE_FINISHED_NXDOMAIN")
    assert "Network" in os_net
    assert "DNS_PROBE_FINISHED_NXDOMAIN" in net_codes


def test_admin_auth_and_kb_upload_and_delete(env_client):
    # User 1 becomes admin automatically
    r1 = env_client.post(
        "/api/auth/register",
        json={
            "full_name": "Admin User",
            "email": "admin@fixmate.edu",
            "password": "Password123",
            "preferred_language": "en",
        },
    )
    assert r1.status_code == 201
    assert r1.json()["user"]["role"] == "admin"
    admin_headers = {"Authorization": f"Bearer {r1.json()['access_token']}"}

    # User 2 is standard user
    r2 = env_client.post(
        "/api/auth/register",
        json={
            "full_name": "Regular User",
            "email": "user@fixmate.edu",
            "password": "Password123",
            "preferred_language": "en",
        },
    )
    assert r2.status_code == 201
    assert r2.json()["user"]["role"] == "user"
    user_headers = {"Authorization": f"Bearer {r2.json()['access_token']}"}

    # Regular user must get 403 on admin endpoints
    assert env_client.get("/api/kb/documents", headers=user_headers).status_code == 403
    assert env_client.get("/api/analytics/overview", headers=user_headers).status_code == 403
    assert env_client.get("/api/evaluation/dataset", headers=user_headers).status_code == 403

    # Admin uploads a temporary PDF
    before_count = get_chroma_collection().count()
    pdf_bytes = _make_pdf_bytes(
        "Temporary Test Router Reset Guide: Hold the reset pinhole for 10 seconds to restore factory defaults."
    )
    up_resp = env_client.post(
        "/api/kb/upload",
        headers=admin_headers,
        data={"category": "network", "replace_existing": "true"},
        files={"file": ("temp_test_router_reset.pdf", pdf_bytes, "application/pdf")},
    )
    assert up_resp.status_code == 200
    assert up_resp.json()["document"]["status"] == "indexed"
    assert get_chroma_collection().count() > before_count

    # Find uploaded doc ID and delete it cleanly (must only remove its vectors)
    docs_resp = env_client.get("/api/kb/documents", headers=admin_headers).json()
    uploaded = [d for d in docs_resp["documents"] if d["document_name"] == "temp_test_router_reset.pdf"]
    assert len(uploaded) == 1
    del_resp = env_client.delete(
        f"/api/kb/documents/{uploaded[0]['id']}",
        headers=admin_headers,
    )
    assert del_resp.status_code == 200
    assert del_resp.json()["removed_vectors"] >= 1
    assert get_chroma_collection().count() == before_count


def test_diagnosis_image_error_troubleshooting_analytics_eval(env_client):
    login = env_client.post(
        "/api/auth/login",
        json={"email": "admin@fixmate.edu", "password": "Password123"},
    ).json()
    admin_headers = {"Authorization": f"Bearer {login['access_token']}"}

    settings = get_settings()
    orig_key = settings.GEMINI_API_KEY
    settings.GEMINI_API_KEY = "test-key-adv"

    diag_q1 = MagicMock()
    diag_q1.output_text = '{"ready_for_rag": false, "next_question": "Is Wi-Fi enabled on your device?", "suggested_quick_replies": ["Yes", "No"], "suspected_category": "network", "refined_query": "Wi-Fi disabled"}'

    diag_q2 = MagicMock()
    diag_q2.output_text = '{"ready_for_rag": true, "next_question": null, "suspected_category": "network", "refined_query": "Wi-Fi connected without internet access DNS issue"}'

    rag_json = MagicMock()
    rag_json.output_text = '{"answer_text": "Flush DNS and set 1.1.1.1.", "problem_summary": "DNS resolution stalled.", "possible_causes": ["Stale DNS"], "step_by_step_solution": [{"step": 1, "title": "Flush DNS", "instruction": "Run ipconfig /flushdns."}, {"step": 2, "title": "Restart Router", "instruction": "Power cycle router."}], "safety_warnings": ["Save open browser work first."], "additional_tips": ["Use 5 GHz Wi-Fi."]}'

    img_extract = MagicMock()
    img_extract.output_text = '{"extracted_text": "DNS_PROBE_FINISHED_NXDOMAIN", "detected_category": "network", "short_issue_title": "Browser DNS Error", "rag_search_query": "DNS_PROBE_FINISHED_NXDOMAIN network Wi-Fi"}'

    try:
        with patch("app.rag.generator.genai.Client") as mock_cls:
            mock_cls.return_value.interactions.create.side_effect = [
                diag_q1,
                diag_q2,
                rag_json,
                rag_json,
                img_extract,
                rag_json,
            ]

            # 1. Interactive Diagnosis
            d_start = env_client.post(
                "/api/diagnosis/start",
                headers=admin_headers,
                json={"problem": "My Wi-Fi is not working", "language": "en"},
            )
            assert d_start.status_code == 200
            sid = d_start.json()["session_id"]
            assert d_start.json()["status"] == "in_progress"

            d_ans = env_client.post(
                "/api/diagnosis/answer",
                headers=admin_headers,
                json={"session_id": sid, "answer": "Yes, connected but no internet"},
            )
            assert d_ans.status_code == 200
            assert d_ans.json()["status"] == "completed"
            assert d_ans.json()["final_solution"]["confidence"]["level"] in ("High", "Medium", "Low")

            # 2. Error Analyzer
            err_resp = env_client.post(
                "/api/errors/analyze",
                headers=admin_headers,
                json={"error_text": "DNS_PROBE_FINISHED_NXDOMAIN", "language": "en"},
            )
            assert err_resp.status_code == 200
            assert "DNS_PROBE_FINISHED_NXDOMAIN" in err_resp.json()["detected_codes"]

            # 3. Screenshot Image Analysis
            png_bytes = _make_png_bytes()
            img_resp = env_client.post(
                "/api/image/analyze",
                headers=admin_headers,
                data={"user_note": "Browser screenshot", "language": "en"},
                files={"file": ("error.png", png_bytes, "image/png")},
            )
            assert img_resp.status_code == 200
            assert img_resp.json()["extracted_text"] == "DNS_PROBE_FINISHED_NXDOMAIN"
    finally:
        settings.GEMINI_API_KEY = orig_key

    # Invalid image upload must fail cleanly with 400
    bad_img = env_client.post(
        "/api/image/analyze",
        headers=admin_headers,
        files={"file": ("fake.png", b"not-an-image", "image/png")},
    )
    assert bad_img.status_code == 400

    # 4. Interactive Step-by-Step Troubleshooting
    ts_start = env_client.post(
        "/api/troubleshooting/start",
        headers=admin_headers,
        json={
            "problem_title": "Wi-Fi no internet",
            "category": "network",
            "steps": [
                {"step": 1, "title": "Flush DNS", "instruction": "Run ipconfig /flushdns"},
                {"step": 2, "title": "Restart Router", "instruction": "Unplug for 30s"},
            ],
        },
    )
    assert ts_start.status_code == 200
    run_id = ts_start.json()["run_id"]

    ts_step1 = env_client.post(
        f"/api/troubleshooting/{run_id}/step",
        json={"action": "not_fixed"},
    )
    assert ts_step1.status_code == 200
    assert ts_step1.json()["current_step_index"] == 1

    ts_back = env_client.post(
        f"/api/troubleshooting/{run_id}/step",
        json={"action": "back"},
    )
    assert ts_back.status_code == 200
    assert ts_back.json()["current_step_index"] == 0

    ts_fixed = env_client.post(
        f"/api/troubleshooting/{run_id}/step",
        json={"action": "fixed"},
    )
    assert ts_fixed.status_code == 200
    assert ts_fixed.json()["status"] == "resolved"

    # 5. Analytics Overview (real SQLite counts)
    analytics_resp = env_client.get("/api/analytics/overview", headers=admin_headers)
    assert analytics_resp.status_code == 200
    a_data = analytics_resp.json()
    assert a_data["total_users"] >= 2
    assert a_data["resolution_stats"]["resolved"] >= 1
    assert a_data["knowledge_base_documents"] >= 6

    # 6. Research Evaluation Run (retrieval metrics)
    eval_resp = env_client.post(
        "/api/evaluation/run",
        headers=admin_headers,
        json={"run_name": "Automated Test Run", "top_k": 4, "include_live_gemini": False},
    )
    assert eval_resp.status_code == 200
    e_data = eval_resp.json()
    assert e_data["dataset_size"] == 6
    assert e_data["avg_recall_at_k"] > 0.5
    assert e_data["avg_mrr"] > 0.5


def test_device_diagnosis_unclear_screenshot_and_personalized_rag(env_client):
    login = env_client.post(
        "/api/auth/login",
        json={"email": "admin@fixmate.edu", "password": "Password123"},
    ).json()
    headers = {"Authorization": f"Bearer {login['access_token']}"}

    # Consent required
    no_consent = env_client.post(
        "/api/diagnosis/device",
        headers=headers,
        json={"os_name": "Windows 11", "consent_granted": False},
    )
    assert no_consent.status_code == 400

    # Save device profile
    dev_resp = env_client.post(
        "/api/diagnosis/device",
        headers=headers,
        json={
            "os_name": "Windows 11",
            "os_version": "23H2",
            "device_type": "Laptop",
            "device_model": "ThinkPad X1",
            "available_ram": "16 GB",
            "storage_info": "512 GB SSD",
            "software_details": "Chrome",
            "consent_granted": True,
        },
    )
    assert dev_resp.status_code == 200
    dev_id = dev_resp.json()["device_profile_id"]

    latest = env_client.get("/api/diagnosis/device/latest", headers=headers)
    assert latest.status_code == 200
    assert latest.json()["os_name"] == "Windows 11"

    settings = get_settings()
    orig_key = settings.GEMINI_API_KEY
    settings.GEMINI_API_KEY = "test-key-pers"

    unclear_img = MagicMock()
    unclear_img.output_text = '{"unclear_screenshot": true, "clarification_question": "Screenshot is blurry. What error text appears?", "extracted_text": "", "detected_category": "general", "detected_software_or_os": "Unknown", "short_issue_title": "Unclear", "rag_search_query": ""}'

    pers_rag = MagicMock()
    pers_rag.output_text = '{"answer_text": "On Windows 11, flush DNS and renew DHCP.", "problem_summary": "Wi-Fi connected without internet on Windows 11.", "detected_error": "Connected, No Internet", "possible_root_causes": ["Stale DNS cache"], "recommended_solutions": ["Flush DNS"], "step_by_step_instructions": [{"step": 1, "title": "Flush DNS", "instruction": "Run ipconfig /flushdns"}], "safety_warnings": [], "general_suggestions": [], "troubleshooting_success_check": "Did this resolve your problem?"}'

    try:
        with patch("app.rag.generator.genai.Client") as mock_cls:
            mock_cls.return_value.interactions.create.side_effect = [unclear_img, pers_rag]

            # Unclear screenshot returns clarification instead of fabricating solution
            png_bytes = _make_png_bytes()
            img_resp = env_client.post(
                "/api/image/analyze",
                headers=headers,
                files={"file": ("blurry.png", png_bytes, "image/png")},
            )
            assert img_resp.status_code == 200
            assert img_resp.json()["unclear_screenshot"] is True
            assert img_resp.json()["rag_response"] is None

            # Personalized RAG combines device + error + ChromaDB
            pers_resp = env_client.post(
                "/api/chat/personalized",
                headers=headers,
                json={
                    "question": "My laptop is connected to Wi-Fi, but internet is not working.",
                    "category": "network",
                    "language": "en",
                    "device_profile_id": dev_id,
                    "extracted_error": "Connected, No Internet",
                    "diagnostic_answers": [{"question": "Do other devices work?", "answer": "Yes"}],
                },
            )
            assert pers_resp.status_code == 200
            pdata = pers_resp.json()
            assert pdata["device_information"]["os_name"] == "Windows 11"
            assert pdata["knowledge_base_supported"] is True
            assert len(pdata["step_by_step_instructions"]) >= 1
    finally:
        settings.GEMINI_API_KEY = orig_key

    # Troubleshooting /progress alias
    ts_start = env_client.post(
        "/api/troubleshooting/start",
        headers=headers,
        json={
            "problem_title": "Personalized Wi-Fi",
            "category": "network",
            "steps": [{"step": 1, "title": "Flush DNS", "instruction": "Run ipconfig /flushdns"}],
        },
    ).json()
    prog = env_client.post(
        "/api/troubleshooting/progress",
        json={"run_id": ts_start["run_id"], "action": "fixed"},
    )
    assert prog.status_code == 200
    assert prog.json()["status"] == "resolved"
