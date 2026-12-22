"""Text per page with PDFium, page ranges, and accent-insensitive find (design, rules T2, T4, T5)."""

from __future__ import annotations

import re
import threading
import time
import unicodedata
from collections import OrderedDict
from dataclasses import dataclass

import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_raw

EXTRACT_TIMEOUT_SECONDS = 20.0
CACHE_FILES = 10
SNIPPET_RADIUS = 80
MAX_FIND_MATCHES = 20

MSG_ENCRYPTED = "This PDF is password-protected."
MSG_DAMAGED = "This PDF can't be read."
MSG_TOO_SLOW = "This PDF took too long to read."

# PDFium is not thread-safe: every call into it runs behind this lock.
_PDFIUM_LOCK = threading.Lock()


class PdfReadError(Exception):
    """The PDF can't be read. `str(error)` is safe to show to the assistant."""


class PageRangeError(ValueError):
    """`pages` isn't a valid range. `str(error)` explains the expected form."""


@dataclass(frozen=True)
class ExtractedPdf:
    """The text of every page, 1-based through `page(n)`."""

    pages: tuple[str, ...]

    @property
    def page_count(self) -> int:
        return len(self.pages)

    def page(self, number: int) -> str:
        return self.pages[number - 1]

    @property
    def has_text(self) -> bool:
        return any(text.strip() for text in self.pages)


def _normalise(text: str) -> str:
    # PDFium separates lines with \r\n and may leave NULs and form feeds behind.
    return text.replace("\r\n", "\n").replace("\r", "\n").replace("\x00", "").replace("\x0c", "\n").strip()


def extract_text(data: bytes, timeout: float = EXTRACT_TIMEOUT_SECONDS) -> ExtractedPdf:
    """Reads every page's text. Blocking: call it from a worker thread. Stops after `timeout` seconds."""
    deadline = time.monotonic() + timeout
    with _PDFIUM_LOCK:
        try:
            document = pdfium.PdfDocument(data)
        except pdfium.PdfiumError as error:
            if getattr(error, "err_code", None) in (pdfium_raw.FPDF_ERR_PASSWORD, pdfium_raw.FPDF_ERR_SECURITY):
                raise PdfReadError(MSG_ENCRYPTED) from None
            raise PdfReadError(MSG_DAMAGED) from None
        try:
            pages: list[str] = []
            for index in range(len(document)):
                if time.monotonic() > deadline:
                    raise PdfReadError(MSG_TOO_SLOW)
                page = document[index]
                try:
                    textpage = page.get_textpage()
                    try:
                        pages.append(_normalise(textpage.get_text_range()))
                    finally:
                        textpage.close()
                finally:
                    page.close()
            return ExtractedPdf(tuple(pages))
        except pdfium.PdfiumError:
            raise PdfReadError(MSG_DAMAGED) from None
        finally:
            document.close()


_RANGE_PART = re.compile(r"^(\d+)?\s*(-)?\s*(\d+)?$")


def parse_page_ranges(spec: str | None, page_count: int) -> list[int]:
    """`"1-3, 5, 8-"` → `[1, 2, 3, 5, 8, …, page_count]`, in order, without duplicates. `None` → every page."""
    if page_count <= 0:
        return []
    if spec is None or not spec.strip():
        return list(range(1, page_count + 1))

    chosen: list[int] = []
    seen: set[int] = set()
    for raw in spec.split(","):
        part = raw.strip()
        if not part:
            continue
        match = _RANGE_PART.match(part)
        if not match or not (match.group(1) or match.group(3)):
            raise PageRangeError(f"Invalid page range {part!r}. Use page numbers and ranges such as '1-3, 5, 8-'.")
        start_text, dash, end_text = match.groups()
        start = int(start_text) if start_text else 1
        end = (int(end_text) if end_text else page_count) if dash else start
        if start < 1 or end < start:
            raise PageRangeError(f"Invalid page range {part!r}: pages start at 1 and ranges go upwards.")
        for number in range(start, min(end, page_count) + 1):
            if number not in seen:
                seen.add(number)
                chosen.append(number)
    if not chosen:
        raise PageRangeError(f"No pages in {spec!r}: this PDF has {page_count} page(s).")
    return chosen


def fold(text: str) -> tuple[str, list[int]]:
    """Lower case without Vietnamese (or other) accents, and where each folded character came from.

    `đ` folds to `d`, like the app's search. Returns the folded text and, for each of its characters, the index of the
    original character it came from, so a match can be cut out of the original text.
    """
    folded: list[str] = []
    origin: list[int] = []
    for index, char in enumerate(text):
        if char in "đĐ":
            pieces = "d"
        else:
            pieces = "".join(c for c in unicodedata.normalize("NFD", char) if not unicodedata.combining(c)).casefold()
        for piece in pieces:
            folded.append(piece)
            origin.append(index)
    return "".join(folded), origin


def _collapse_spaces(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


@dataclass(frozen=True)
class FoundText:
    page: int
    text: str
    """The match with up to `SNIPPET_RADIUS` characters around it, on one line."""
    match: str


def find_text(pdf: ExtractedPdf, query: str, limit: int = MAX_FIND_MATCHES) -> tuple[list[FoundText], int]:
    """Up to `limit` matches of `query`, ignoring case and accents, and how many there are in all."""
    needle, _ = fold(_collapse_spaces(query))
    if not needle:
        return [], 0
    found: list[FoundText] = []
    total = 0
    for number, page_text in enumerate(pdf.pages, start=1):
        # Line breaks inside a phrase shouldn't hide it.
        flat = _collapse_spaces(page_text)
        haystack, origin = fold(flat)
        start = haystack.find(needle)
        while start != -1:
            total += 1
            if len(found) < limit:
                first = origin[start]
                last = origin[start + len(needle) - 1] + 1
                left = max(0, first - SNIPPET_RADIUS)
                right = min(len(flat), last + SNIPPET_RADIUS)
                snippet = ("…" if left > 0 else "") + flat[left:right] + ("…" if right < len(flat) else "")
                found.append(FoundText(page=number, text=snippet, match=flat[first:last]))
            start = haystack.find(needle, start + len(needle))
    return found, total


class TextCache:
    """The text of the last `CACHE_FILES` files, in memory for this process only (rule T7).

    Keyed by file id and size, so a replaced file is read again. Access is still checked with the API on every call
    before the cache is used.
    """

    def __init__(self, size: int = CACHE_FILES) -> None:
        self._size = size
        self._items: OrderedDict[tuple[str, int], ExtractedPdf] = OrderedDict()

    def get(self, file_id: str, file_size: int) -> ExtractedPdf | None:
        key = (file_id, file_size)
        item = self._items.get(key)
        if item is not None:
            self._items.move_to_end(key)
        return item

    def put(self, file_id: str, file_size: int, pdf: ExtractedPdf) -> None:
        for key in [key for key in self._items if key[0] == file_id]:
            del self._items[key]
        self._items[(file_id, file_size)] = pdf
        while len(self._items) > self._size:
            self._items.popitem(last=False)

    def __len__(self) -> int:
        return len(self._items)
