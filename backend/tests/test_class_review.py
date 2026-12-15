import asyncio
from unittest.mock import AsyncMock, Mock

from app.services.class_review import STREAMS, upload_event
from app.services.report_service import ReportService


def test_partial_stream_then_cached_complete_review():
    fight = dict(fight_id=1, start_time_ms=100, end_time_ms=300, duration_ms=200, friendly_players=[1])
    page = {key: {"data": []} for key in STREAMS}
    page["masterData"] = {"actors": [dict(id=1, type="Player", name="A", subType="Warlock")],
                          "abilities": [dict(gameID=7, name="Curse")]}
    page["casts"] = {"data": [], "nextPageTimestamp": 150}
    record = dict(type="cast", sourceID=1, targetID=2, abilityGameID=7, timestamp=160)
    second = {"casts": {"data": [record, dict(record, sourceID=3)]}}
    client = Mock(query=AsyncMock(side_effect=[{"reportData": {"report": p}} for p in
                                               (page, {"casts": page["casts"]}, page, second)]))
    cache = {}
    service = ReportService(client, Mock(get=cache.get, set=cache.__setitem__), "forever")
    service.get_report = AsyncMock(return_value={"fights": [fight]})
    assert asyncio.run(service.class_review("abc", 1))["incomplete"] == ["casts"]
    assert not cache
    for _ in range(2):
        assert asyncio.run(service.class_review("abc", 1))["events"] == [[60, "cast", "1", "2", "Unknown", "Curse"]]
    assert client.query.call_count == 4


def test_uploaded_effects_are_pull_relative():
    fight = {"start": 500, "review_events": []}
    upload_event(fight, "SPELL_AURA_APPLIED,Player-1,A,0,0,Creature-2,B,0,0,3,Curse,32,DEBUFF".split(","), 600)
    assert fight["review_events"] == [[100, "apply", "Player-1", "Creature-2", "B", "Curse"]]
