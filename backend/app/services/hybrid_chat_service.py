import uuid
from typing import Any, Dict, List, Optional

from fastapi import HTTPException, status

from app.agents.web_search_agent import (
    WebSearchAgent,
    is_unrelated_or_general_question,
)
from app.core.config import get_settings
from app.core.security import sanitize_text
from app.database.history import HistoryRepository
from app.rag.confidence import compute_retrieval_confidence
from app.rag.generator import (
    GeminiConfigurationError,
    GeminiGenerationError,
    generate_general_chat_reply,
    generate_hybrid_rag_response,
)
from app.rag.retriever import RetrievedChunk, retrieve_relevant_chunks
from app.schemas.advanced import (
    EvidenceBreakdown,
    HybridChatRequest,
    HybridChatResponse,
    HybridSourceType,
    WebSourceReference,
)
from app.schemas.chat import ConfidenceInfo, SolutionStep, SourceReference, StructuredSolution
from app.services.chat_service import infer_category
from app.services.web_search_service import SerperConfigurationError, SerperSearchError, WebSearchResult


def _build_confidence_info(
    chunks: List[RetrievedChunk], threshold: float
) -> ConfidenceInfo:
    assessment = compute_retrieval_confidence(chunks, similarity_threshold=threshold)
    return ConfidenceInfo(
        level=assessment.level,  # type: ignore
        score=assessment.score,
        matched_chunks=assessment.matched_chunks,
        matched_documents=assessment.matched_documents,
        similarity_threshold=assessment.similarity_threshold,
        explanation=assessment.explanation,
        disclaimer=assessment.disclaimer,
    )


def _map_internal_sources(chunks: List[RetrievedChunk]) -> List[SourceReference]:
    return [
        SourceReference(
            document_name=ch.document_name,
            category=ch.category,
            page_number=ch.page_number,
            similarity_score=ch.similarity_score,
            excerpt=ch.text[:220] + ("..." if len(ch.text) > 220 else ""),
        )
        for ch in chunks
    ]


def _map_web_sources(results: List[WebSearchResult]) -> List[WebSourceReference]:
    return [
        WebSourceReference(
            title=r.title,
            url=r.url,
            domain=r.domain,
            snippet=r.snippet,
            position=r.position,
            favicon_url=r.favicon_url,
            credibility_score=r.credibility_score,
        )
        for r in results
    ]


class HybridChatService:
    """Orchestrates Internal ChromaDB RAG + Serper Google Search fallback and hybrid synthesis."""

    @staticmethod
    def process_hybrid_chat(
        payload: HybridChatRequest,
        user_id: Optional[int] = None,
    ) -> HybridChatResponse:
        settings = get_settings()
        threshold = (
            payload.similarity_threshold
            if payload.similarity_threshold is not None
            else settings.SIMILARITY_THRESHOLD
        )
        fallback_threshold = settings.HYBRID_FALLBACK_THRESHOLD

        clean_question = sanitize_text(payload.question, max_length=2000)
        category = infer_category(clean_question, payload.category)
        conversation_id = payload.conversation_id or f"conv-{uuid.uuid4().hex[:12]}"
        recent_history = HistoryRepository.get_recent_messages(conversation_id, limit=6)

        title = clean_question[:80] + ("..." if len(clean_question) > 80 else "")
        HistoryRepository.ensure_conversation(
            conversation_id=conversation_id,
            user_id=user_id,
            title=title,
            category=category,
            language=payload.language,
        )
        HistoryRepository.add_message(
            conversation_id=conversation_id,
            role="user",
            content=clean_question,
            search_mode=payload.search_mode,
        )

        processing_steps: List[str] = []

        # Test 8 guard: unrelated greetings / non-troubleshooting messages skip RAG and Serper
        if is_unrelated_or_general_question(clean_question):
            processing_steps.append("General conversation detected — skipped KB and Web Search.")
            general_reply = generate_general_chat_reply(clean_question, payload.language)
            structured = StructuredSolution(
                problem_summary=general_reply["problem_summary"],
                possible_causes=[],
                step_by_step_solution=[],
                safety_warnings=[],
                additional_tips=[
                    "Describe a Computer, Network, Printer, Mobile, Software, or Programming problem to start troubleshooting."
                ],
                found_in_knowledge_base=False,
            )
            confidence_info = _build_confidence_info([], threshold)
            return HybridChatService._persist_and_return(
                conversation_id=conversation_id,
                answer_text=general_reply["answer_text"],
                structured=structured,
                source_type="general_chat",
                search_mode=payload.search_mode,
                internal_sources=[],
                web_sources=[],
                confidence_info=confidence_info,
                fallback_triggered=False,
                conflict_notice=None,
                evidence_breakdown=EvidenceBreakdown(
                    general_ai_explanation=[general_reply["answer_text"]]
                ),
                processing_steps=processing_steps,
                search_query_used=None,
            )

        retrieved_chunks: List[RetrievedChunk] = []
        web_results: List[WebSearchResult] = []
        fallback_triggered = False
        need_web_search = False
        search_query_used: Optional[str] = None
        serper_error_message: Optional[str] = None

        # Step 1: Internal ChromaDB retrieval for internal_first and hybrid modes
        if payload.search_mode in ("internal_first", "hybrid"):
            processing_steps.append("Searching FixMate Knowledge Base...")
            retrieved_chunks = retrieve_relevant_chunks(
                query=clean_question,
                category=category if category != "general" else None,
                similarity_threshold=threshold,
            )
            # Retry across all categories if category filter returned nothing
            if not retrieved_chunks and category != "general":
                retrieved_chunks = retrieve_relevant_chunks(
                    query=clean_question,
                    category=None,
                    similarity_threshold=threshold,
                )
            processing_steps.append("Checking Technical Documents...")

        confidence_info = _build_confidence_info(retrieved_chunks, threshold)

        if payload.search_mode == "internal_first":
            internal_sufficient = (
                len(retrieved_chunks) > 0
                and confidence_info.score >= fallback_threshold
                and confidence_info.level != "low"
            )
            if not internal_sufficient:
                processing_steps.append("No Sufficient Internal Evidence Found.")
                fallback_triggered = True
                need_web_search = True
        elif payload.search_mode == "web_search":
            need_web_search = True
        elif payload.search_mode == "hybrid":
            need_web_search = True

        # Step 2: Serper Google Search (when triggered by fallback or requested explicitly)
        if need_web_search:
            processing_steps.append("Searching Google...")
            try:
                search_query_used, web_results = WebSearchAgent.search_and_evaluate(
                    question=clean_question,
                    category=category,
                    device_context=payload.device_context,
                )
                if web_results:
                    processing_steps.append("Analysing Web Sources...")
            except SerperConfigurationError as exc:
                serper_error_message = str(exc)
                processing_steps.append("Web Search Unavailable (API Key Missing).")
            except SerperSearchError as exc:
                serper_error_message = str(exc)
                processing_steps.append("Web Search Request Failed.")

        internal_sources = _map_internal_sources(retrieved_chunks)
        web_sources = _map_web_sources(web_results)

        # Handle Serper missing/error gracefully when no sufficient internal backup exists (Test 5)
        if serper_error_message and not retrieved_chunks:
            friendly = (
                f"Web search fallback could not run: {serper_error_message} "
                "No matching internal PDF guide was found for this question either."
            )
            if payload.language == "ml":
                friendly = (
                    f"വെബ് സെർച്ച് പ്രവർത്തിപ്പിക്കാൻ കഴിഞ്ഞില്ല: {serper_error_message} "
                    "ഇന്റേണൽ PDF രേഖകളിലും ഈ പ്രശ്നത്തിന് പരിഹാരം കണ്ടെത്താനായില്ല."
                )
            structured = StructuredSolution(
                problem_summary=f"Unable to search external sources for: {clean_question}",
                possible_causes=[
                    "Internal knowledge base did not contain matching troubleshooting chunks.",
                    "Serper Google Search API is unavailable or not configured.",
                ],
                step_by_step_solution=[
                    SolutionStep(
                        step=1,
                        title="Check Backend Web Search Configuration",
                        instruction="Ensure SERPER_API_KEY is configured in backend/.env and restart the FastAPI server, or switch to a supported category PDF.",
                    )
                ],
                safety_warnings=[serper_error_message],
                additional_tips=["You can also upload an official PDF guide under Knowledge Base Management."],
                found_in_knowledge_base=False,
            )
            return HybridChatService._persist_and_return(
                conversation_id=conversation_id,
                answer_text=friendly,
                structured=structured,
                source_type="insufficient",
                search_mode=payload.search_mode,
                internal_sources=[],
                web_sources=[],
                confidence_info=confidence_info,
                fallback_triggered=fallback_triggered,
                conflict_notice=None,
                evidence_breakdown=EvidenceBreakdown(general_ai_explanation=[friendly]),
                processing_steps=processing_steps,
                search_query_used=search_query_used,
            )

        # Handle no relevant internal chunks AND no relevant web results without fabricating (Test 6)
        if not retrieved_chunks and not web_results:
            no_evidence_msg = (
                f'I could not find reliable troubleshooting guidance for "{clean_question}" '
                "in either the FixMate internal PDF knowledge base or trusted web search results. "
                "Please add more details (device model, OS, or exact error code) and try again."
            )
            if payload.language == "ml":
                no_evidence_msg = (
                    f'"{clean_question}" എന്ന പ്രശ്നത്തിന് വിശ്വസനീയമായ പരിഹാരം FixMate PDF രേഖകളിലോ '
                    "വെബ് തിരയലിലോ കണ്ടെത്താനായില്ല. ദയവായി എറർ കോഡും ഉപകരണ വിവരങ്ങളും ചേർത്ത് വീണ്ടും ശ്രമിക്കുക."
                )
            structured = StructuredSolution(
                problem_summary=f"Insufficient verified evidence for: {clean_question}",
                possible_causes=[
                    "No matching internal knowledge base passages met the similarity threshold.",
                    "Google Search did not return relevant trusted technical sources.",
                ],
                step_by_step_solution=[
                    SolutionStep(
                        step=1,
                        title="Refine Query with Specific Symptoms",
                        instruction="Include the exact error message, operating system, or hardware model so FixMate AI can locate relevant documentation.",
                    )
                ],
                safety_warnings=[],
                additional_tips=["No unverified troubleshooting steps were invented."],
                found_in_knowledge_base=False,
            )
            return HybridChatService._persist_and_return(
                conversation_id=conversation_id,
                answer_text=no_evidence_msg,
                structured=structured,
                source_type="insufficient",
                search_mode=payload.search_mode,
                internal_sources=[],
                web_sources=[],
                confidence_info=confidence_info,
                fallback_triggered=fallback_triggered,
                conflict_notice=None,
                evidence_breakdown=EvidenceBreakdown(general_ai_explanation=[no_evidence_msg]),
                processing_steps=processing_steps,
                search_query_used=search_query_used,
            )

        # Step 3: Determine final source_type and synthesize answer via Gemini
        if retrieved_chunks and web_results:
            source_type: HybridSourceType = "hybrid"
        elif web_results:
            source_type = "web_search"
        else:
            source_type = "internal_kb"

        processing_steps.append("Preparing Your Solution...")
        try:
            gen = generate_hybrid_rag_response(
                question=clean_question,
                language=payload.language,
                internal_chunks=retrieved_chunks,
                web_results=web_results,
                history_messages=recent_history,
                device_context=payload.device_context,
                search_mode=payload.search_mode,
            )
        except GeminiConfigurationError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=str(exc),
            ) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc

        conflict_notice = gen.get("conflict_notice")
        if serper_error_message and retrieved_chunks:
            extra_warn = f"Note: Google Search fallback was unavailable ({serper_error_message}); this response uses internal PDF evidence only."
            gen["safety_warnings"].append(extra_warn)

        structured = StructuredSolution(
            problem_summary=gen["problem_summary"],
            possible_causes=gen["possible_causes"],
            step_by_step_solution=gen["step_by_step_solution"],
            safety_warnings=gen["safety_warnings"],
            additional_tips=gen["additional_tips"],
            found_in_knowledge_base=bool(retrieved_chunks),
        )
        eb_dict = gen.get("evidence_breakdown") or {}
        evidence_breakdown = EvidenceBreakdown(
            internal_pdf_supported=eb_dict.get("internal_pdf_supported", []),
            web_search_supported=eb_dict.get("web_search_supported", []),
            general_ai_explanation=eb_dict.get("general_ai_explanation", []),
        )

        return HybridChatService._persist_and_return(
            conversation_id=conversation_id,
            answer_text=gen["answer_text"],
            structured=structured,
            source_type=source_type,
            search_mode=payload.search_mode,
            internal_sources=internal_sources,
            web_sources=web_sources,
            confidence_info=confidence_info,
            fallback_triggered=fallback_triggered,
            conflict_notice=conflict_notice,
            evidence_breakdown=evidence_breakdown,
            processing_steps=processing_steps,
            search_query_used=search_query_used,
        )

    @staticmethod
    def _persist_and_return(
        conversation_id: str,
        answer_text: str,
        structured: StructuredSolution,
        source_type: HybridSourceType,
        search_mode: str,
        internal_sources: List[SourceReference],
        web_sources: List[WebSourceReference],
        confidence_info: ConfidenceInfo,
        fallback_triggered: bool,
        conflict_notice: Optional[str],
        evidence_breakdown: EvidenceBreakdown,
        processing_steps: List[str],
        search_query_used: Optional[str],
    ) -> HybridChatResponse:
        internal_dicts = [s.model_dump() for s in internal_sources]
        web_dicts = [w.model_dump() for w in web_sources]

        structured_dict: Dict[str, Any] = structured.model_dump()
        structured_dict["confidence"] = confidence_info.model_dump()
        structured_dict["source_type"] = source_type
        structured_dict["conflict_notice"] = conflict_notice
        structured_dict["evidence_breakdown"] = evidence_breakdown.model_dump()

        retrieval_info = {
            "confidence": confidence_info.model_dump(),
            "processing_steps": processing_steps,
            "search_query_used": search_query_used,
            "internal_count": len(internal_sources),
            "web_count": len(web_sources),
        }

        assistant_msg = HistoryRepository.add_message(
            conversation_id=conversation_id,
            role="assistant",
            content=answer_text,
            structured=structured_dict,
            sources=internal_dicts,
            search_mode=search_mode,
            source_type=source_type,
            web_sources=web_dicts,
            fallback_triggered=fallback_triggered,
            retrieval_info=retrieval_info,
        )

        return HybridChatResponse(
            conversation_id=conversation_id,
            message_id=int(assistant_msg["id"]),
            answer_text=answer_text,
            structured_solution=structured,
            source_type=source_type,
            search_mode=search_mode,  # type: ignore
            internal_sources=internal_sources,
            web_sources=web_sources,
            retrieval_confidence=confidence_info,
            fallback_triggered=fallback_triggered,
            conflict_notice=conflict_notice,
            evidence_breakdown=evidence_breakdown,
            processing_steps=processing_steps,
            search_query_used=search_query_used,
            created_at=str(assistant_msg["created_at"]),
        )
