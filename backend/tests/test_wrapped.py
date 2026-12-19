from app.services.wrapped import summarize_wrapped


def test_records_are_scoped_and_preserve_all_ties() -> None:
    base = dict(encounter_id=9, name="Onyxia", difficulty=3, start_time_ms=100, end_time_ms=400, kill=True)
    result = summarize_wrapped([
        dict(base, fight_id=1, end_time_ms=500),
        dict(base, fight_id=2),
        dict(base, fight_id=3),
        dict(base, fight_id=4, difficulty=4, end_time_ms=200),
        dict(base, fight_id=5, kill=False, encounter_id=10),
        dict(base, fight_id=6, end_time_ms=100),
        dict(base, fight_id=7, kill=None),
        dict(base, fight_id=8, encounter_id=0),
    ])
    assert result["excluded"] == 2
    assert result["pulls"] == 5
    assert result["marathon_ids"] == [1]
    assert [b["fastest_ids"] for b in result["bosses"]] == [[2, 3], [4], []]
    assert [b["fastest_ms"] for b in result["bosses"]] == [300, 100, None]


def test_no_boss_pulls_has_no_award() -> None:
    result = summarize_wrapped([])
    assert result["bosses"] == []
    assert result["marathon_ids"] == []
    assert result["marathon_ms"] is None
