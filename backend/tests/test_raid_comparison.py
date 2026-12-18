"""Tests for raid comparison service."""
from app.services.raid_comparison import (
    find_matched_raids,
    get_required_boss_set,
    is_complete_trash,
    normalize_fight,
)


def test_normalize_fight() -> None:
    """Test fight normalization."""
    raw = {
        "id": 1,
        "encounterID": 100,
        "name": "Test Boss",
        "startTime": 1000,
        "endTime": 60000,
        "kill": True,
        "fightPercentage": 100,
        "friendlyPlayers": [1, 2, 3],
    }
    normalized = normalize_fight(raw)
    assert normalized["fight_id"] == 1
    assert normalized["encounter_id"] == 100
    assert normalized["name"] == "Test Boss"
    assert normalized["duration_ms"] == 59000
    assert normalized["kill"] is True
    assert normalized["friendly_players"] == [1, 2, 3]


def test_get_required_boss_set() -> None:
    """Test extraction of required boss set."""
    fights = [
        {"id": 1, "encounter_id": 100, "kill": True},
        {"id": 2, "encounter_id": 101, "kill": True},
        {"id": 3, "encounter_id": 0, "kill": None},  # Trash
    ]
    boss_set = get_required_boss_set(fights)
    assert boss_set == {100, 101}


def test_is_complete_trash() -> None:
    """Test trash completeness check."""
    assert is_complete_trash({"duration_ms": 1000}) is True
    assert is_complete_trash({"duration_ms": 0}) is False
    assert is_complete_trash({}) is False


def test_find_matched_raids_single_boss() -> None:
    """Test finding matched raids with single boss."""
    report = {
        "fights": [
            {
                "id": 1,
                "encounterID": 100,
                "name": "Boss One",
                "startTime": 1000,
                "endTime": 60000,
                "kill": True,
                "fightPercentage": 100,
                "friendlyPlayers": [1, 2, 3],
            },
            {
                "id": 2,
                "encounterID": 0,
                "name": "Trash",
                "startTime": 70000,
                "endTime": 80000,
                "kill": None,
                "fightPercentage": None,
                "friendlyPlayers": [],
            },
        ],
    }
    result = find_matched_raids(report)
    assert result["required_bosses"] == [100]
    assert len(result["matched_sets"]) == 1
    assert result["matched_sets"][0]["sample_count"] == 1
    assert result["sample_sizes"]["boss"] == 1


def test_find_matched_raids_multiple_bosses() -> None:
    """Test finding matched raids with multiple bosses."""
    report = {
        "fights": [
            {
                "id": 1,
                "encounterID": 100,
                "name": "Boss One",
                "startTime": 1000,
                "endTime": 60000,
                "kill": True,
                "fightPercentage": 100,
                "friendlyPlayers": [1, 2, 3],
            },
            {
                "id": 2,
                "encounterID": 101,
                "name": "Boss Two",
                "startTime": 70000,
                "endTime": 120000,
                "kill": True,
                "fightPercentage": 100,
                "friendlyPlayers": [1, 2, 3],
            },
            {
                "id": 3,
                "encounterID": 0,
                "name": "Trash",
                "startTime": 130000,
                "endTime": 140000,
                "kill": None,
                "fightPercentage": None,
                "friendlyPlayers": [],
            },
        ],
    }
    result = find_matched_raids(report)
    assert set(result["required_bosses"]) == {100, 101}
    assert len(result["matched_sets"]) == 1
    assert result["matched_sets"][0]["sample_count"] == 2


def test_find_matched_raids_exclude_incomplete() -> None:
    """Test excluding incomplete logs."""
    report = {
        "fights": [
            {
                "id": 1,
                "encounterID": 100,
                "name": "Boss One",
                "startTime": 1000,
                "endTime": 60000,
                "kill": True,
                "fightPercentage": 100,
                "friendlyPlayers": [1, 2, 3],
            },
            {
                "id": 2,
                "encounterID": 0,
                "name": "Trash",
                "startTime": 70000,
                "endTime": 70000,  # Zero duration - incomplete
                "kill": None,
                "fightPercentage": None,
                "friendlyPlayers": [],
            },
        ],
    }
    result = find_matched_raids(report, exclude_incomplete=True)
    # Trash with zero duration should be excluded
    assert len(result["matched_sets"]) == 1
    assert result["matched_sets"][0]["sample_count"] == 1


def test_segment_breakdown() -> None:
    """Test segment breakdown calculation."""
    report = {
        "fights": [
            {
                "id": 1,
                "encounterID": 100,
                "name": "Boss",
                "startTime": 1000,
                "endTime": 61000,  # 60 seconds
                "kill": True,
                "fightPercentage": 100,
                "friendlyPlayers": [1, 2, 3],
            },
        ],
    }
    result = find_matched_raids(report)
    breakdown = result["segment_breakdown"]
    assert breakdown["boss"]["count"] == 1
    assert breakdown["boss"]["mean"] == 60.0  # 60 seconds
    assert breakdown["boss"]["min"] == 60.0
    assert breakdown["boss"]["max"] == 60.0
