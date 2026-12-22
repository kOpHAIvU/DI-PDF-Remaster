from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).parent))

from di_pdf_mcp.config import Settings

TOKEN = "dipdf_pat_test-secret-0123456789"
API = "https://api.example.test/api"
APP = "https://app.example.test"
S3 = "https://bucket.s3.example.test"


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def settings() -> Settings:
    return Settings(token=TOKEN, api_url=API, app_url=APP)
