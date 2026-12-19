import asyncio
from unittest.mock import AsyncMock, Mock

from app.services.report_service import ReportService


def test_mana_only_includes_explicit_rostered_druid_gains():
    fight = dict(fight_id=1, start_time_ms=100, end_time_ms=300, duration_ms=200, friendly_players=[1, 2])
    gain = dict(type="energize", resourceChangeType=0, resourceChange=55, abilityGameID=7, targetID=1, timestamp=160)
    invalid = [dict(gain, **change) for change in [
        dict(type="cast"), dict(resourceChangeType=1), dict(resourceChangeType=False), dict(resourceChange=-1),
        dict(abilityGameID=None), dict(targetID=2), dict(targetID=3), dict(timestamp=99), dict(timestamp=301),
    ]]
    actors = [dict(id=i, type="Player", subType=job) for i, job in enumerate(["Druid", "Mage", "Druid"], 1)]
    page = {"masterData": {"actors": actors, "abilities": [{"gameID": 7, "name": "Restore"}]},
            "mana": {"data": invalid, "nextPageTimestamp": 150}}
    second = {"mana": {"data": [gain], "nextPageTimestamp": 150}}
    client = Mock(query=AsyncMock(side_effect=[{"reportData": {"report": p}} for p in (page, second)]))
    cache = {}
    service = ReportService(client, Mock(get=cache.get, set=cache.__setitem__), "forever")
    service.get_report = AsyncMock(return_value={"fights": [fight]})
    assert asyncio.run(service.class_review("abc", 1, mana=True)) == {
        "gains": [dict(id="1", at=60, spell=7, name="Restore", amount=55)], "incomplete": ["mana"]}
    assert "dataType: Resources" in client.query.call_args.args[0]
    assert not cache
