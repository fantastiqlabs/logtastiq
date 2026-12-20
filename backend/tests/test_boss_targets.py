import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.services.boss_targets import summarize
from tests.report_samples import fresh_report
from tests.test_reports_api import make_settings

FIGHT = {"friendly_players": [11, 12], "start_time_ms": 10000, "end_time_ms": 70000}


def target(start, end, kind="Boss"):
    return {"name": "Boss", "type": kind, "bands": [{"startTime": start, "endTime": end}]}


def hit(at, value, pid=11):
    return {"type": "damage", "timestamp": at, "targetID": pid, "amount": value}


def test_targeting_uses_union_per_player_and_excludes_pets_and_adds():
    threat = [
        {"id": 11, "targets": [target(12000, 14000), target(11000, 13000), target(10000, 11000, "NPC")]},
        {"id": 12, "targets": [target(14000, 16000)]},
        {"id": 15, "targets": [target(10000, 20000)]},
    ]
    hits = [hit(10999, 1), hit(11000, 40), hit(12000, 80), hit(14000, 90), hit(14000, 15, 12)]
    rows = summarize(FIGHT, threat, hits)
    assert [(r["id"], r["activeMs"], r["damage"]) for r in rows] == [(11, 3000, 120), (12, 2000, 15)]
    assert rows[0]["windows"][0] == {"start": 1000, "end": 3000, "boss": "Boss"}


def test_targeting_missing_damage_and_invalid_windows():
    threat = [{"id": 11, "targets": [target(12000, 13000), target(11000, 11000)]}]
    assert summarize(FIGHT, threat, None)[0]["damage"] is None
    assert summarize(FIGHT, threat, [hit(12010, None)])[0]["damage"] is None
    assert summarize(FIGHT, threat, [])[0]["damage"] == 0
    assert summarize(FIGHT, [], []) == []
    with pytest.raises(ValueError):
        summarize(FIGHT, [{"id": 11, "targets": [target(9999, 12000)]}], [])


@pytest.mark.parametrize("partial", [True, False])
def test_targeting_pages_and_caches_complete_data_only(tmp_path, partial):
    calls = []

    def respond(request):
        if request.url.path == "/oauth/token":
            return httpx.Response(200, json={"access_token": "test", "expires_in": 3600})
        body = json.loads(request.content)
        raw = fresh_report()
        if "BossTargets" in body["query"]:
            v = body["variables"]
            calls.append(v["start"])
            if v["first"]:
                raw = {"focus": {"data": {"threat": [{"id": 11, "targets": [target(10000, 20000)]}]}},
                       "hits": {"data": [hit(11500, 42)], "nextPageTimestamp": 12000}}
            else:
                raw = {"hits": {"data": [hit(12000, 8)], "nextPageTimestamp": 12000 if partial else None}}
        return httpx.Response(200, json={"data": {"reportData": {"report": raw}}})

    app = create_app(make_settings(tmp_path / "targeting.db"), http_transport=httpx.MockTransport(respond))
    with TestClient(app) as client:
        for _ in range(2):
            result = client.get("/api/reports/AbC123/fights/1/boss-targets?site=fresh")
            assert result.status_code == 200
            assert result.json()[0]["damage"] == (None if partial else 50)
    assert calls == [10000, 12000] * (2 if partial else 1)
