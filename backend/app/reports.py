"""
History reports behind /progress and /volume-score.

They take plain values rather than ORM rows, so the endpoints and
scripts/make_demo_data.py (which builds the frontend's demo data without a
database) run the same code.
"""

from __future__ import annotations

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime

from app.features import calculate_volume_score, interpret_volume_score
from app.ml import predictor

# The current volume score looks at the last 20 sets of the last 5 sessions.
RECENT_SESSIONS = 5
RECENT_SETS = 20
# Sessions per week assumed by the volume score.
FREQUENCY = 3
WEEKS_SHOWN = 8


@dataclass(frozen=True)
class LoggedSet:
    performed_at: datetime
    weight: float
    reps: int
    rir: int


@dataclass(frozen=True)
class DailyBest:
    date: str
    estimated_1rm: float
    weight: float
    reps: int
    rir: int


@dataclass(frozen=True)
class VolumeSummary:
    current_score: int
    interpretation: str
    # (week label, score), oldest first, at most WEEKS_SHOWN.
    weekly_scores: list[tuple[str, int]]


def best_1rm_per_day(sets: Iterable[LoggedSet]) -> list[DailyBest]:
    """The set with the highest estimated 1RM on each day, oldest day first."""
    best: dict[str, DailyBest] = {}
    for s in sets:
        date = s.performed_at.date().isoformat()
        e1rm = predictor.estimate_1rm(s.weight, s.reps, s.rir)
        if date not in best or e1rm > best[date].estimated_1rm:
            best[date] = DailyBest(date=date, estimated_1rm=e1rm, weight=s.weight, reps=s.reps, rir=s.rir)
    return sorted(best.values(), key=lambda b: b.date)


def volume_summary(sessions: Sequence[tuple[datetime, Sequence[int]]], exercise: str) -> VolumeSummary:
    """Current volume score and recent weekly scores from (performed_at, set RIRs) per session, oldest first."""
    recent_rirs = [rir for _, rirs in sessions[-RECENT_SESSIONS:] for rir in rirs][-RECENT_SETS:]
    current = calculate_volume_score(recent_rirs, frequency=FREQUENCY, exercise=exercise)

    weeks: dict[str, list[int]] = {}
    for performed_at, rirs in sessions:
        weeks.setdefault(performed_at.strftime("%Y-W%U"), []).extend(rirs)
    weekly = [(week, calculate_volume_score(rirs, FREQUENCY, exercise)) for week, rirs in sorted(weeks.items())]
    return VolumeSummary(
        current_score=current,
        interpretation=interpret_volume_score(current),
        weekly_scores=weekly[-WEEKS_SHOWN:],
    )
