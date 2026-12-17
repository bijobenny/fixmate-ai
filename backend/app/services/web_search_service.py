from dataclasses import dataclass
import html
import ipaddress
import logging
import re
import socket
import time
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse

import httpx

from app.core.config import get_settings

logger = logging.getLogger("fixmate.web_search")

SERPER_SEARCH_URL = "https://google.serper.dev/search"


class SerperConfigurationError(Exception):
    """Raised when SERPER_API_KEY is missing or placeholder."""


class SerperSearchError(Exception):
    """Raised when Serper API request fails, times out, or hits rate limits."""


@dataclass
class WebSearchResult:
    title: str
    url: str
    domain: str
    snippet: str
    position: int
    favicon_url: str
    extracted_excerpt: str = ""
    credibility_score: float = 0.0


# Simple thread-safe in-memory TTL cache to prevent repeated paid Serper searches
_search_cache: Dict[Tuple[str, int], Tuple[float, List[WebSearchResult]]] = {}


def clear_search_cache() -> None:
    _search_cache.clear()


def _sanitize_key_error(msg: str, api_key: str) -> str:
    if api_key and api_key in msg:
        return msg.replace(api_key, "[REDACTED]")
    return msg


def _extract_domain(url: str) -> str:
    try:
        host = urlparse(url).hostname or ""
        return host.lower().removeprefix("www.")
    except Exception:
        return ""


def _is_public_http_url(url: str) -> bool:
    """Strict SSRF guard: allow only http/https URLs resolving exclusively to public IPs."""
    try:
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https"):
            return False
        host = (parsed.hostname or "").strip().lower()
        if not host or host in ("localhost", "localhost.localdomain"):
            return False

        # Block literal private/reserved IPs immediately
        try:
            ip_obj = ipaddress.ip_address(host)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
                or ip_obj.is_unspecified
            ):
                return False
            return True
        except ValueError:
            pass

        # Resolve DNS and ensure EVERY resolved IP is public
        addr_info = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
        if not addr_info:
            return False
        for entry in addr_info:
            ip_str = entry[4][0]
            ip_obj = ipaddress.ip_address(ip_str)
            if (
                ip_obj.is_private
                or ip_obj.is_loopback
                or ip_obj.is_link_local
                or ip_obj.is_multicast
                or ip_obj.is_reserved
                or ip_obj.is_unspecified
            ):
                return False
        return True
    except Exception:
        return False


def fetch_page_excerpt_safely(url: str, max_chars: int = 1200) -> str:
    """Fetch untrusted webpage text safely with SSRF blocking, timeout, and size cap."""
    if not _is_public_http_url(url):
        return ""

    max_bytes = 200 * 1024
    try:
        with httpx.Client(timeout=6.0, follow_redirects=False) as client:
            resp = client.get(
                url,
                headers={"User-Agent": "FixMateAI-TechSupportBot/1.0"},
            )
            if resp.status_code != 200:
                return ""
            ctype = (resp.headers.get("content-type") or "").lower()
            if "text/html" not in ctype and "text/plain" not in ctype:
                return ""

            raw_text = resp.content[:max_bytes].decode("utf-8", errors="ignore")
    except Exception:
        return ""

    # Strip scripts, styles, and HTML tags cleanly
    cleaned = re.sub(r"(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", raw_text)
    cleaned = re.sub(r"(?s)<[^>]+>", " ", cleaned)
    cleaned = html.unescape(cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:max_chars]


class WebSearchService:
    @staticmethod
    def is_configured() -> bool:
        settings = get_settings()
        key = (settings.SERPER_API_KEY or "").strip()
        return bool(key and key != "your_serper_api_key")

    @staticmethod
    def search_google(
        query: str,
        num_results: Optional[int] = None,
    ) -> List[WebSearchResult]:
        settings = get_settings()
        api_key = (settings.SERPER_API_KEY or "").strip()
        if not api_key or api_key == "your_serper_api_key":
            raise SerperConfigurationError(
                "SERPER_API_KEY is not configured. Add a valid Serper key in backend/.env."
            )

        clean_query = query.strip()
        if not clean_query:
            return []

        count = min(max(1, num_results or settings.SERPER_MAX_RESULTS), 10)
        cache_key = (clean_query.lower(), count)
        now = time.time()

        cached = _search_cache.get(cache_key)
        if cached and (now - cached[0]) < settings.SERPER_CACHE_TTL_SECONDS:
            return [WebSearchResult(**vars(r)) for r in cached[1]]

        payload = {
            "q": clean_query,
            "num": count,
            "gl": "us",
            "hl": "en",
        }
        headers = {
            "X-API-KEY": api_key,
            "Content-Type": "application/json",
        }

        try:
            with httpx.Client(timeout=settings.SERPER_TIMEOUT_SECONDS) as client:
                resp = client.post(SERPER_SEARCH_URL, headers=headers, json=payload)
        except httpx.TimeoutException as exc:
            raise SerperSearchError("Google search via Serper timed out.") from exc
        except httpx.RequestError as exc:
            safe = _sanitize_key_error(str(exc), api_key)
            raise SerperSearchError(f"Network error calling Serper API: {safe}") from exc

        if resp.status_code in (401, 403):
            raise SerperSearchError("Serper API key was rejected (unauthorized).")
        if resp.status_code == 429:
            raise SerperSearchError("Serper API rate limit or quota exceeded.")
        if resp.status_code >= 400:
            raise SerperSearchError(f"Serper API returned HTTP {resp.status_code}.")

        try:
            data = resp.json()
        except Exception as exc:
            raise SerperSearchError("Invalid JSON response from Serper API.") from exc

        organic = data.get("organic") or []
        results: List[WebSearchResult] = []
        for idx, item in enumerate(organic[:count], start=1):
            link = str(item.get("link") or "").strip()
            title = str(item.get("title") or "").strip()
            snippet = str(item.get("snippet") or "").strip()
            if not link or not title:
                continue
            domain = _extract_domain(link)
            favicon = f"https://www.google.com/s2/favicons?domain={domain}&sz=64" if domain else ""
            results.append(
                WebSearchResult(
                    title=title,
                    url=link,
                    domain=domain,
                    snippet=snippet,
                    position=int(item.get("position") or idx),
                    favicon_url=favicon,
                )
            )

        _search_cache[cache_key] = (now, results)
        return results
