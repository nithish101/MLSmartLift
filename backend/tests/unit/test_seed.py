from app.seed import seed_sets


def test_seed_sets_add_fatigue_every_two_sets():
    assert seed_sets(8, 2) == [(1, 8, 2), (2, 8, 2), (3, 7, 3), (4, 7, 3)]


def test_seed_sets_stay_in_valid_ranges():
    assert seed_sets(1, 4) == [(1, 1, 4), (2, 1, 4), (3, 1, 4), (4, 1, 4)]
