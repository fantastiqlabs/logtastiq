import pytest

from app.services.distance import VERIFIED_SCALES
from app.services.practice import normalize_practice


def cast(at, **changes):
    return {**dict(type="cast", resourceActor=1, sourceID=1, timestamp=100 + at,
                   x=2, y=2, mapID=5, floorID=1), **changes}


def replay(rows, duration=1000, deaths=(), incomplete=()):
    fight = dict(friendly_players=[1, 2], start_time_ms=100, duration_ms=duration)
    raw = {"masterData": {"actors": [dict(type="Player", id=i, name=str(i)) for i in (1, 2, 3)]}}
    pages = {"casts": rows, "deaths": [dict(type="death", targetID=1, timestamp=t+100) for t in deaths]}
    return normalize_practice(fight, raw, pages, list(incomplete))


@pytest.fixture
def calibrated(monkeypatch):
    for key in [(5, 1), (5, 2), (6, 1)]:
        monkeypatch.setitem(VERIFIED_SCALES, key, 0.5)


def test_unknown_units_do_not_use_actor_or_event_claims():
    rows = [cast(0), cast(1000, x=8, unit="yards", unit_type="Player")]
    result = replay(rows)["distance"]
    assert result["players"]["1"] == dict(coveredMs=0, yards=None, positions=2, calibrated=0)
    assert not result["winners"]


def test_known_scale_roster_ties_and_coverage(calibrated):
    rows = [cast(at, sourceID=i, x=x, y=y) for i in (1, 2, 3)
            for at, x, y in [(900, 8, 10), (0, 2, 2)]]
    data = replay(rows)
    assert data["distance"]["winners"] == ["1", "2"]
    assert data["distance"]["players"]["1"]["yards"] == 5
    assert data["samples"][0]["linkedFrom"] == 0
    assert not replay(rows, duration=1001)["distance"]["winners"]
    assert not replay(rows[:2])["distance"]["winners"]
    for stream in ("casts", "deaths"):
        result = replay(rows, incomplete=[stream])["distance"]
        assert not result["winners"] and result["players"]["1"]["yards"] is None


@pytest.mark.parametrize("change", [
    dict(teleport=True), dict(mapID=6), dict(floorID=2), dict(x=23), dict(x=None),
    dict(x=0, y=0), dict(mapID=0), dict(floorID=None), dict(x=float("nan")),
])
def test_no_bridge_over_discontinuity(calibrated, change):
    rows = [cast(0), cast(1000, **change)]
    assert replay(rows)["distance"]["players"]["1"]["coveredMs"] == 0


def test_breaks_and_boundaries(calibrated):
    def coverage(rows, **kwargs):
        return replay(rows, **kwargs)["distance"]["players"]["1"]["coveredMs"]

    assert coverage([cast(0), cast(2000, x=42)], duration=2000) == 2000
    assert coverage([cast(0), cast(2001)], duration=2001) == 0
    assert coverage([cast(0), cast(500, x=None), cast(1000)]) == 0
    assert coverage([cast(0), cast(500), cast(500, x=8), cast(1000)]) == 0
    assert coverage([cast(0), cast(500), cast(1000)], deaths=[200]) == 500
    assert coverage([cast(0), cast(500, teleport=True), cast(1000, teleport=True)]) == 0
    assert coverage([], duration=0) == 0
