"""The frontend's demo data must match the backend it was generated from.

frontend/src/demo/demoData.json carries the API's input limits and recovery
estimates, and the frontend tests check their own copies against it. These
tests check it from the backend side, so changing a schema bound or the
recovery formula fails here until scripts/make_demo_data.py is run again.
"""

import json
from pathlib import Path
from typing import Any

import pytest

from app.ml import predictor
from scripts.make_demo_data import api_limits

DEMO_DATA = Path(__file__).resolve().parents[3] / "frontend" / "src" / "demo" / "demoData.json"
REGENERATE = "frontend demo data is stale: run `uv run python -m scripts.make_demo_data` in backend/"


@pytest.fixture(scope="module")
def demo_data() -> dict[str, Any]:
    return json.loads(DEMO_DATA.read_text())


def test_api_limits_match_the_request_schemas(demo_data: dict[str, Any]) -> None:
    assert demo_data["apiLimits"] == api_limits(), REGENERATE


def test_recovery_cases_match_the_predictor(demo_data: dict[str, Any]) -> None:
    cases = demo_data["recoveryCases"]
    assert cases
    for case in cases:
        actual = predictor.estimate_recovery_time(case["rirs"], case["exercise"])
        assert case["expected"] == actual, REGENERATE
