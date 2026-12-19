import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.what_if_simulator import simulate


def test_percentile_alternatives_replace_each_other() -> None:
    payload = dict(baseline_dps=1000, duration_seconds=120, references={"A": 800, "B": 1200, "C": 2000})
    client = TestClient(app)
    for percentile, gain, saved in [(50, 200, 20), (75, 600, 45), (0, 0, 0), (100, 1000, 60)]:
        response = client.post("/api/reports/what-if", json={**payload, "percentile": percentile})
        assert response.status_code == 200
        result = response.json()
        assert result["combat"]["gain_dps"] == gain
        assert result["combat"]["saved_seconds"] == pytest.approx(saved)
        assert result["reset_saved_seconds"] is None
    for invalid in [{"percentile": 101}, {"references": {"A": -100}}, {"reset_target": -1}]:
        assert client.post("/api/reports/what-if", json={**payload, "percentile": 50, **invalid}).status_code == 422


@pytest.mark.parametrize("rate, duration, third", [(0, 60, 10), (10, 0, 10), (10, 60, 0)])
def test_unsupported_combat_does_not_change_reset(rate: int, duration: int, third: int) -> None:
    result = simulate(rate, duration, {"A": 10, "B": 10, "C": third}, 75, 180, 60)
    assert result == {"combat": None, "reset_saved_seconds": 120}


def test_tied_baseline_and_longer_reset() -> None:
    result = simulate(10, 60, {"A": 10, "B": 10, "C": 10}, 95, 20, 30)
    assert result["combat"]["saved_seconds"] == 0
    assert result["reset_saved_seconds"] is None
