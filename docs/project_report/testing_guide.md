# FixMate AI – Testing Guide & Verification Cases

## Automated Backend & RAG Test Suite

Run the pytest suite from `backend/`:

```bash
cd backend
.venv\Scripts\pytest.exe -v
```

### Covered Test Scenarios

| # | Test Area | Verification Method |
|---|---|---|
| 1 | User registration & login | `test_register_and_login_flow` validates bcrypt hashing, JWT issuance, duplicate 409 handling, and invalid password 401 rejection. |
| 2 | PDF document ingestion | `test_embeddings_and_chromadb_ingestion_and_retrieval` runs `ingest_knowledge_base()` against `knowledge_base/*.pdf` and checks duplicate-skip logic. |
| 3 | Text chunking | `test_chunking_size_overlap_and_metadata` verifies ~800-char chunk bounds, 100-char overlap, and page/category metadata preservation. |
| 4 | Embedding generation | Verifies 384-dim vectors from `all-MiniLM-L6-v2`. |
| 5 | ChromaDB storage & semantic search | Verifies non-empty collection persistence and similarity-threshold filtering for network troubleshooting queries. |
| 6 | Empty retrieval honesty | `test_generator_empty_retrieval_honesty` confirms empty retrieval returns an honest "no matching document" response in both English and Malayalam without fabricating steps. |
| 7 | RAG answer generation & sources | `test_chat_and_history_endpoints_with_mocked_gemini` tests `/api/chat`, structured steps, source references, `/api/chat/feedback`, and `/api/history` CRUD. |

## Manual Live End-to-End Verification (With Real `GEMINI_API_KEY`)

1. Copy `backend/.env.example` to `backend/.env` and set a valid `GEMINI_API_KEY`.
2. Generate sample PDFs and ingest them:
   ```bash
   cd backend
   .venv\Scripts\python.exe generate_sample_pdfs.py
   .venv\Scripts\python.exe -m app.rag.ingest
   ```
3. Start FastAPI:
   ```bash
   .venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
4. Verify `/api/health` returns `"gemini_configured": true` and `"chroma_chunks" > 0`.
5. Launch the Expo app in `frontend/`, register a user, ask `"Wi-Fi is connected but there is no internet."`, switch language to Malayalam in Profile, and test a follow-up question.
