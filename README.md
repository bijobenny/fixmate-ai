# FixMate AI – Interactive, Evidence-Grounded RAG Technical Diagnosis & Troubleshooting Assistant

FixMate AI is a full-stack mobile and web application paired with a Retrieval-Augmented Generation (RAG) backend built to diagnose and resolve technical issues across **Computers, Networks, Printers, Mobile Devices, Software Applications, and Programming Errors**.

---

## 1. Core & Advanced Capabilities

- **Interactive Problem Diagnosis:** Guided triage asks one targeted follow-up question at a time, remembers prior answers, narrows down root causes, and triggers ChromaDB RAG retrieval once sufficient context is collected (with an option to skip directly to a general solution).
- **Multimodal Screenshot & Error Image Analysis:** Upload PNG/JPG/WEBP error screenshots (e.g., BSOD, browser errors, tracebacks); Gemini Vision (`gemini-3.5-flash-lite` Interactions API) extracts visible error text and feeds it into the ChromaDB RAG pipeline.
- **Log & Error Code Analyzer:** Automatically detects hex/exception codes (`0x0000011b`, `DNS_PROBE_FINISHED_NXDOMAIN`, `ModuleNotFoundError`, `VCRUNTIME140.dll`), infers OS/programming language, searches ChromaDB with a configurable similarity threshold, and explains errors in simple language.
- **Solution Confidence & Evidence Scoring:** Computes documented `High` / `Medium` / `Low` / `None` retrieval confidence from ChromaDB cosine scores, shows matched PDF filenames, page numbers, similarity scores, excerpts, and explicitly notes that retrieval confidence reflects document relevance rather than a guarantee of correctness.
- **Interactive Step-by-Step Troubleshooting:** Guides users one step at a time with progress tracking, safety warnings, `Fixed` / `Not Fixed` / `Previous` actions, and records resolution outcomes in SQLite.
- **Admin Knowledge Base Management:** Role-protected PDF upload, category assignment, duplicate/version tracking, error reporting, and safe deletion that removes only the targeted document's ChromaDB vectors.
- **Admin Analytics Dashboard & Research Evaluation:** Live SQLite/ChromaDB analytics plus a reproducible benchmark comparing Mode A (Basic Gemini without RAG) vs Mode B (FixMate AI RAG) using Precision@K, Recall@K, MRR, and latency.
- **Hybrid RAG + Serper Google Search Fallback Agent:** Searches internal ChromaDB PDF guides first (`internal_first`), evaluates retrieval confidence against `HYBRID_FALLBACK_THRESHOLD`, and automatically falls back to Google Search via Serper API (`https://google.serper.dev/search`) when internal evidence is missing or weak—plus manual `web_search` and dual-evidence `hybrid` modes, conflict detection, clickable web citations, SSRF protection, and an unrelated-question guard.
- **Multilingual Assistant (English & Malayalam):** Preserves key technical terms (`Wi-Fi`, `Router`, `IP Address`, `DNS`, `Driver`, `Operating System`) in English while keeping ChromaDB retrieval uncorrupted.

---

## 2. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React Native, Expo SDK 58, JavaScript, React Navigation, React Native Paper, Axios, AsyncStorage, `expo-image-picker`, `expo-document-picker`, `expo-clipboard`, `react-native-svg` |
| **Backend API** | Python 3.12, FastAPI, Uvicorn, Pydantic v2, SlowAPI, PyJWT, `bcrypt`, `python-multipart`, Pillow |
| **AI & RAG Pipeline** | Google Gemini Interactions API (`google-genai` + `gemini-3.5-flash-lite`), Sentence Transformers (`all-MiniLM-L6-v2`), ChromaDB, PyPDF |
| **Database** | SQLite (`users`, `conversations`, `messages`, `ingested_documents`, `diagnostic_sessions`, `error_images`, `error_analyses`, `troubleshooting_runs`, `evaluation_runs`) + ChromaDB |

---

## 3. Folder Structure

```text
fixmate-AI/
├── frontend/
│   ├── components/
│   │   ├── AnalyticsChart.js
│   │   ├── BrandHeader.js
│   │   ├── BrandLogo.js
│   │   ├── CategoryCard.js
│   │   ├── ChatBubble.js
│   │   ├── ConfidenceBadge.js
│   │   ├── ConfirmDialog.js
│   │   ├── CustomBottomTabBar.js
│   │   ├── DiagnosticQuestionCard.js
│   │   ├── EmptyState.js
│   │   ├── ErrorAnalysisCard.js
│   │   ├── GlassCard.js
│   │   ├── GradientBackground.js
│   │   ├── ImageUploadCard.js
│   │   ├── KnowledgeDocumentCard.js
│   │   ├── LoadingSkeleton.js
│   │   ├── PremiumButton.js
│   │   ├── ProblemSearchBar.js
│   │   ├── ProgressIndicator.js
│   │   ├── ResponsiveContainer.js
│   │   ├── ServerConfigModal.js
│   │   ├── SolutionStepCard.js
│   │   ├── SourceReferenceCard.js
│   │   ├── SourceStatusBanner.js
│   │   ├── StatusBadge.js
│   │   ├── TypingIndicator.js
│   │   └── WebSourceCard.js
│   ├── context/AuthContext.js
│   ├── hooks/useTroubleshooting.js
│   ├── navigation/AppNavigator.js
│   ├── screens/
│   │   ├── AnalyticsDashboardScreen.js
│   │   ├── ChatScreen.js
│   │   ├── DiagnosisScreen.js
│   │   ├── ErrorAnalyzerScreen.js
│   │   ├── EvaluationScreen.js
│   │   ├── HistoryScreen.js
│   │   ├── HomeScreen.js
│   │   ├── KnowledgeBaseScreen.js
│   │   ├── LoginScreen.js
│   │   ├── ProfileScreen.js
│   │   ├── RegisterScreen.js
│   │   ├── SolutionScreen.js
│   │   ├── SplashScreen.js
│   │   └── TroubleshootingProgressScreen.js
│   ├── services/api.js
│   ├── utils/theme.js
│   ├── App.js
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── agents/ (web_search_agent.py)
│   │   ├── api/ (auth.py, chat.py, history.py, diagnosis.py, image_analysis.py, error_analyzer.py, troubleshooting.py, knowledge_base.py, analytics.py, evaluation.py)
│   │   ├── core/ (config.py, security.py)
│   │   ├── database/ (connection.py, history.py, models.py, migrations/migrate.py)
│   │   ├── models/domain.py
│   │   ├── rag/ (ingest.py, chunking.py, embeddings.py, retriever.py, confidence.py, generator.py)
│   │   ├── schemas/ (auth.py, chat.py, history.py, advanced.py)
│   │   └── services/ (chat_service.py, hybrid_chat_service.py, web_search_service.py, history_service.py, diagnosis_service.py, image_service.py, error_analysis_service.py, troubleshooting_service.py, knowledge_base_service.py, analytics_service.py, evaluation_service.py)
│   ├── tests/ (test_backend_and_rag.py, test_advanced_features.py, test_hybrid_search.py)
│   ├── generate_sample_pdfs.py
│   ├── requirements.txt
│   └── .env.example
├── knowledge_base/
├── vector_db/chroma_db/
├── docs/
└── README.md
```

---

## 4. Setup & Running

### Backend Setup (`c:\Users\benny\Desktop\fixmate-AI\backend`)

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
Copy-Item .env.example .env
# Set GEMINI_API_KEY=<your_google_ai_studio_key> inside .env
# Optional for Google Search Fallback: set SERPER_API_KEY=<your_serper_dev_key> inside .env
.\.venv\Scripts\python.exe -m app.rag.ingest
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
```

### Frontend Setup (`c:\Users\benny\Desktop\fixmate-AI\frontend`)

```powershell
npm install
npm run web        # Opens Expo Web at http://localhost:8081
# or: npm run dev  # Starts Expo Metro for Android Emulator / Expo Go (--tunnel)
```

---

## 5. Key API Endpoints

| Group | Method & Path | Access | Description |
|---|---|---|---|
| **Health** | `GET /api/health` | Public | Backend health, ChromaDB vector count & Gemini status |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `PATCH /api/auth/language` | Public / JWT | User auth, roles (`admin`/`user`), language preference |
| **RAG Chat** | `POST /api/chat`, `POST /api/chat/hybrid`, `POST /api/chat/feedback` | Optional JWT | Semantic search + Serper fallback / Hybrid RAG synthesis & feedback |
| **Diagnosis** | `POST /api/diagnosis/start`, `/answer`, `/skip`, `GET /api/diagnosis/{id}` | Optional JWT | Interactive follow-up question diagnosis |
| **Image** | `POST /api/image/analyze`, `GET /api/image/history` | Optional JWT | Screenshot upload validation, text extraction & RAG |
| **Error Analyzer** | `POST /api/errors/analyze`, `GET /api/errors/history` | Optional JWT | Error code/OS detection, explanation & sources |
| **Troubleshooting** | `POST /api/troubleshooting/start`, `/{id}/step`, `/{id}/feedback` | Optional JWT | Interactive step tracker (`fixed`/`not_fixed`/`back`) |
| **History** | `GET /api/history`, `GET /api/history/{id}`, `DELETE /api/history/{id}` | Optional JWT | SQLite conversation history CRUD |
| **Admin KB** | `GET /api/kb/documents`, `POST /api/kb/upload`, `DELETE /api/kb/documents/{id}`, `POST /api/kb/reindex` | **Admin JWT** | PDF upload, versioning, safe vector deletion |
| **Admin Analytics** | `GET /api/analytics/overview` | **Admin JWT** | Real SQLite/ChromaDB metrics |
| **Evaluation** | `GET /api/evaluation/dataset`, `POST /api/evaluation/run`, `GET /api/evaluation/history` | **Admin JWT** | Precision@K, Recall@K, MRR & Mode A vs Mode B |

---

## 6. Testing

```powershell
cd c:\Users\benny\Desktop\fixmate-AI\backend
.\.venv\Scripts\pytest.exe -v
```

```powershell
cd c:\Users\benny\Desktop\fixmate-AI\frontend
npx expo install --check
```
