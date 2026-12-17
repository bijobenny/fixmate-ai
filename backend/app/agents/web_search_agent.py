import re
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse

from app.core.config import get_settings
from app.services.web_search_service import (
    WebSearchResult,
    WebSearchService,
    fetch_page_excerpt_safely,
)

# High-credibility official and technical domains
TRUSTED_DOMAINS: Dict[str, float] = {
    "support.microsoft.com": 1.0,
    "learn.microsoft.com": 1.0,
    "answers.microsoft.com": 0.72,
    "support.apple.com": 1.0,
    "support.google.com": 1.0,
    "developer.android.com": 0.95,
    "docs.python.org": 1.0,
    "fastapi.tiangolo.com": 1.0,
    "docs.expo.dev": 1.0,
    "reactnative.dev": 0.95,
    "developer.mozilla.org": 0.95,
    "wiki.archlinux.org": 0.95,
    "help.ubuntu.com": 0.95,
    "ubuntu.com": 0.9,
    "support.hp.com": 0.95,
    "support.brother.com": 0.95,
    "epson.com": 0.9,
    "canon.com": 0.9,
    "pcsupport.lenovo.com": 0.95,
    "support.lenovo.com": 0.95,
    "dell.com": 0.9,
    "intel.com": 0.9,
    "amd.com": 0.9,
    "nvidia.com": 0.9,
    "developers.cloudflare.com": 0.9,
    "github.com": 0.78,
    "stackoverflow.com": 0.78,
}

BLOCKED_SPAM_DOMAINS = {
    "pinterest.com",
    "quora.com",
    "facebook.com",
    "instagram.com",
    "tiktok.com",
    "amazon.com",
    "flipkart.com",
    "ebay.com",
}

TECH_KEYWORDS = {
    "laptop", "computer", "pc", "windows", "macos", "linux", "ubuntu", "wifi", "wi-fi",
    "internet", "dns", "router", "network", "vpn", "printer", "print", "spooler",
    "phone", "mobile", "android", "iphone", "ios", "bluetooth", "battery", "charging",
    "screen", "display", "trackpad", "touchpad", "keyboard", "mouse", "audio", "sound",
    "usb", "driver", "bsod", "error", "crash", "freeze", "slow", "overheating",
    "python", "pip", "fastapi", "cors", "react", "expo", "node", "npm", "git", "bug",
    "exception", "traceback", "dll", "vcruntime", "software", "install", "update",
    "browser", "chrome", "fix", "troubleshoot", "not working", "failed", "cannot",
}

GREETING_PATTERNS = re.compile(
    r"^(?:(?:hi+|hello+|hey+|good\s+(?:morning|afternoon|evening)|how\s+are\s+you|who\s+are\s+you|what\s+(?:is|are)\s+your\s+name|what\s+can\s+you\s+do|thanks|thank\s+you)[,!?. ]*)+$",
    re.IGNORECASE,
)


def is_unrelated_or_general_question(text: str) -> bool:
    """Detect greetings or non-technical general chatter so we do not trigger RAG or Serper unnecessarily."""
    clean = text.strip()
    if not clean:
        return True
    if GREETING_PATTERNS.match(clean):
        return True

    lower = clean.lower()
    # If any technical keyword or error-code signature exists, treat as technical
    if any(kw in lower for kw in TECH_KEYWORDS):
        return False
    if re.search(r"(0x[0-9a-fA-F]+|ERR_[A-Z0-9_]+|Error|Exception|\.dll|\.py|\.js)", clean):
        return False

    # Purely general non-tech prompts (e.g. "what is the capital of France?", "tell me a joke")
    non_tech_cues = (
        "capital of",
        "tell me a joke",
        "write a poem",
        "recipe for",
        "weather",
        "president of",
        "who won",
        "meaning of life",
    )
    if any(cue in lower for cue in non_tech_cues):
        return True

    return False


def build_optimized_search_query(
    question: str,
    category: Optional[str] = None,
    device_context: Optional[str] = None,
) -> str:
    """Craft a focused Google search query including OS/device/category context."""
    clean = re.sub(r"\s+", " ", question.strip())
    # Keep quoted error codes intact, trim filler words
    filler = re.compile(r"\b(please|kindly|so what to do|help me|i have a problem where)\b", re.I)
    compact = re.sub(r"\s+", " ", filler.sub(" ", clean)).strip()
    parts = [compact[:140]]
    if device_context and device_context.lower() not in compact.lower():
        parts.append(device_context[:40])
    elif category and category != "general" and category.lower() not in compact.lower():
        parts.append(category)
    parts.append("troubleshooting fix")
    return " ".join(parts).strip()


def _canonical_url(url: str) -> str:
    parsed = urlparse(url.strip())
    path = parsed.path.rstrip("/")
    return f"{parsed.scheme}://{parsed.netloc.lower()}{path}?{parsed.query}".rstrip("?")


def _domain_trust_score(domain: str) -> float:
    if domain in TRUSTED_DOMAINS:
        return TRUSTED_DOMAINS[domain]
    for trusted, weight in TRUSTED_DOMAINS.items():
        if domain.endswith("." + trusted):
            return weight
    if domain.endswith(".edu") or domain.endswith(".gov") or domain.endswith(".org"):
        return 0.68
    return 0.35


def _query_relevance_overlap(query: str, title: str, snippet: str) -> float:
    stop = {
        "the", "is", "are", "was", "not", "working", "how", "to", "fix", "my",
        "and", "or", "in", "on", "of", "for", "with", "why", "what", "do", "a",
        "an", "it", "this", "that", "troubleshooting",
    }
    q_tokens = {t for t in re.findall(r"[a-z0-9]{2,}", query.lower()) if t not in stop}
    if not q_tokens:
        q_tokens = set(re.findall(r"[a-z0-9]{2,}", query.lower()))
    doc_tokens = set(re.findall(r"[a-z0-9]{2,}", f"{title} {snippet}".lower()))
    if not q_tokens:
        return 0.0
    overlap = len(q_tokens.intersection(doc_tokens))
    return overlap / len(q_tokens)


class WebSearchAgent:
    @staticmethod
    def search_and_evaluate(
        question: str,
        category: Optional[str] = None,
        device_context: Optional[str] = None,
        max_selected: int = 4,
    ) -> Tuple[str, List[WebSearchResult]]:
        """Generate search query, call Serper, filter/rank credible sources, and optionally extract safe excerpts."""
        search_query = build_optimized_search_query(
            question=question,
            category=category,
            device_context=device_context,
        )
        raw_results = WebSearchService.search_google(search_query)
        if not raw_results:
            return search_query, []

        seen_urls = set()
        scored: List[WebSearchResult] = []

        for res in raw_results:
            if any(res.domain == b or res.domain.endswith("." + b) for b in BLOCKED_SPAM_DOMAINS):
                continue

            canon = _canonical_url(res.url)
            if canon in seen_urls:
                continue
            seen_urls.add(canon)

            relevance = _query_relevance_overlap(question, res.title, res.snippet)
            if relevance < 0.15:
                # Filter out unrelated results
                continue

            trust = _domain_trust_score(res.domain)
            rank_bonus = max(0.0, (10 - res.position) / 20.0)
            combined = round(0.50 * relevance + 0.35 * trust + 0.15 * rank_bonus, 4)
            res.credibility_score = combined
            scored.append(res)

        scored.sort(key=lambda r: r.credibility_score, reverse=True)
        selected = scored[:max_selected]

        settings = get_settings()
        if settings.ENABLE_SAFE_WEB_FETCH and selected:
            for item in selected[:2]:
                if len(item.snippet) < 120:
                    excerpt = fetch_page_excerpt_safely(item.url, max_chars=900)
                    if excerpt:
                        item.extracted_excerpt = excerpt

        return search_query, selected
