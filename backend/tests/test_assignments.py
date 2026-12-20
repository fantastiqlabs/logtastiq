from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.reports import router
from app.services.planner import normalize_plan

app = FastAPI()
app.include_router(router)
client = TestClient(app)
duty = dict(job="Interrupt", primary=0, backup=1, target=2, spells=[3, 4], start=100, end=500)


def check(events: list, **changes) -> dict:
    response = client.post("/reports/assignments", json={"duties": [{**duty, **changes}], "events": events})
    assert response.status_code == 200
    return response.json()[0]


def test_window_target_spell_role_and_action() -> None:
    rows = [[100, "interrupt", 0, 2, 3], [499, "interrupt", 1, 2, 4], [450, "interrupt", 2, 2, 3],
            [99, "interrupt", 0, 2, 3], [500, "interrupt", 1, 2, 3], [180, "interrupt", 0, 8, 3],
            [190, "interrupt", 0, 2, 8], [200, "dispel", 0, 2, 3], [225, "interrupt", None, 2, 3]]
    result = check(rows)
    assert (result["primary"], result["backup"], result["conflict"]) == ([0], [1], [2])
    assert check(rows, job="Dispel")["primary"] == [7]
    assert check(rows, primary=None)["conflict"] == []
    assert check(rows, backup=None, unresolved_backup=True)["conflict"] == []


def test_context_cannot_confirm_or_accuse() -> None:
    assert not any(check([]).values())
    rows = [[110, "immune", 0, 2, 3], [120, "death", 1, 9, 8], [130, "completed", None, 2, 3],
            [140, "death", 2, 0, 3], [150, "immune", 1, 9, 3]]
    assert check(rows) == dict(primary=[], backup=[], conflict=[], immune=[0], death=[1], opportunity=[2])


def test_curse_requires_application_or_refresh() -> None:
    rows = [[150, kind, 0, 9, 3] for kind in ("cast", "apply", "refresh", "remove")]
    assert check(rows, job="Debuff", target=None)["primary"] == [1, 2]


def test_missing_enemy_spell_cannot_match_interrupt_ability() -> None:
    fight = dict(friendly_players=[1], start_time_ms=0, duration_ms=500)
    event = dict(type="interrupt", timestamp=120, sourceID=1, targetID=2, abilityGameID=8)
    assert normalize_plan(fight, {}, {"interrupts": [event]}, [])["events"] == []
