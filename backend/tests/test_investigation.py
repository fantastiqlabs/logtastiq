from app.services.investigation import evidence


def test_pull_evidence_uses_effective_heals_target_health_and_hostile_applications():
    fight = dict(friendly_players=[1, 2], start_time_ms=1000, duration_ms=5000)
    raw = {"masterData": {"abilities": [{"gameID": 8, "name": "Curse of Agony"}]}}
    heal = dict(sourceID=1, targetID=2, timestamp=1250, type="heal", amount=50,
                resourceActor=2, hitPoints=120, maxHitPoints=500)
    curse = dict(sourceID=2, targetID=9, timestamp=2100, type="applydebuff", abilityGameID=8)
    damage = dict(curse, type="damage", amount=75)
    data = evidence(fight, raw, dict(heals=[heal, dict(heal, resourceActor=1), dict(heal, amount=0)],
                                      effects=[curse, dict(curse, type="refreshdebuff")],
                                      outgoing=[damage, dict(damage, timestamp=0)],
                                      hits=[dict(damage, targetID=1)]))
    assert data["urgent"] == {"1": 1}
    assert data["healing"] == [[0, "2", 100]]
    assert data["hits"] == [[1, "1", "Curse of Agony", 75]]
    assert data["first"] == {"2": 1100}
    assert data["curses"] == {"2": 1}
