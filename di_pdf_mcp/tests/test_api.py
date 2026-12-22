import logging

import httpx
import pytest
import respx

from conftest import API, S3, TOKEN
from di_pdf_mcp.api import MAX_PDF_BYTES, MSG_NO_ACCESS, MSG_UNAUTHORIZED, MSG_UNAVAILABLE, DipdfApi, DipdfError

pytestmark = pytest.mark.anyio


def envelope(data):
    return {"statusCode": 200, "message": "Success", "data": data}


@respx.mock
async def test_unwraps_the_envelope_and_sends_the_token_to_the_api(settings):
    route = respx.get(f"{API}/user/storage").respond(json=envelope({"used": 5, "limit": 10}))
    api = DipdfApi(settings)
    assert await api.get("user/storage") == {"used": 5, "limit": 10}
    assert route.calls.last.request.headers["Authorization"] == f"Bearer {TOKEN}"


@respx.mock
async def test_drops_empty_params(settings):
    route = respx.get(f"{API}/search").respond(json=envelope({"items": []}))
    await DipdfApi(settings).get("search", {"q": "x", "owner": None})
    assert dict(route.calls.last.request.url.params) == {"q": "x"}


@pytest.mark.parametrize(
    ("status", "message"),
    [(401, MSG_UNAUTHORIZED), (403, MSG_NO_ACCESS), (404, MSG_NO_ACCESS), (302, MSG_UNAVAILABLE)],
)
@respx.mock
async def test_maps_errors_to_messages(settings, status, message):
    respx.get(f"{API}/pdf-files/f/content").respond(status, headers={"Location": "https://evil.example/"})
    with pytest.raises(DipdfError) as error:
        await DipdfApi(settings).get("pdf-files/f/content")
    assert str(error.value) == message


@respx.mock
async def test_never_follows_redirects_with_the_token(settings):
    respx.get(f"{API}/user/profile").respond(302, headers={"Location": "https://evil.example/steal"})
    evil = respx.get("https://evil.example/steal").respond(200)
    with pytest.raises(DipdfError):
        await DipdfApi(settings).get("user/profile")
    assert not evil.called


@respx.mock
async def test_rate_limit_says_when_to_retry(settings):
    respx.get(f"{API}/search").respond(429, headers={"Retry-After": "17"})
    with pytest.raises(DipdfError, match="Try again in 17 seconds"):
        await DipdfApi(settings).get("search", {"q": "x"})


@respx.mock
async def test_retries_once_after_a_5xx(settings):
    route = respx.get(f"{API}/user/profile")
    route.side_effect = [httpx.Response(503), httpx.Response(200, json=envelope({"fullName": "A"}))]
    assert await DipdfApi(settings).get("user/profile") == {"fullName": "A"}
    assert route.call_count == 2


@respx.mock
async def test_gives_up_after_two_failures(settings):
    route = respx.get(f"{API}/user/profile")
    route.side_effect = [httpx.ConnectTimeout("slow"), httpx.ConnectTimeout("slow")]
    with pytest.raises(DipdfError, match="isn't responding"):
        await DipdfApi(settings).get("user/profile")
    assert route.call_count == 2


@respx.mock
async def test_downloads_without_the_token(settings):
    route = respx.get(f"{S3}/file.pdf").respond(200, content=b"%PDF-data")
    assert await DipdfApi(settings).download(f"{S3}/file.pdf?X-Amz-Signature=sig") == b"%PDF-data"
    assert "Authorization" not in route.calls.last.request.headers


@respx.mock
async def test_refuses_pdfs_over_5_mb(settings):
    respx.get(f"{S3}/big.pdf").respond(200, content=b"x" * (MAX_PDF_BYTES + 1))
    with pytest.raises(DipdfError, match="larger than 5 MB"):
        await DipdfApi(settings).download(f"{S3}/big.pdf")


@respx.mock
async def test_the_token_and_presigned_url_never_reach_logs_or_errors(settings, caplog):
    caplog.set_level(logging.DEBUG)
    respx.get(f"{API}/user/profile").respond(500)
    respx.get(f"{S3}/f.pdf").respond(403)
    api = DipdfApi(settings)
    errors = []
    for call in (api.get("user/profile"), api.download(f"{S3}/f.pdf?X-Amz-Signature=topsecret")):
        with pytest.raises(DipdfError) as error:
            await call
        errors.append(str(error.value))
    for text in [caplog.text, *errors]:
        assert TOKEN not in text
        assert "topsecret" not in text
