from app.services.support import support_evidence


def event(at, kind, spell=8, target=1, **extra):
    return dict(timestamp=100+at, type=kind, abilityGameID=spell, targetID=target, sourceID=2, **extra)


def evidence(**pages):
    raw = {"masterData": {"abilities": [{"gameID": 10901, "name": "Power Word: Shield"}]}}
    return support_evidence(dict(friendly_players=[1, 2], start_time_ms=100, duration_ms=9000), raw, pages)


def test_dispels_are_target_specific_and_same_timestamp_removal_is_matched():
    rows = evidence(afflictions=[event(10, "applydebuff"), event(20, "refreshdebuff"),
                                event(10, "applydebuff", target=2), event(30, "removedebuff"),
                                event(35, "removedebuff", target=2), event(55, "applydebuff", target=9)],
                    dispels=[event(30, "dispel", 988, extraAbilityGameID=8),
                             event(40, "dispel", 988, extraAbilityGameID=9),
                             event(50, "dispel", 988, extraAbilityGameID=8, isBuff=True)])["outcomes"]
    assert [(r["target"], r["outcome"], r["start"], r["end"]) for r in rows] == [
        ("1", "dispel", 10, 30), ("2", "removed", 10, 35), ("1", "dispel", None, 40)]
    assert rows[0]["refreshes"] == 1 and rows[0]["by"] == "2"


def test_spikes_require_a_recorded_buff_pair_on_the_hit_player():
    s = evidence(buffs=[event(50, "applybuff", 10901), event(100, "removebuff", 10901),
                        event(20, "applybuff", 10901, target=2)],
                 hits=[event(50, "damage", amount=10), event(70, "damage", target=2, amount=20),
                       event(3200, "damage", amount=40), event(15000, "damage", amount=90)])
    assert [(x["damage"], x["targets"], x["protected"]) for x in s["spikes"]] == [(40, 1, 0), (30, 2, 1)]
    assert s["spikes"][1]["buffs"][0]["spell"] == 10901


def test_incomplete_defensives_are_distinct_from_empty_and_paired_streams():
    gain = event(10, "applybuff", 10901)
    refresh = event(20, "refreshbuff", 10901)
    loss = event(30, "removebuff", 10901)
    assert evidence()["incompleteBuffs"]
    assert evidence(buffs=[event(10, "applybuff", 871)])["incompleteBuffs"]
    assert not evidence(buffs=[])["incompleteBuffs"]
    for events in ([gain], [refresh], [loss], [gain, dict(loss, sourceID=1)]):
        result = evidence(buffs=events)
        assert result["incompleteBuffs"] and not result["intervals"]
    result = evidence(buffs=[gain, refresh, loss], hits=[event(30, "damage", amount=1)])
    assert not result["incompleteBuffs"]
    assert result["intervals"][0]["start"] == 10
    assert result["spikes"][0]["protected"] == 0


def test_only_top_five_windows_include_individual_hit_evidence():
    raw = {"masterData": {"abilities": [{"gameID": 8, "name": "Example"}],
                          "actors": [{"id": 2, "name": "Boss"}]}}
    hits = [event(i * 3000, "damage", amount=i+1) for i in range(6)]
    spikes = support_evidence(dict(friendly_players=[1], start_time_ms=100, duration_ms=16000),
                              raw, {"hits": hits, "buffs": []})["spikes"]
    assert len(spikes) == 5
    assert spikes[0]["hits"] == [dict(at=15000, target="1", damage=6, spell=8, name="Example", caster="Boss")]
