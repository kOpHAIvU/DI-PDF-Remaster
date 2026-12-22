import pypdfium2 as pdfium
import pypdfium2.raw as pdfium_raw
import pytest

from di_pdf_mcp import pdf_text
from di_pdf_mcp.pdf_text import (
    ExtractedPdf,
    PageRangeError,
    PdfReadError,
    TextCache,
    extract_text,
    find_text,
    fold,
    parse_page_ranges,
)
from pdfs import make_pdf


def test_extracts_text_per_page_and_marks_pages_without_text():
    pdf = extract_text(make_pdf([["Refund policy", "30 days"], [], ["Appendix"]]))
    assert pdf.page_count == 3
    assert pdf.page(1) == "Refund policy\n30 days"
    assert pdf.page(2) == ""
    assert pdf.has_text


def test_a_scan_has_no_text():
    assert not extract_text(make_pdf([[], []])).has_text


def test_damaged_pdf():
    with pytest.raises(PdfReadError, match="can't be read"):
        extract_text(b"%PDF-1.4 garbage")


@pytest.mark.parametrize("code", [pdfium_raw.FPDF_ERR_PASSWORD, pdfium_raw.FPDF_ERR_SECURITY])
def test_encrypted_pdf(monkeypatch, code):
    def refuse(*_args, **_kwargs):
        raise pdfium.PdfiumError("Failed to load document", err_code=code)

    monkeypatch.setattr(pdf_text.pdfium, "PdfDocument", refuse)
    with pytest.raises(PdfReadError, match="password-protected"):
        extract_text(b"%PDF")


def test_stops_after_the_time_limit():
    with pytest.raises(PdfReadError, match="too long"):
        extract_text(make_pdf([["a"]] * 3), timeout=-1)


@pytest.mark.parametrize(
    ("spec", "expected"),
    [
        (None, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
        ("", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]),
        ("1-3, 5, 8-", [1, 2, 3, 5, 8, 9, 10]),
        ("5,5,2", [5, 2]),
        ("-2", [1, 2]),
        ("9-40", [9, 10]),
        (" 3 - 4 ", [3, 4]),
    ],
)
def test_page_ranges(spec, expected):
    assert parse_page_ranges(spec, 10) == expected


@pytest.mark.parametrize("spec", ["a", "3-1", "0", "1-2-3", "-", "11-"])
def test_bad_page_ranges(spec):
    with pytest.raises(PageRangeError):
        parse_page_ranges(spec, 10)


def test_folds_case_and_vietnamese_accents():
    assert fold("Hợp Đồng")[0] == "hop dong"
    assert fold("ĐƯỜNG")[0] == "duong"
    text = "Xem hợp đồng"
    folded, origin = fold(text)
    start = folded.index("hop dong")
    assert text[origin[start] : origin[start + len("hop dong") - 1] + 1] == "hợp đồng"


def test_finds_words_ignoring_accents_and_line_breaks():
    pdf = ExtractedPdf(("Điều 1. Hợp đồng\nlao động", "không có", "HỢP ĐỒNG mua bán; hợp đồng thuê"))
    found, total = find_text(pdf, "hop dong")
    assert total == 3
    assert [(f.page, f.match) for f in found] == [(1, "Hợp đồng"), (3, "HỢP ĐỒNG"), (3, "hợp đồng")]
    found, _ = find_text(pdf, "dong lao")
    assert found[0].match == "đồng lao"
    assert find_text(pdf, "d")[1] >= 4  # đ matches d


def test_find_caps_matches_and_keeps_the_total():
    pdf = ExtractedPdf(("word " * 50,))
    found, total = find_text(pdf, "word")
    assert len(found) == 20
    assert total == 50


def test_find_snippets_are_short():
    pdf = ExtractedPdf(("x" * 500 + " needle " + "y" * 500,))
    [found], _ = find_text(pdf, "needle")
    assert found.text.startswith("…") and found.text.endswith("…")
    assert len(found.text) < 200


def test_cache_keeps_the_last_ten_and_forgets_replaced_files():
    cache = TextCache()
    for index in range(12):
        cache.put(f"f{index}", 1, ExtractedPdf((str(index),)))
    assert len(cache) == 10
    assert cache.get("f0", 1) is None
    assert cache.get("f11", 1) is not None

    cache.put("f11", 2, ExtractedPdf(("new",)))
    assert cache.get("f11", 1) is None
    assert cache.get("f11", 2).page(1) == "new"
