"""Settings from the environment (design, section 6)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass
from urllib.parse import urlsplit

TOKEN_PREFIX = "dipdf_pat_"  # noqa: S105 (a prefix, not a secret)
DEFAULT_APP_URL = "https://d2zstczxep4jh2.cloudfront.net"
LOCAL_HOSTS = frozenset({"localhost", "127.0.0.1", "::1"})


class ConfigError(Exception):
    """A setting is missing or unsafe. The message is shown to the person setting up the client."""


@dataclass(frozen=True)
class Settings:
    token: str
    api_url: str
    app_url: str

    def __repr__(self) -> str:  # Never print the token, even by accident.
        return f"Settings(token='{TOKEN_PREFIX}...', api_url={self.api_url!r}, app_url={self.app_url!r})"

    __str__ = __repr__


def _clean_url(name: str, value: str) -> str:
    url = value.strip().rstrip("/")
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise ConfigError(f"{name} must be an http(s) address, for example https://api.example.com/api.")
    if parts.scheme == "http" and parts.hostname not in LOCAL_HOSTS:
        raise ConfigError(f"{name} must use https:// (http:// is only allowed for localhost).")
    if parts.username or parts.password:
        raise ConfigError(f"{name} must not contain a user name or password.")
    return url


def load_settings(env: Mapping[str, str] | None = None) -> Settings:
    env = os.environ if env is None else env
    token = (env.get("DIPDF_TOKEN") or "").strip()
    if not token:
        raise ConfigError("Set DIPDF_TOKEN to an access token from DI-PDF: account menu > Settings > Access tokens.")
    if not token.startswith(TOKEN_PREFIX):
        raise ConfigError(f"DIPDF_TOKEN must be a DI-PDF access token (it starts with {TOKEN_PREFIX}).")

    api_url = (env.get("DIPDF_API_URL") or "").strip()
    if not api_url:
        raise ConfigError("Set DIPDF_API_URL to the DI-PDF API address, for example https://api.example.com/api.")

    return Settings(
        token=token,
        api_url=_clean_url("DIPDF_API_URL", api_url),
        app_url=_clean_url("DIPDF_APP_URL", env.get("DIPDF_APP_URL") or DEFAULT_APP_URL),
    )
