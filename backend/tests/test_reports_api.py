import json

import httpx
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app
from tests.report_samples import fresh_report


def make_settings(database_path) -> Settings:
    return Settings(
        wcl_client_id="test-client",
        wcl_client_secret="test-secret",
        database_url=f"sqlite:///{database_path}",
        cache_ttl_seconds=300,
    )


def api_transport(report_payload: dict | None, graphql_errors: bool = False, counts: dict | None = None):
    def respond(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/oauth/token":
            return httpx.Response(200, json={"access_token": "test-access-token", "expires_in": 3600})
        if counts is not None:
            counts["graphql"] = counts.get("graphql", 0) + 1
        if graphql_errors:
            return httpx.Response(200, json={"errors": [{"message": "invalid query"}]})
        parsed = json.loads(request.content)
        assert "reportData" in parsed["query"]
        report = report_payload
        return httpx.Response(200, json={"data": {"reportData": {"report": report}}})
    return httpx.MockTransport(respond)


def test_parse_route_and_report_cache(tmp_path) -> None:
    counts: dict[str, int] = {}
    app = create_app(
        make_settings(tmp_path / "parse-cache.sqlite3"),
        http_transport=api_transport(fresh_report(), counts=counts),
    )
    with TestClient(app) as client:
        parsed = client.post("/api/reports/parse", json={"report_url": "https://fresh.warcraftlogs.com/reports/AbC123"})
        assert parsed.status_code == 200
        assert parsed.json() == {"report_code": "AbC123"}

        overview = client.get("/api/reports/AbC123")
        assert overview.status_code == 200
        assert overview.json()["fight_count"] == 3
        assert overview.json()["bosses"][0]["kills"] == 1

        # The fights endpoint shares the normalized fight cache populated by overview.
        fights = client.get("/api/reports/AbC123/fights")
        assert fights.status_code == 200
        assert len(fights.json()) == 3
        assert client.get("/api/reports/AbC123").status_code == 200
        assert counts["graphql"] == 1


def test_invalid_report_url_returns_422(tmp_path) -> None:
    app = create_app(make_settings(tmp_path / "bad-url.sqlite3"), http_transport=api_transport(fresh_report()))
    with TestClient(app) as client:
        response = client.post("/api/reports/parse", json={"report_url": "https://example.com/reports/AbC123"})
    assert response.status_code == 422


def test_live_refresh_updates_shared_cache_and_changed_analysis(tmp_path) -> None:
    payload = fresh_report()
    counts: dict[str, int] = {}
    app = create_app(make_settings(tmp_path / "live.sqlite3"), http_transport=api_transport(payload, counts=counts))
    with TestClient(app) as client:
        original = client.get("/api/reports/AbC123").json()
        cache = app.state.report_service.cache
        cache.set("analysis:v9:AbC123:1", {"old": True})
        cache.set("analysis:v9:AbC123:2", {"unchanged": True})
        payload["fights"][0]["endTime"] += 1000
        payload["fights"].append({**payload["fights"][1], "id": 4})
        assert client.get("/api/reports/AbC123").json() == original
        refreshed = client.get("/api/reports/AbC123?refresh=true")
        assert refreshed.status_code == 200
        assert refreshed.json()["fight_count"] == 4
        assert cache.get("analysis:v9:AbC123:1") is None
        assert cache.get("analysis:v9:AbC123:2") == {"unchanged": True}
        assert client.get("/api/reports/AbC123").json() == refreshed.json()
        assert len(client.get("/api/reports/AbC123/fights").json()) == 4
        assert counts["graphql"] == 2


def test_failed_live_refresh_preserves_cached_report(tmp_path) -> None:
    payload = fresh_report()
    app = create_app(make_settings(tmp_path / "live-error.sqlite3"), http_transport=api_transport(payload))
    with TestClient(app) as client:
        original = client.get("/api/reports/AbC123").json()
        app.state.report_service.client.query = failing_query
        assert client.get("/api/reports/AbC123?refresh=true").status_code == 502
        assert client.get("/api/reports/AbC123").json() == original


async def failing_query(*args: object, **kwargs: object) -> dict:
    raise httpx.ConnectError("upstream unavailable")


def test_graphql_errors_map_to_bad_gateway(tmp_path) -> None:
    app = create_app(
        make_settings(tmp_path / "api-error.sqlite3"),
        http_transport=api_transport(None, graphql_errors=True),
    )
    with TestClient(app) as client:
        response = client.get("/api/reports/AbC123")
    assert response.status_code == 502
    assert response.json()["detail"] == "Warcraft Logs could not provide a valid report response."


def test_missing_report_maps_to_not_found(tmp_path) -> None:
    app = create_app(
        make_settings(tmp_path / "not-found.sqlite3"),
        http_transport=api_transport(None),
    )
    with TestClient(app) as client:
        response = client.get("/api/reports/AbC123")
    assert response.status_code == 404


def test_forever_api_transport_and_cache_are_site_specific(tmp_path) -> None:
    hosts = []
    token_hosts = []

    def respond(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/oauth/token":
            token_hosts.append(request.url.host)
            return httpx.Response(200, json={"access_token": "test-token", "expires_in": 3600})
        assert request.url.path == "/api/v2/client"
        hosts.append(request.url.host)
        report = fresh_report()
        report["title"] = request.url.host
        return httpx.Response(200, json={"data": {"reportData": {"report": report}}})

    settings = make_settings(tmp_path / "sites.sqlite3").model_copy(update={
        "wcl_forever_client_id": "forever-client", "wcl_forever_client_secret": "forever-secret",
    })
    app = create_app(settings, http_transport=httpx.MockTransport(respond))
    with TestClient(app) as client:
        parsed = client.post("/api/reports/parse", json={
            "report_url": "https://forever.warcraftlogs.com/reports/AbC123#fight=last",
        })
        assert parsed.json() == {"report_code": "AbC123", "site": "forever"}
        assert client.get("/api/reports/AbC123?site=fresh").json()["title"] == "fresh.warcraftlogs.com"
        assert client.get("/api/reports/AbC123").json()["title"] == "www.warcraftlogs.com"
        assert client.get("/api/reports/AbC123?site=forever").json()["title"] == "www.warcraftlogs.com"
        assert len(client.get("/api/reports/AbC123/fights?site=forever").json()) == 3
        assert client.get("/api/reports/AbC123?site=unknown").status_code == 422
        assert hosts == ["fresh.warcraftlogs.com", "www.warcraftlogs.com"]
        assert token_hosts == ["www.warcraftlogs.com", "www.warcraftlogs.com"]


def test_missing_forever_credentials_returns_configuration_error(tmp_path) -> None:
    app = create_app(make_settings(tmp_path / "no-forever.sqlite3"))
    with TestClient(app) as client:
        response = client.get("/api/reports/AbC123?site=forever")
    assert response.status_code == 503
    assert "WCL_FOREVER_CLIENT_ID" in response.json()["detail"]


def test_wrapped_uses_anonymous_cached_report(tmp_path) -> None:
    counts = {}
    app = create_app(make_settings(tmp_path / "wrapped.sqlite3"),
                     http_transport=api_transport(fresh_report(), counts=counts))
    with TestClient(app) as client:
        assert client.get("/api/reports/AbC123").status_code == 200
        response = client.get("/api/reports/AbC123/wrapped")
        assert response.status_code == 200
        assert counts == {"graphql": 1}
        assert response.json() == {
            "pulls": 2, "kills": 1, "wipes": 1, "excluded": 0,
            "bosses": [{"boss": "Lucifron", "difficulty": None, "pulls": 2, "kills": 1,
                        "fastest_ms": 60000, "fastest_ids": [2]}],
            "marathon_ms": 60000, "marathon_ids": [1, 2],
        }

def test_replay_rebuilds_legacy_cache_and_preserves_both_measurements(tmp_path) -> None:
    from app.services.report_service import PRACTICE

    payload = fresh_report()
    payload.update({stream: {"data": []} for stream in PRACTICE})
    payload["masterData"] = {"actors": [dict(id=11, type="Player", subType="Warrior", name="A"),
                                        dict(id=12, type="Player", subType="Mage", name="B")]}
    payload["casts"]["data"].append(dict(type="cast", sourceID=11, resourceActor=1, timestamp=10100,
                                         floorID=1, mapID=5, x=2, y=4, abilityGameID=7,
                                         classResources=[dict(type=1, max=100, amount=50)]))
    counts = {}
    app = create_app(make_settings(tmp_path / "replay.sqlite3"), http_transport=api_transport(payload, counts=counts))
    with TestClient(app) as client:
        fight = client.get("/api/reports/AbC123").json()["fights"][0]
        cache = app.state.report_service.cache
        suffix = f"AbC123:1:{fight['end_time_ms']}"
        cache.set(f"practice:v5:{suffix}", {"rage": []})
        url = "/api/reports/AbC123/fights/1/class-review?replay=true"
        replay = client.get(url).json()
        assert replay["rage"][0]["percent"] == 50
        assert replay["combo"] == []
        assert replay["samples"][0]["floor"] == 1
        assert "distance" in replay
        assert cache.get(f"practice:v7:{suffix}") == replay
        assert client.get(url).json() == replay
        assert counts["graphql"] == 2
        payload["fights"][0]["friendlyPlayers"] = [12]
        assert client.get("/api/reports/AbC123?refresh=true").status_code == 200
        assert cache.get(f"practice:v7:{suffix}") is None
        assert client.get(url).json()["rage"] == []


def test_refresh_evicts_mana_for_changed_roster_with_same_end_time(tmp_path) -> None:
    payload = fresh_report()
    app = create_app(make_settings(tmp_path / "mana.sqlite3"), http_transport=api_transport(payload))
    with TestClient(app) as client:
        fights = client.get("/api/reports/AbC123").json()["fights"]
        service = app.state.report_service
        changed, unchanged = [
            f"{service.cache_prefix}mana:v1:AbC123:{fight['fight_id']}:{fight['end_time_ms']}"
            for fight in fights[:2]
        ]
        for key in (changed, unchanged):
            service.cache.set(key, {"gains": [{"id": "12"}]})
        payload["fights"][0]["friendlyPlayers"] = [11]
        assert client.get("/api/reports/AbC123?refresh=true").status_code == 200
        assert service.cache.get(changed) is None
        assert service.cache.get(unchanged) == {"gains": [{"id": "12"}]}


def test_report_and_fight_cache_scopes_on_refresh(tmp_path) -> None:
    payload = fresh_report()
    counts = {}
    app = create_app(make_settings(tmp_path / "scopes.sqlite3"), http_transport=api_transport(payload, counts=counts))
    with TestClient(app) as client:
        url = "/api/reports/AbC123"
        fight = client.get(url).json()["fights"][0]
        cache = app.state.report_service.cache
        suffix = f"AbC123:1:{fight['end_time_ms']}"
        sponsor = "mana-sponsor:v1:AbC123"
        mana = f"mana:v1:{suffix}"
        replay = f"practice:v7:{suffix}"
        cache.set(sponsor, {"applications": []})
        cache.set(mana, {"gains": []})
        cache.set(replay, {"rage": []})
        review = f"{url}/fights/1/class-review"
        assert client.get(f"{url}/mana-sponsor").json() == {"applications": []}
        assert client.get(f"{review}?mana=true").json() == {"gains": []}
        assert client.get(f"{review}?replay=true").json() == {"rage": []}
        assert counts == {"graphql": 1}
        assert client.get(f"{url}?refresh=true").status_code == 200
        assert cache.get(sponsor) is None
        assert cache.get(mana) == {"gains": []}
        assert cache.get(replay) == {"rage": []}
        cache.set(sponsor, {"applications": []})
        payload["fights"][0]["friendlyPlayers"] = [12]
        assert client.get(f"{url}?refresh=true").status_code == 200
        assert all(cache.get(key) is None for key in (sponsor, mana, replay))


def test_refresh_isolates_class_review_modes_and_expires_all_on_roster_change(tmp_path) -> None:
    from app.services.report_service import PLANNER, PRACTICE, STREAMS

    payload = fresh_report()
    streams = {*PLANNER, *PRACTICE, *STREAMS, "mana"}
    payload.update({stream: {"data": []} for stream in streams})
    payload["masterData"] = {"actors": [dict(id=12, type="Player", subType="Mage", name="B")], "abilities": []}
    counts = {}
    app = create_app(make_settings(tmp_path / "modes.sqlite3"), http_transport=api_transport(payload, counts=counts))
    with TestClient(app) as client:
        report = "/api/reports/AbC123"
        fight = client.get(report).json()["fights"][0]
        cache = app.state.report_service.cache
        suffix = f"AbC123:1:{fight['end_time_ms']}"
        for legacy in ("practice:v6", "planner:v1"):
            cache.set(f"{legacy}:{suffix}", {"obsolete": True})
        modes = {"?planner=true": "planner:v2", "?replay=true": "practice:v7", "?mana=true": "mana:v1", "": "class:v3"}
        for params, scope in modes.items():
            url = report + "/fights/1/class-review" + params
            response = client.get(url)
            assert response.status_code == 200, (params, response.text)
            data = response.json()
            assert "obsolete" not in data
            if scope == "practice:v7":
                assert data["combo"] == [] and data["support"]["intervals"] == []
            assert cache.get(f"{scope}:{suffix}") == data
            assert client.get(url).json() == data
        assert counts["graphql"] == 5
        assert client.get(report + "?refresh=true").status_code == 200
        assert all(cache.get(f"{scope}:{suffix}") is not None for scope in modes.values())
        payload["fights"][0]["friendlyPlayers"] = [12]
        assert client.get(report + "?refresh=true").status_code == 200
        assert all(cache.get(f"{scope}:{suffix}") is None for scope in modes.values())
