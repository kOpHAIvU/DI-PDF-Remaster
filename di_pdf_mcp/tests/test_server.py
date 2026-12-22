"""Each tool through the SDK's in-process client, with the API mocked (design, section 7)."""

import httpx
import pytest
import respx
from mcp import Client

from conftest import API, APP, S3, TOKEN
from di_pdf_mcp.server import MAX_CHARS_PER_CALL, create_server
from pdfs import make_pdf

pytestmark = pytest.mark.anyio

FILE = "a" * 24
OTHER = "b" * 24


def envelope(data):
    return {"statusCode": 200, "message": "Success", "data": data}


def content(file_id=FILE, size=1000, name="Contract.pdf"):
    return envelope(
        {"fileId": file_id, "fileName": name, "fileSize": size, "access": "View", "url": f"{S3}/{file_id}.pdf?sig=1"}
    )


def serve_pdf(pdf: bytes, file_id=FILE, size=1000):
    respx.get(f"{API}/pdf-files/{file_id}/content").respond(json=content(file_id, size))
    return respx.get(f"{S3}/{file_id}.pdf").respond(200, content=pdf)


async def call(settings, tool, arguments=None):
    async with Client(create_server(settings)) as client:
        return await client.call_tool(tool, arguments or {})


def text_of(result):
    return " ".join(getattr(block, "text", "") for block in result.content)


async def test_six_read_only_tools(settings):
    async with Client(create_server(settings)) as client:
        tools = (await client.list_tools()).tools
    assert sorted(tool.name for tool in tools) == [
        "find_in_document",
        "get_account",
        "list_annotations",
        "list_documents",
        "read_pages",
        "search_documents",
    ]
    for tool in tools:
        assert tool.annotations.read_only_hint is True
        assert tool.annotations.destructive_hint is False


@respx.mock
async def test_search_links_pages_and_turns_snippets_into_plain_text(settings):
    route = respx.get(f"{API}/search").respond(
        json=envelope(
            {
                "items": [
                    {
                        "fileId": FILE,
                        "fileName": "Policy.pdf",
                        "owner": {"id": "u", "fullName": "Mai", "avatar": "x.png"},
                        "access": "Owner",
                        "fileSize": 10,
                        "thumbnailUrl": "https://s3/thumb?sig",
                        "matches": [{"kind": "text", "page": 3, "snippet": "the &lt;b&gt; <mark>refund</mark> policy"}],
                        "textStatus": "ok",
                    }
                ],
                "total": 1,
                "nextCursor": "c2",
                "degraded": False,
            }
        )
    )
    result = await call(settings, "search_documents", {"query": "refund", "search_in": ["text", "notes"]})
    assert not result.is_error
    data = result.structured_content
    hit = data["results"][0]
    assert hit["file"]["link"] == f"{APP}/file/{FILE}"
    assert hit["matches"][0] == {
        "kind": "text",
        "page": 3,
        "snippet": "the <b> refund policy",
        "author": None,
        "link": f"{APP}/file/{FILE}?page=3",
    }
    assert data["next_cursor"] == "c2" and data["names_only"] is False
    assert "thumb" not in str(data) and "x.png" not in str(data)
    assert dict(route.calls.last.request.url.params) == {"q": "refund", "in": "text,notes"}


@respx.mock
async def test_search_says_when_only_names_were_searched(settings):
    respx.get(f"{API}/search").respond(json=envelope({"items": [], "total": 0, "degraded": True}))
    data = (await call(settings, "search_documents", {"query": "refund"})).structured_content
    assert data["names_only"] is True
    assert "only file names were searched" in data["note"]
    assert "find_in_document" in data["note"]


async def test_search_validates_its_input(settings):
    result = await call(settings, "search_documents", {"query": ""})
    assert result.is_error
    result = await call(settings, "search_documents", {"query": "x" * 201})
    assert result.is_error


@respx.mock
async def test_lists_folders_and_files(settings):
    respx.get(f"{API}/folders/root/contents").respond(
        json=envelope(
            {
                "items": [{"fileId": FILE, "fileName": "A.pdf", "starred": True, "owner": {"fullName": "Me"}}],
                "totalRecords": 1,
                "totalPages": 1,
                "folder": None,
                "folders": [{"id": OTHER, "name": "Contracts", "fileCount": 4, "color": "blue"}],
            }
        )
    )
    shared = respx.get(f"{API}/pdf-files/shared").respond(
        json=envelope({"items": [], "totalRecords": 0, "totalPages": 0})
    )
    data = (await call(settings, "list_documents", {"location": "my_documents"})).structured_content
    assert data["folders"] == [{"folder_id": OTHER, "name": "Contracts", "file_count": 4}]
    assert data["files"][0]["starred"] is True

    await call(settings, "list_documents", {"location": "shared", "page": 2, "limit": 50})
    assert dict(shared.calls.last.request.url.params) == {"page": "2", "limit": "50"}

    result = await call(settings, "list_documents", {"location": "shared", "folder_id": OTHER})
    assert result.is_error and "my_documents" in text_of(result)
    assert (await call(settings, "list_documents", {"location": "recent", "limit": 51})).is_error


@respx.mock
async def test_reads_chosen_pages_with_links(settings):
    serve_pdf(make_pdf([["Page one"], ["Page two"], [], ["Page four"]]))
    data = (await call(settings, "read_pages", {"file_id": FILE, "pages": "2-"})).structured_content
    assert [page["page"] for page in data["pages"]] == [2, 3, 4]
    assert data["pages"][0]["text"] == "Page two"
    assert data["pages"][0]["link"] == f"{APP}/file/{FILE}?page=2"
    assert data["pages"][1]["no_text"] is True
    assert data["next_page"] is None and data["page_count"] == 4
    assert data["file"]["name"] == "Contract.pdf"


@respx.mock
async def test_reads_at_most_20_pages_per_call(settings):
    serve_pdf(make_pdf([[f"Page {n}"] for n in range(1, 26)]))
    data = (await call(settings, "read_pages", {"file_id": FILE})).structured_content
    assert len(data["pages"]) == 20
    assert data["next_page"] == 21
    assert data["remaining_pages"] == "21-25"
    assert "pages='21-25'" in data["note"]


@respx.mock
async def test_stops_at_a_page_boundary_and_cuts_a_single_long_page(settings):
    long_line = "word " * 3000  # 15,000 characters a line
    serve_pdf(make_pdf([[long_line], [long_line], [long_line] * 4]))
    async with Client(create_server(settings)) as client:
        first = (await client.call_tool("read_pages", {"file_id": FILE})).structured_content
        last = (await client.call_tool("read_pages", {"file_id": FILE, "pages": "3"})).structured_content
    assert [page["page"] for page in first["pages"]] == [1, 2]
    assert first["next_page"] == 3
    assert sum(len(page["text"]) for page in first["pages"]) <= MAX_CHARS_PER_CALL
    assert last["pages"][0]["truncated"] is True
    assert len(last["pages"][0]["text"]) == MAX_CHARS_PER_CALL


@respx.mock
async def test_says_a_scan_has_no_text(settings):
    serve_pdf(make_pdf([[], []]))
    data = (await call(settings, "read_pages", {"file_id": FILE})).structured_content
    assert all(page["no_text"] for page in data["pages"])
    assert "looks like a scan" in data["note"]


@respx.mock
async def test_bad_page_range_is_a_tool_error(settings):
    serve_pdf(make_pdf([["x"]]))
    result = await call(settings, "read_pages", {"file_id": FILE, "pages": "abc"})
    assert result.is_error and "Invalid page range" in text_of(result)


async def test_rejects_ids_that_are_not_file_ids(settings):
    assert (await call(settings, "read_pages", {"file_id": "../user/profile"})).is_error


@respx.mock
async def test_checks_access_on_every_call_even_when_cached(settings):
    content_route = respx.get(f"{API}/pdf-files/{FILE}/content")
    content_route.side_effect = [
        httpx.Response(200, json=content()),
        httpx.Response(200, json=content()),
        httpx.Response(403),
    ]
    download = respx.get(f"{S3}/{FILE}.pdf").respond(200, content=make_pdf([["Secret plan"]]))
    async with Client(create_server(settings)) as client:
        assert not (await client.call_tool("read_pages", {"file_id": FILE})).is_error
        assert not (await client.call_tool("find_in_document", {"file_id": FILE, "query": "plan"})).is_error
        revoked = await client.call_tool("read_pages", {"file_id": FILE})
    assert download.call_count == 1  # the second call used the cache
    assert content_route.call_count == 3
    assert revoked.is_error
    assert "no longer have access" in text_of(revoked)
    assert "Secret" not in text_of(revoked)


@respx.mock
async def test_finds_words_in_a_document(settings):
    serve_pdf(make_pdf([["Intro"], ["The REFUND policy", "refunds take 30 days"]]))
    data = (await call(settings, "find_in_document", {"file_id": FILE, "query": "refund"})).structured_content
    assert data["total"] == 2
    assert data["matches"][0]["page"] == 2
    assert data["matches"][0]["link"] == f"{APP}/file/{FILE}?page=2"


@respx.mock
async def test_encrypted_and_damaged_pdfs_are_tool_errors(settings):
    serve_pdf(b"%PDF-1.4 not really")
    result = await call(settings, "read_pages", {"file_id": FILE})
    assert result.is_error and "This PDF can't be read." in text_of(result)


@respx.mock
async def test_lists_annotations_with_text_by_page(settings):
    respx.get(f"{API}/annotations/{FILE}").respond(
        json=envelope(
            [
                {
                    "id": "1",
                    "page": 4,
                    "order": 2,
                    "data": {"subtype": "note", "contents": "Check this", "author": "Mai"},
                },
                {"id": "2", "page": 2, "order": 1, "data": {"subtype": "highlight"}},
                {"id": "3", "page": 2, "order": 5, "data": {"subtype": "freeText", "contents": "  Typo  "}},
                {"id": "4", "page": 9, "order": 0, "data": None},
            ]
        )
    )
    data = (await call(settings, "list_annotations", {"file_id": FILE})).structured_content
    assert [(a["page"], a["type"], a["text"]) for a in data["annotations"]] == [
        (2, "freeText", "Typo"),
        (4, "note", "Check this"),
    ]
    assert data["annotations"][1]["author"] == "Mai"
    assert data["annotations"][1]["link"] == f"{APP}/file/{FILE}?page=4"

    everything = (
        await call(settings, "list_annotations", {"file_id": FILE, "only_with_text": False, "pages": "2"})
    ).structured_content
    assert [a["type"] for a in everything["annotations"]] == ["highlight", "freeText"]

    nothing = (await call(settings, "list_annotations", {"file_id": FILE, "pages": "50"})).structured_content
    assert nothing["annotations"] == []


@respx.mock
async def test_account(settings):
    respx.get(f"{API}/user/profile").respond(
        json=envelope({"fullName": "Mai", "gmail": "mai@example.com", "avatar": "a.png"})
    )
    respx.get(f"{API}/user/storage").respond(json=envelope({"used": 100, "limit": 5_242_880}))
    respx.get(f"{API}/auth/tokens/current").respond(
        json=envelope({"id": "t", "name": "Laptop", "scope": "read", "expiresAt": "2027-03-22T00:00:00.000Z"})
    )
    result = await call(settings, "get_account")
    assert result.structured_content == {
        "name": "Mai",
        "storage_used_bytes": 100,
        "storage_limit_bytes": 5_242_880,
        "token_name": "Laptop",
        "token_scope": "read",
        "token_expires_at": "2027-03-22T00:00:00.000Z",
    }
    assert "mai@example.com" not in str(result)


@pytest.mark.parametrize(
    ("status", "message"),
    [
        (401, "invalid, expired or revoked. Create a new one in Settings → Access tokens."),
        (404, "doesn't exist or you no longer have access"),
        (503, "isn't responding"),
    ],
)
@respx.mock
async def test_api_errors_become_tool_errors_without_secrets(settings, status, message):
    respx.get(f"{API}/user/profile").respond(status)
    result = await call(settings, "get_account")
    assert result.is_error
    assert message in text_of(result)
    assert TOKEN not in text_of(result) and "Traceback" not in text_of(result)
