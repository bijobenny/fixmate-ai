# FixMate AI – Architecture & Workflow Diagrams

## 1. High-Level System Architecture

```mermaid
flowchart LR
    User["Mobile User (Android / Expo)"] --> RN["React Native + Expo Frontend"]
    RN -->|"Axios REST + JWT"| API["FastAPI Backend (Uvicorn)"]
    API -->|"User Auth & Chat History"| SQLite["SQLite Database"]
    API -->|"Query Embedding (all-MiniLM-L6-v2)"| Retriever["Semantic Retriever"]
    Retriever -->|"Cosine Similarity Search"| Chroma["ChromaDB Vector Store"]
    Retriever -->|"Top-K Relevant Chunks"| Prompt["Prompt & Safety Builder"]
    Prompt -->|"Grounded Context + History"| Gemini["Google Gemini API (google-genai)"]
    Gemini -->|"Structured JSON Solution"| API
    PDF["Technical PDFs (knowledge_base/)"] -->|"PyPDF + 800-char Chunking"| Ingest["RAG Ingestion Pipeline"]
    Ingest -->|"Embeddings + Metadata"| Chroma
```

## 2. Complete RAG Troubleshooting Workflow

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant App as React Native App
    participant API as FastAPI /api/chat
    participant DB as SQLite DB
    participant Ret as ChromaDB Retriever
    participant LLM as Gemini API

    U->>App: Describe technical problem
    App->>API: POST /api/chat (question, category, language, JWT)
    API->>DB: Load recent turns & save user message
    API->>Ret: Embed query & search ChromaDB (threshold >= 0.25)
    Ret-->>API: Top-K chunks + document/page metadata
    alt No chunks pass similarity threshold
        API-->>App: Honest "No verified KB document found" response
    else Relevant context retrieved
        API->>LLM: Context + history + safety rules + language
        LLM-->>API: Grounded structured JSON solution
        API->>DB: Persist assistant message & sources
        API-->>App: Answer, steps, warnings & source references
    end
```

## 3. SQLite Database Schema

```mermaid
erDiagram
    USERS ||--o{ CONVERSATIONS : owns
    CONVERSATIONS ||--o{ MESSAGES : contains

    USERS {
        int id PK
        string full_name
        string email UK
        string password_hash
        string preferred_language
        string created_at
    }

    CONVERSATIONS {
        string id PK
        int user_id FK
        string title
        string category
        string language
        string created_at
        string updated_at
    }

    MESSAGES {
        int id PK
        string conversation_id FK
        string role
        string content
        string structured_json
        string sources_json
        int feedback
        string created_at
    }

    INGESTED_DOCUMENTS {
        int id PK
        string document_path UK
        string document_name
        string category
        string file_hash
        int page_count
        int chunk_count
        string ingested_at
    }
```
