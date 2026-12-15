import asyncio
from unittest.mock import AsyncMock, Mock

import pytest

from app.services.combat_log import analyze_combat_log
from app.services.report_service import ReportService


def page(cursor: int | None) -> dict:
    return {"reportData": {"report": {
        "masterData": {"actors": [{"type": "Player", "id": 7}, {"type": "Pet", "id": 8}]},
        "deaths": {"data": [{"targetID": 7, "killingAbilityGameID": 12}], "nextPageTimestamp": cursor},
    }}}


def test_raid_deaths_pages_and_caches_complete_results() -> None:
    cache = Mock()
    cache.get.return_value = None
    client = AsyncMock()
    client.query.side_effect = [page(500), page(None)]
    service = ReportService(client, cache, "forever")
    service.get_report = AsyncMock(return_value={"duration_ms": 1000})
    result = asyncio.run(service.get_raid_deaths("abc"))
    assert len(result["events"]) == 2
    assert result["players"] == [{"id": 7, "type": "Player"}]
    assert client.query.call_args.args[1]["start"] == 500
    cache.set.assert_called_once_with("forever:raid-deaths:v1:abc", result)


def test_stalled_stream_never_caches_partial_count() -> None:
    cache = Mock()
    cache.get.return_value = None
    client = AsyncMock()
    client.query.return_value = page(500)
    service = ReportService(client, cache)
    service.get_report = AsyncMock(return_value={"duration_ms": 1000})
    with pytest.raises(ValueError, match="Incomplete"):
        asyncio.run(service.get_raid_deaths("abc"))
    cache.set.assert_not_called()


def test_upload_includes_deaths_between_pulls_without_reusing_hits() -> None:
    actors = 'Creature-1,"Boss",0,0,Player-7,"Mage",0,0'
    lines = [
        f'SPELL_DAMAGE,{actors},12,"Fire",4,1200',
        f'UNIT_DIED,{actors}',
        'ENCOUNTER_START,1,"Boss",4,25',
        f'UNIT_DIED,{actors}',
    ]
    log = analyze_combat_log("\n".join(
        f"9/24/2026 20:00:0{i}.0000  {line}" for i, line in enumerate(lines)
    ).encode())
    first, second = log["raid_deaths"]
    assert first["pull"] is None and first["last_hit"]["ability"] == "Fire"
    assert second["pull"] == 1 and second["last_hit"] is None
    assert first["player_id"] == second["player_id"] == "Player-7"


def test_replay_is_limited_to_recorded_player_and_life() -> None:
    cache = Mock()
    cache.get.return_value = None
    client = AsyncMock()
    service = ReportService(client, cache)
    service.get_report = AsyncMock(return_value={"fights": []})
    service.get_raid_deaths = AsyncMock(return_value={
        "players": [{"id": 7}], "events": [{"timestamp": t, "targetID": 7} for t in [9000, 15000]],
    })
    client.query.return_value = {"reportData": {"report": {
        "window": {"data": [
            {"type": "damage", "targetID": 7, "timestamp": 8999},
            {"type": "heal", "targetID": 8, "timestamp": 11000},
            {"type": "heal", "targetID": 7, "timestamp": 12000, "amount": 123},
        ]},
    }}}
    rows = asyncio.run(service.death_replay("abc", 7, 15000))
    assert [(r["kind"], r["offset"], r["amount"]) for r in rows] == [("heal", -3000, 123)]
    assert client.query.call_args.args[1]["start"] == 9001


def test_uploaded_replay_excludes_old_hits_and_tracks_heals() -> None:
    actors = 'Creature-1,"Boss",0,0,Player-7,"Mage",0,0'
    events = [(0, 'ENCOUNTER_START,1,"Boss",4,25'), (1, f'SPELL_DAMAGE,{actors},12,"Fire",4,900'),
              (8, f'SPELL_HEAL,{actors},13,"Heal",2,200'), (12, f'SPELL_DAMAGE,{actors},12,"Fire",4,500'),
              (13, f'UNIT_DIED,{actors}')]
    report = analyze_combat_log("\n".join(
        f"9/24/2026 20:00:{i:02d}.0000  {line}" for i, line in events).encode())
    assert [hit["amount"] for hit in report["raid_deaths"][0]["replay"]] == [200, 500]
