import asyncio
from unittest.mock import AsyncMock, Mock

import httpx

from app.services.class_review import review_query
from app.services.practice import normalize_practice
from app.services.tooltips import spell_tooltip


def test_practice_separates_sources_and_types():
    fight = dict(friendly_players=[1], start_time_ms=100, duration_ms=5000)
    raw = {"masterData": {"actors": [dict(type="Player", id=1, name="A"), dict(type="NPC", id=2, name="B")]}}
    cast = dict(type="cast", sourceID=1, targetID=2, timestamp=200, resourceActor=1,
                classResources=[dict(type=0, amount=500, max=1000)], x=31, y=40)
    damage = dict(type="damage", sourceID=1, targetID=2, amount=35, timestamp=3500)
    pages = {"casts": [cast, dict(cast, resourceActor=2)], "heals": [
        dict(type="heal", sourceID=1, targetID=1, amount=42, overheal=11, timestamp=210)],
        "outgoing": [damage, damage, dict(damage, sourceID=2), dict(damage, targetID=1)]}
    result = normalize_practice(fight, raw, pages, ["hits"])
    assert result["incomplete"] == ["hits"]
    assert result["samples"] == [dict(id="1", at=100, mana=50, map=None, x=31, y=40)]
    assert [e[-1] for e in result["events"] if e[1] == "output"] == [70]
    assert [e[-1] for e in result["events"] if e[1] == "overheal"] == [11]
    assert "includeResources" not in review_query(["casts"], True)
    assert "includeResources: true" in review_query(["casts"], False, True)


def test_tooltips_cache_plain_text_by_id_and_revalidate(monkeypatch):
    records = {}
    cache = Mock(get=records.get, set=records.__setitem__)
    def reply(html):
        return httpx.Response(200, json=dict(name="Effect", html=html), request=httpx.Request("GET", "https://example.org"))
    get = AsyncMock(side_effect=[reply("<tt-title>Effect</tt-title>Deals <b>10</b>"), reply("<tt-title>Other</tt-title>Wrong")])
    monkeypatch.setattr(httpx.AsyncClient, "get", get)
    first = asyncio.run(spell_tooltip(123, cache))
    assert first["text"] == "Deals\n10"
    assert first == asyncio.run(spell_tooltip(123, cache))
    assert get.await_count == 1
    first["checked"] -= 901
    assert asyncio.run(spell_tooltip(123, cache)) is None
    assert get.await_count == 2


def test_warrior_rage_requires_explicit_cast_resources_from_the_selected_roster():
    fight = dict(friendly_players=[1, 2], start_time_ms=100, duration_ms=5000)
    raw = {"masterData": {"actors": [dict(type="Player", id=1, name="A", subType="Warrior"),
                                     dict(type="Player", id=2, name="B", subType="Druid")],
                          "abilities": [dict(gameID=7, name="Execute")]}}
    rage = dict(type=1, amount=0, max=1000, cost=150)
    cast = dict(type="cast", sourceID=1, timestamp=200, resourceActor=1, abilityGameID=7,
                classResources=[rage])
    casts = [cast, dict(cast, resourceActor=2), dict(cast, sourceID=2), dict(cast, timestamp=99),
             dict(cast, classResources=[rage, rage]), dict(cast, classResources=[None, dict(rage, max=0)]),
             dict(cast, classResources=[dict(rage, type=0)]),
             dict(cast, timestamp=300, classResources=[dict(type=1, max=100, amount=50)])]
    result = normalize_practice(fight, raw, {"casts": casts}, ["casts"])
    assert result["rage"] == [dict(id="1", at=100, spell="Execute", percent=0, cost=15),
                              dict(id="1", at=200, spell="Execute", percent=50, cost=None)]


def test_combo_requires_unambiguous_rogue_cast_resources():
    fight = dict(friendly_players=[1, 2], start_time_ms=100, duration_ms=5000)
    raw = {"masterData": {"actors": [dict(type="Player", id=1, name="A", subType="Rogue"),
                                     dict(type="Player", id=2, name="B", subType="Druid")]}}
    points = dict(type=4, amount=0, max=5, cost=4)
    cast = dict(type="cast", sourceID=1, timestamp=200, resourceActor=1, abilityName="Rupture",
                classResources=[points])
    casts = [cast, dict(cast, resourceActor=2), dict(cast, sourceID=2), dict(cast, timestamp=99),
             dict(cast, classResources=[points, points]), dict(cast, classResources=[dict(points, type=3)]),
             dict(cast, classResources=[dict(points, amount=False, cost=6)]),
             dict(cast, timestamp=300, classResources=[dict(type=4, max=5, amount=2)])]
    result = normalize_practice(fight, raw, {"casts": casts}, ["casts"])
    assert result["combo"] == [dict(id="1", at=100, spell="Rupture", amount=0, cost=4),
                               dict(id="1", at=200, spell="Rupture", amount=2)]
