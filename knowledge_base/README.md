# FixMate AI Knowledge Base

This directory stores technical troubleshooting PDF documents organized by category:

- `computer/` – Laptop, desktop, OS, and hardware diagnostics
- `network/` – Wi-Fi, DNS, router, and internet connectivity
- `printer/` – Printer offline, spooler, driver, and paper jam guides
- `mobile/` – Android/iOS battery, app crashes, Bluetooth, and storage
- `software/` – Application freezes, runtime DLLs, and browser troubleshooting
- `programming/` – Python, FastAPI, CORS, and React Native / Expo errors

> **Note:** The included `sample_*.pdf` files are **SAMPLE TEST DATA** created for testing and academic evaluation of the FixMate AI RAG pipeline. They are not official manufacturer manuals.

## How to Add New PDF Documents

1. Place one or more `.pdf` files inside the appropriate category subfolder (e.g., `knowledge_base/network/router_guide.pdf`).
2. Run the ingestion script from `backend/`:
   ```bash
   cd backend
   .venv\Scripts\python.exe -m app.rag.ingest
   ```
   Or trigger ingestion via API while the backend is running:
   ```bash
   curl -X POST http://localhost:8000/api/rag/ingest
   ```
3. Duplicate files (matching SHA-256 hash) are automatically skipped; modified PDFs are cleanly re-indexed.
