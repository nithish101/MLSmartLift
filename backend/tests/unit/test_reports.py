from datetime import UTC, datetime, timedelta

from app.features import calculate_volume_score
from app.ml import predictor
from app.reports import FREQUENCY, WEEKS_SHOWN, LoggedSet, best_1rm_per_day, volume_summary

DAY = datetime(2026, 10, 5, 9, 0, tzinfo=UTC)  # a Monday


def test_best_1rm_keeps_the_strongest_set_of_each_day() -> None:
    sets = [
        LoggedSet(DAY, 135, 8, 2),
        LoggedSet(DAY + timedelta(hours=8), 155, 6, 1),  # second session, same day
        LoggedSet(DAY + timedelta(days=2), 140, 5, 0),
    ]
    best = best_1rm_per_day(sets)
    assert [b.date for b in best] == ["2026-10-05", "2026-10-07"]
    assert best[0].weight == 155
    assert best[0].estimated_1rm == predictor.estimate_1rm(155, 6, 1)


def test_best_1rm_sorts_by_day() -> None:
    sets = [LoggedSet(DAY + timedelta(days=3), 100, 5, 2), LoggedSet(DAY, 100, 5, 2)]
    assert [b.date for b in best_1rm_per_day(sets)] == ["2026-10-05", "2026-10-08"]


def test_volume_counts_only_the_last_five_sessions() -> None:
    # A hard session six sessions ago no longer counts.
    sessions = [(DAY, [-1, -1])] + [(DAY + timedelta(days=i), [4, 4]) for i in range(1, 6)]
    assert volume_summary(sessions, "bench_press").current_score == calculate_volume_score(
        [4] * 10, FREQUENCY, "bench_press"
    )


def test_volume_counts_only_the_last_twenty_sets() -> None:
    # 21 sets in the last five sessions: the oldest one, a failure set, drops out.
    sessions = [(DAY, [-1, 4, 4, 4, 4])] + [(DAY + timedelta(days=i), [4] * 4) for i in range(1, 5)]
    expected = calculate_volume_score([4] * 20, FREQUENCY, "bench_press")
    assert expected != calculate_volume_score([-1] + [4] * 20, FREQUENCY, "bench_press")
    assert volume_summary(sessions, "bench_press").current_score == expected


def test_volume_groups_sets_by_week_and_keeps_the_latest_weeks() -> None:
    sessions = [(DAY + timedelta(weeks=i), [2, 2]) for i in range(WEEKS_SHOWN + 2)]
    summary = volume_summary(sessions, "bench_press")
    assert len(summary.weekly_scores) == WEEKS_SHOWN
    assert summary.weekly_scores[-1][0] == (DAY + timedelta(weeks=WEEKS_SHOWN + 1)).strftime("%Y-W%U")
    assert summary.interpretation
