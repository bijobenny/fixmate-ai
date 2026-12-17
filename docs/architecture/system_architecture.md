# FixMate AI – System Architecture Overview

## 1. Architectural Layers

1. **Presentation Layer (`frontend/`)**
   - Built with React Native, Expo, JavaScript, React Navigation, and React Native Paper.
   - Manages JWT authentication, language selection (`en` / `ml`), and backend server URL configuration via `AsyncStorage` and `AuthContext`.
   - Communicates exclusively with FastAPI over REST (`frontend/services/api.js`). No Gemini API keys are ever stored in frontend code.

2. **API & Business Logic Layer (`backend/app/api/`, `backend/app/services/`)**
   - **FastAPI** exposes validated Pydantic endpoints for Authentication, Troubleshooting Chat, Feedback, History CRUD, Health Diagnostics, and RAG Ingestion.
   - **SlowAPI** enforces rate limits on auth and chat endpoints.
   - **Security (`backend/app/core/security.py`)**: Uses `bcrypt` password hashing, `PyJWT` bearer tokens, and text sanitization.

3. **RAG Pipeline (`backend/app/rag/`)**
   - **`ingest.py`**: Extracts text page-by-page from `.pdf` files in `knowledge_base/` using `pypdf`, skips corrupted/empty PDFs safely, prevents duplicates via SHA-256 hashes tracked in SQLite, and stores embeddings/chunks/metadata in persistent ChromaDB.
   - **`chunking.py`**: Splits text into ~800-character chunks with ~100-character overlap while respecting paragraph/sentence boundaries.
   - **`embeddings.py`**: Uses `sentence-transformers` (`all-MiniLM-L6-v2`) with normalized embeddings.
   - **`retriever.py`**: Queries ChromaDB cosine index, filters by similarity threshold, and returns ranked chunks with document name and page number.
   - **`generator.py`**: Uses the official `google-genai` SDK Interactions API (`gemini-3.5-flash-lite`) with strict grounding instructions, safety guardrails, multilingual output (`en` / `ml`), and honest empty-retrieval handling.

4. **Storage Layer (`backend/app/database/`, `vector_db/`)**
   - **SQLite (`fixmate.db`)**: Stores `users`, `conversations`, `messages`, and `ingested_documents` with foreign key cascades.
   - **ChromaDB (`vector_db/chroma_db/`)**: Persistent local vector store holding document embeddings and metadata.
