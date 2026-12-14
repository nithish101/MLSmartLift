"""
Build frontend/src/demo/demoData.json: the API responses for the backend's seed data.

The frontend tests and the screenshot/demo recorder serve these responses in
place of the API, so they need no Postgres, Redis or MLflow. Rather than
hand-writing numbers, this script runs the backend's own code: the seed
workouts from app.seed, a model trained by app.ml.train on the synthetic
dataset, and the same report, recommendation and alert code the endpoints use.

It also records the API's input limits and recovery estimates for a few
sample workouts. The frontend tests check its copies against them, and
tests/unit/test_demo_data.py checks them against the backend, so a change
on either side fails until this script is run again.

    cd backend && uv run python -m scripts.make_demo_data
"""

from __future__ import annotations

import json
from collections.abc import Sequence
from dataclasses import asdict
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

from app.features import ModelInput, SessionSummary, compute_context, to_frame
from app.ml import predictor
from app.ml.generate_data import generate_dataset
from app.ml.train import train
from app.reports import LoggedSet, best_1rm_per_day, volume_summary
from app.schemas import SetLog, WorkoutCreate
from app.seed import DEMO_BODYWEIGHT, DEMO_WORKOUTS, seed_sets

# Fixed so the generated file (and the screenshots made from it) are reproducible.
NOW = datetime(2026, 10, 9, 18, 0, tzinfo=UTC)
OUT = Path(__file__).resolve().parents[2] / "frontend" / "src" / "demo" / "demoData.json"

# (exercise, RIR of each set) for the recovery cross-check: the usual case,
# the 72-hour cap, failure sets, and a single easy set. The 24-hour floor
# can't be reached: the shortest base time is 36 hours.
RECOVERY_CASES: list[tuple[str, list[int]]] = [
    ("squat", [2, 2]),
    ("bench_press", [3, 3, 4, 4]),
    ("deadlift", [-1, -1, 0, 0, 0, 1, 1, 1]),
    ("bench_press", [4]),
    ("squat", [-1] * 20),
]


class Model:
    """Adapts the scikit-learn pipeline to the RepModel protocol."""

    def __init__(self, pipeline: Any) -> None:
        self.pipeline = pipeline

    def predict(self, inputs: Sequence[ModelInput]) -> list[float]:
        return [float(v) for v in self.pipeline.predict(to_frame(inputs))]


def build_exercise(model: Model, exercise: str) -> dict[str, Any]:
    sessions: list[dict[str, Any]] = []
    for weight, reps, rir, days_ago in DEMO_WORKOUTS[exercise]:
        performed_at = NOW - timedelta(days=days_ago)
        sets = [{"set_number": n, "reps": r, "rir": i, "weight": weight} for n, r, i in seed_sets(reps, rir)]
        sessions.append({"performed_at": performed_at, "weight": weight, "reps": reps, "rir": rir, "sets": sets})

    # /progress
    logged = (
        LoggedSet(performed_at=s["performed_at"], weight=st["weight"], reps=st["reps"], rir=st["rir"])
        for s in sessions
        for st in s["sets"]
    )
    progress = [{**asdict(b), "exercise": exercise} for b in best_1rm_per_day(logged)]

    # /volume-score
    summary = volume_summary([(s["performed_at"], [st["rir"] for st in s["sets"]]) for s in sessions], exercise)
    volume = {
        "current_score": summary.current_score,
        "interpretation": summary.interpretation,
        "weekly_scores": [{"week": week, "score": score} for week, score in summary.weekly_scores],
    }

    # /predicted-vs-actual: app.seed predicts each session's top set without history features.
    pva: list[dict[str, Any]] = []
    for s in sessions:
        features = ModelInput(exercise=exercise, weight=s["weight"], rir=s["rir"], bodyweight=DEMO_BODYWEIGHT)
        pva.append(
            {
                "date": s["performed_at"].date().isoformat(),
                "predicted_reps": predictor.round_reps(model.predict([features])[0]),
                "actual_reps": s["reps"],
                "weight": s["weight"],
            }
        )

    # /recommendation and /alerts from the history features.
    history = [
        SessionSummary(
            performed_at=s["performed_at"],
            top_weight=s["weight"],
            top_reps=s["reps"],
            top_rir=s["rir"],
            set_rirs=tuple(st["rir"] for st in s["sets"]),
        )
        for s in sessions
    ]
    context = compute_context(history, exercise)
    assert context is not None, "every seeded exercise has sessions"
    recommendation = predictor.recommend_next_session(model, exercise, DEMO_BODYWEIGHT, context)
    alerts = predictor.generate_alerts(
        [h.top_weight for h in history], [h.top_rir for h in history], context.volume_score
    )

    return {
        "progress": progress,
        "volume": volume,
        "predictedVsActual": pva,
        "recommendation": recommendation,
        "alerts": alerts,
    }


def api_limits() -> dict[str, Any]:
    """The workout input bounds from the request schemas, for the frontend's copy in lib/limits.js."""
    workout = WorkoutCreate.model_json_schema()["properties"]
    one_set = SetLog.model_json_schema()["properties"]
    return {
        # The weight minimum is exclusive: it must be above 0.
        "weight": {"min": one_set["weight"]["exclusiveMinimum"], "max": one_set["weight"]["maximum"]},
        "reps": {"min": one_set["reps"]["minimum"], "max": one_set["reps"]["maximum"]},
        "rir": {"min": one_set["rir"]["minimum"], "max": one_set["rir"]["maximum"]},
        "bodyweight": {"min": workout["bodyweight"]["minimum"], "max": workout["bodyweight"]["maximum"]},
        "maxSets": workout["sets"]["maxItems"],
    }


def main() -> None:
    result = train(generate_dataset())
    model = Model(result.pipeline)
    metrics = {k: round(v, 3) for k, v in result.metrics.items()}
    data = {
        "generatedFrom": "backend app.seed demo workouts and a model trained by app.ml.train",
        "metrics": metrics,
        "exercises": {exercise: build_exercise(model, exercise) for exercise in DEMO_WORKOUTS},
        "apiLimits": api_limits(),
        "recoveryCases": [
            {"exercise": exercise, "rirs": rirs, "expected": predictor.estimate_recovery_time(rirs, exercise)}
            for exercise, rirs in RECOVERY_CASES
        ],
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, indent=2) + "\n")
    print(f"wrote {OUT} (model MAE {metrics['mae']} reps)")


if __name__ == "__main__":
    main()
