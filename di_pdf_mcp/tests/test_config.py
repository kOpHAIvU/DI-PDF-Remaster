import pytest

from di_pdf_mcp.config import DEFAULT_APP_URL, ConfigError, load_settings

TOKEN = "dipdf_pat_abc"


def test_reads_settings_and_strips_trailing_slashes():
    settings = load_settings(
        {"DIPDF_TOKEN": TOKEN, "DIPDF_API_URL": "https://api.example.com/api/", "DIPDF_APP_URL": "https://app.example/"}
    )
    assert settings.api_url == "https://api.example.com/api"
    assert settings.app_url == "https://app.example"


def test_app_url_defaults_to_the_live_site():
    assert (
        load_settings({"DIPDF_TOKEN": TOKEN, "DIPDF_API_URL": "http://localhost:8081/api"}).app_url == DEFAULT_APP_URL
    )


@pytest.mark.parametrize(
    ("env", "message"),
    [
        ({}, "Set DIPDF_TOKEN"),
        ({"DIPDF_TOKEN": "eyJhbGciOi.jwt"}, "starts with dipdf_pat_"),
        ({"DIPDF_TOKEN": TOKEN}, "Set DIPDF_API_URL"),
        ({"DIPDF_TOKEN": TOKEN, "DIPDF_API_URL": "http://api.example.com/api"}, "https://"),
        ({"DIPDF_TOKEN": TOKEN, "DIPDF_API_URL": "ftp://api.example.com"}, "http(s)"),
        ({"DIPDF_TOKEN": TOKEN, "DIPDF_API_URL": "https://u:p@api.example.com"}, "user name"),
    ],
)
def test_refuses_missing_or_unsafe_settings(env, message):
    with pytest.raises(ConfigError, match=message.replace("(", r"\(").replace(")", r"\)")):
        load_settings(env)


@pytest.mark.parametrize("host", ["localhost:8081", "127.0.0.1:8081", "[::1]:8081"])
def test_allows_http_for_localhost(host):
    assert load_settings({"DIPDF_TOKEN": TOKEN, "DIPDF_API_URL": f"http://{host}/api"})


def test_never_prints_the_token():
    settings = load_settings({"DIPDF_TOKEN": "dipdf_pat_supersecret", "DIPDF_API_URL": "https://a.example/api"})
    assert "supersecret" not in repr(settings)
    assert "supersecret" not in str(settings)
