from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.reports import get_fight_analysis, router
from app.services.guild_progress import metrics


def sample() -> dict:
    players = [{"id": i, "guid": 100 + i, "server": "PvP", "region": "US",
                "specs": [{"spec": "Shadow"}], "potionUse": i - 1} for i in (1, 2, 3)]
    return {
        "fight": {"friendly_players": [1, 2], "start_time_ms": 300, "end_time_ms": 2300},
        "player_details": {"data": {"playerDetails": {"dps": players}}},
        "tables": {
            "damage": {"data": {"entries": [{"id": i, "total": 10000} for i in (1, 2, 3)]}},
            "healing": {"data": {"entries": [{"id": 2, "total": 0}]}},
        },
    }


def test_guild_progress_route() -> None:
    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[get_fight_analysis] = sample
    response = TestClient(app).get("/reports/abc/fights/1/guild-progress")
    assert response.status_code == 200
    rows = response.json()
    assert set(rows) == {"1", "2"}
    assert rows["1"]["dps"] == rows["2"]["dps"] == 5000
    assert rows["1"]["hps"] is None and rows["2"]["hps"] == 0
    assert rows["1"]["potion"] is False and rows["2"]["potion"] is True
    assert rows["1"]["identity"] == "US:PvP:101"


def test_ambiguous_or_missing_guild_evidence() -> None:
    data = sample()
    details = data["player_details"]["data"]["playerDetails"]
    details["healers"] = [details["dps"][0]]
    details["dps"][1].pop("potionUse")
    data["tables"]["damage"]["data"]["entries"].append({"id": 2, "total": 1})
    rows = metrics(data)
    assert set(rows) == {"2"}
    assert rows["2"]["potion"] is None and rows["2"]["dps"] is None
    details["dps"][1]["specs"] = []
    assert metrics(data) == {}
    assert metrics({"fight": data["fight"]}) == {}
