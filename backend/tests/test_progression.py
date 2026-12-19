from app.services.progression import timelines


def test_timeline_uses_fight_members_and_relative_times():
    fights = [dict(fight_id=2, encounter_id=1, name="Boss", start_time_ms=200, end_time_ms=600,
                   friendly_players=[7], kill=False)]
    deaths = {"players": [{"id": 7, "name": "Sol"}, {"id": 8, "name": "Absent"}],
              "events": [{"targetID": 7, "timestamp": 230}, {"targetID": 7, "timestamp": 130},
                         {"targetID": 8, "timestamp": 240}]}
    context = {"fights": [{"id": 2, "phaseTransitions": [{"startTime": 400, "id": 2}], "bossPercentage": 12}],
               "masterData": {"actors": [{"id": 7, "subType": "Priest"}]},
               "details": {"data": {"playerDetails": {"healers": [{"id": 7}]}}},
               "revives": {"data": [{"targetID": 7, "timestamp": 350}]}}
    row, = timelines({"fights": fights}, deaths, context)
    assert [(e["kind"], e["at"]) for e in row["events"]] == [("death", 30), ("revive", 150)]
    assert row["roster"] == [{"id": "7", "name": "Sol", "role": "Healer", "job": "Priest"}]
    assert row["phases"] == [{"at": 200, "phase": "2"}]
    assert row["hp"] == 12
    partial, = timelines({"fights": fights}, deaths, {})
    assert partial["hp"] is None and not partial["revives"] and partial["phases"] == []
    assert row["rosterComplete"]
    fights[0]["friendly_players"].append(9)
    missing, = timelines({"fights": fights}, deaths, context)
    assert not missing["rosterComplete"]
