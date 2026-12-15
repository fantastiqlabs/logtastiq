import asyncio
from unittest.mock import AsyncMock, Mock

import pytest

from app.services.report_service import ReportService


def response(cursor: int | None) -> dict:
    return {"reportData": {"report": {
        "masterData": {
            "actors": [{"type": "Player", "id": i, "name": "Mage"} for i in [1, 2]],
            "abilities": [{"gameID": 9, "name": "Doomfire", "type": "4"}],
        },
        "incoming": {"data": [
            {"targetID": i, "abilityGameID": 9, "amount": 150, "type": "damage"} for i in [1, 2, 3]
        ], "nextPageTimestamp": cursor},
    }}}


@pytest.mark.parametrize("cursor", [None, 500])
def test_incoming_pagination_and_roster(cursor: int | None) -> None:
    cache = Mock()
    cache.get.return_value = None
    client = AsyncMock()
    client.query.side_effect = [response(500), response(cursor)]
    service = ReportService(client, cache, "forever")
    service.get_report = AsyncMock(return_value={"fights": [
        {"fight_id": 5, "start_time_ms": 40, "end_time_ms": 1000, "friendly_players": [1]},
    ]})
    if cursor:
        with pytest.raises(ValueError, match="Incomplete"):
            asyncio.run(service.incoming_damage("abc", 5))
        cache.set.assert_not_called()
    else:
        rows = asyncio.run(service.incoming_damage("abc", 5))
        assert "endTime: $end" in client.query.call_args.args[0]
        assert client.query.call_args.args[1]["end"] == 1000
        assert rows == [{"player": "Mage", "playerId": 1, "ability": "Doomfire",
                         "amount": 300, "hits": 2, "school": "4"}]
        cache.set.assert_called_once_with("forever:incoming:v2:abc:5:1000", rows)
