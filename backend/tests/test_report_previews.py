from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient

from app.main import app


def test_preview_routes_are_independent() -> None:
    client = TestClient(app)
    preview = "/api/reports/debrief"
    simulator = "/api/reports/what-if"
    for path in (preview, simulator):
        assert sum(route.path == path and "POST" in route.methods for route in iter_route_contexts(app.routes)) == 1

    recap = dict(site="forever", code="DemoReport", pulls=2, kills=1, wipes=1, bosses=["Demo"], priorities=[])
    scenario = dict(baseline_dps=100, duration_seconds=60, percentile=50,
                    references={"PrivateReference": 200, "B": 210, "C": 220})
    before = client.post(preview, json=recap)
    assert before.status_code == 200
    assert "DemoReport" in before.json()["debrief"]
    assert client.post(preview, json=scenario).status_code == 422
    assert client.post(simulator, json=recap).status_code == 422
    result = client.post(simulator, json=scenario)
    assert result.status_code == 200
    assert result.json()["combat"]["gain_dps"] == 110
    assert "PrivateReference" not in result.text and "DemoReport" not in result.text
    assert client.post(preview, json=recap).json() == before.json()
