import asyncio
from unittest.mock import AsyncMock, Mock

import pytest

from app.services.mana_sponsor import analyze_mana_sponsors
from app.services.report_service import ReportService

FIGHT = {"fight_id": 6, "encounter_id": 3337, "kill": False, "start_time_ms": 100,
         "end_time_ms": 900, "friendly_players": [1, 2, 3, 4]}
EVENT = {"timestamp": 110, "abilityGameID": 29166, "type": "applybuff", "sourceID": 1, "targetID": 2}
RESULT = {"fight": 6, "at": 10, "source": "1", "target": "2"}


def test_only_distinct_external_applications_between_pull_players() -> None:
    ignored = [
        {"sourceID": 2}, {"sourceID": None}, {"targetID": None}, {"sourceID": 4}, {"targetID": 5},
        {"sourceID": True}, {"abilityGameID": 123}, {"type": "applydebuff"}, {"type": "cast"},
        {"type": "refreshbuff", "timestamp": 120}, {"fight": 7}, {"timestamp": 99}, {"timestamp": 900},
    ]
    events = [EVENT | update for update in ignored] + [EVENT, EVENT, EVENT | {"sourceID": 3},
                                                       EVENT | {"timestamp": 800}]
    fights = [FIGHT, FIGHT | {"fight_id": 8, "kill": None}, FIGHT | {"fight_id": 9, "encounter_id": 0}]
    assert analyze_mana_sponsors(events, fights, {1, 2, 3, 5}) == [
        RESULT, RESULT | {"source": "3"}, RESULT | {"at": 700},
    ]


def test_require_complete_verified_stream_and_cache_by_site() -> None:
    cache = Mock()
    cache.get.return_value = None
    client = AsyncMock()
    service = ReportService(client, cache, "forever")
    service.get_report = AsyncMock(return_value={"duration_ms": 1000, "fights": [FIGHT]})
    metadata = {"players": [{"id": 1}, {"id": 2}], "abilities": []}
    service.get_raid_deaths = AsyncMock(return_value=metadata)
    buffs = {"data": [EVENT], "nextPageTimestamp": 500}
    client.query.return_value = {"reportData": {"report": {"buffs": buffs}}}
    with pytest.raises(ValueError, match="Incomplete"):
        asyncio.run(service.mana_sponsor("abc"))
    buffs["nextPageTimestamp"] = None
    with pytest.raises(ValueError, match="Unverified"):
        asyncio.run(service.mana_sponsor("abc"))
    cache.set.assert_not_called()
    metadata["abilities"].append({"gameID": 29166, "name": "Innervate"})
    result = asyncio.run(service.mana_sponsor("abc"))
    assert result == {"applications": [RESULT]}
    cache.set.assert_called_once_with("forever:mana-sponsor:v1:abc", result)
    cache.get.return_value = result
    assert asyncio.run(service.mana_sponsor("abc")) == result
    assert client.query.await_count == 3
