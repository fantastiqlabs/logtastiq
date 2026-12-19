from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.reports import router
from app.services.debrief import Debrief, generate_debrief

app = FastAPI()
app.include_router(router)
client = TestClient(app)


def test_debrief_empty_and_incomplete() -> None:
    data = Debrief(site="fresh", code="abc", pulls=0, kills=0, wipes=0, bosses=[], priorities=[])
    assert "No comparable" in generate_debrief(data)
    data.pulls = 1
    preview = generate_debrief(data)
    assert "1 unknown" in preview and "0 wipes" in preview
    assert "No matching deaths" in preview and "https://fresh.warcraftlogs.com/reports/abc" in preview


def test_preview_limits_mentions_and_reserves_space_for_local_notes() -> None:
    label = "@everyone\n<@123>" + "𐐀" * 220
    payload = dict(site="forever", code="a"*32, pulls=6, kills=2, wipes=4, bosses=[label]*5,
                   priorities=[dict(ability=label, count=2, fight=i, seconds=10) for i in range(1, 4)])
    result = client.post("/reports/debrief", json=payload)
    assert result.status_code == 200
    text = result.json()["debrief"]
    assert "@" not in text and text.count("forever.warcraftlogs.com") == 3
    assert "#fight=3&type=deaths" in text and "× 2" in text
    assert len(text.encode("utf-16-le")) // 2 < 1300
    for invalid in (dict(site="other"), dict(code="x#@"), dict(priorities=payload["priorities"]*2)):
        assert client.post("/reports/debrief", json=payload | invalid).status_code == 422
