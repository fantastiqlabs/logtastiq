from app.services.planner import normalize_plan


def test_raid_timeline_buckets_filter_nonparticipants_and_preserve_spells():
    fight = {"friendly_players": [1, 2], "start_time_ms": 1000, "duration_ms": 5000}
    raw = {"masterData": {"actors": [{"id": 1, "name": "A"}, {"id": 2, "name": "B"}, {"id": 3, "name": "Boss"}],
                          "abilities": [{"gameID": 8, "name": "Fire"}]}}
    hit = dict(type="damage", timestamp=1050, targetID=2, amount=20)
    pages = {
        "hits": [hit, dict(hit, timestamp=3950), dict(hit, timestamp=4010), dict(hit, targetID=7)],
        "heals": [dict(hit, type="heal", sourceID=1)],
        "interrupts": [dict(type="interrupt", timestamp=1100, sourceID=1, targetID=3, extraAbilityGameID=8)],
        "stacks": [dict(type="applydebuffstack", timestamp=1200, sourceID=2, targetID=3, stack=4, abilityGameID=8)],
    }
    result = normalize_plan(fight, raw, pages, ["enemy"])
    assert result["incomplete"] == ["enemy"]
    assert [e[-1] for e in result["events"] if e[1] == "damage"] == [40, 20]
    assert [100, "interrupt", "1", "3", "Boss", "Fire", None] in result["events"]
    assert [200, "stack", "2", "3", "Boss", "Fire", 4] in result["events"]
    assert [0, "heal", "1", "2", "B", "Healing", 20] in result["events"]
