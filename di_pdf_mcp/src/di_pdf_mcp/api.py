"""The DI-PDF API client (design, sections 2 and 6).

The access token is sent to the API host only. PDFs are downloaded from S3 by a separate client that never carries
it, and redirects are never followed with it.
"""

from __future__ import annotations

import logging
from typing import Any

import httpx

from di_pdf_mcp import __version__
from di_pdf_mcp.config import Settings

log = logging.getLogger(__name__)
# httpx logs every request URL at INFO, presigned query strings (credentials) included: keep it quiet.
for _noisy in ("httpx", "httpcore"):
    logging.getLogger(_noisy).setLevel(logging.WARNING)

API_TIMEOUT_SECONDS = 60.0  # A backend on a free host may be waking up.
MAX_PDF_BYTES = 5 * 1024 * 1024  # The storage limit: no single file can be larger.
USER_AGENT = f"di-pdf-mcp/{__version__}"

MSG_UNAUTHORIZED = (
    "The DI-PDF access token is invalid, expired or revoked. Create a new one in Settings → Access tokens."
)
MSG_NO_ACCESS = "This file doesn't exist or you no longer have access to it."
MSG_UNAVAILABLE = "DI-PDF isn't responding. It may be starting up; try again in a minute."
MSG_TOO_LARGE = "This PDF is larger than 5 MB and can't be read."
MSG_RATE_LIMITED = "Too many searches. Try again in {seconds} seconds."


class DipdfError(Exception):
    """A failure the assistant can act on. `str(error)` is safe to show: it never holds the token or a URL."""


def _retry_after(response: httpx.Response) -> int:
    try:
        return max(1, int(response.headers.get("Retry-After", "60")))
    except ValueError:
        return 60


class DipdfApi:
    """Calls the API with the access token and unwraps its `{ statusCode, message, data }` envelope."""

    def __init__(
        self,
        settings: Settings,
        *,
        transport: httpx.AsyncBaseTransport | None = None,
        download_transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._api = httpx.AsyncClient(
            base_url=settings.api_url + "/",
            headers={"Authorization": f"Bearer {settings.token}", "User-Agent": USER_AGENT},
            timeout=API_TIMEOUT_SECONDS,
            follow_redirects=False,
            transport=transport,
        )
        # No Authorization header, ever: presigned URLs carry their own credentials.
        self._downloads = httpx.AsyncClient(
            headers={"User-Agent": USER_AGENT},
            timeout=API_TIMEOUT_SECONDS,
            follow_redirects=True,
            transport=download_transport,
        )

    async def aclose(self) -> None:
        await self._api.aclose()
        await self._downloads.aclose()

    async def get(self, path: str, params: dict[str, Any] | None = None) -> Any:
        """GET an API route and return its `data`. Retried once after a 5xx or a timeout."""
        clean = {key: value for key, value in (params or {}).items() if value is not None}
        response: httpx.Response | None = None
        for attempt in (1, 2):
            try:
                response = await self._api.get(path.lstrip("/"), params=clean)
            except (httpx.TimeoutException, httpx.TransportError) as error:
                log.warning("GET %s failed (%s), attempt %d", path, type(error).__name__, attempt)
                if attempt == 2:
                    raise DipdfError(MSG_UNAVAILABLE) from None
                continue
            if response.status_code >= 500 and attempt == 1:
                log.warning("GET %s answered %d, retrying", path, response.status_code)
                continue
            break

        assert response is not None
        return self._unwrap(path, response)

    def _unwrap(self, path: str, response: httpx.Response) -> Any:
        status = response.status_code
        if status == 401:
            raise DipdfError(MSG_UNAUTHORIZED)
        if status in (403, 404):
            raise DipdfError(MSG_NO_ACCESS)
        if status == 429:
            raise DipdfError(MSG_RATE_LIMITED.format(seconds=_retry_after(response)))
        if status >= 500 or 300 <= status < 400:
            log.warning("GET %s answered %d", path, status)
            raise DipdfError(MSG_UNAVAILABLE)
        if status >= 400:
            log.warning("GET %s answered %d", path, status)
            raise DipdfError(f"DI-PDF refused the request ({status}).")
        try:
            body = response.json()
        except ValueError:
            raise DipdfError(MSG_UNAVAILABLE) from None
        return body.get("data") if isinstance(body, dict) and "data" in body else body

    async def download(self, url: str) -> bytes:
        """Fetches a PDF from its presigned URL, stopping at `MAX_PDF_BYTES`. The URL is never logged."""
        for attempt in (1, 2):
            try:
                async with self._downloads.stream("GET", url) as response:
                    if response.status_code >= 500 and attempt == 1:
                        continue
                    if response.status_code != 200:
                        log.warning("PDF download answered %d", response.status_code)
                        raise DipdfError(MSG_UNAVAILABLE)
                    declared = int(response.headers.get("Content-Length") or 0)
                    if declared > MAX_PDF_BYTES:
                        raise DipdfError(MSG_TOO_LARGE)
                    chunks: list[bytes] = []
                    size = 0
                    async for chunk in response.aiter_bytes():
                        size += len(chunk)
                        if size > MAX_PDF_BYTES:
                            raise DipdfError(MSG_TOO_LARGE)
                        chunks.append(chunk)
                    return b"".join(chunks)
            except (httpx.TimeoutException, httpx.TransportError) as error:
                log.warning("PDF download failed (%s), attempt %d", type(error).__name__, attempt)
                if attempt == 2:
                    raise DipdfError(MSG_UNAVAILABLE) from None
        raise DipdfError(MSG_UNAVAILABLE)
