import asyncio
from unittest.mock import AsyncMock, Mock

from app.services.rotation import ranked_peers, peer_sample


RANK = dict(report=dict(code="xyz", fightID=1), name="Demo", spec="Demo", **{"class": "Warlock"})
FIGHT = dict(id=1, encounterID=3337, size=20, difficulty=3, startTime=500, endTime=3000, kill=True, friendlyPlayers=[2])
PLAYER = dict(id=2, type="Player", name="Demo", subType="Warlock")
REPORT = {
    "masterData": {"actors": [PLAYER], "abilities": [dict(gameID=3, name="Shadow Bolt")]},
    "fights": [FIGHT],
    "events": {"data": [dict(type="cast", timestamp=900, abilityGameID=3, sourceID=i) for i in (1, 2)]},
}


def test_ranked_peer_deduplication_and_cache():
    responses = [{"worldData": {"encounter": {"characterRankings": {"rankings": [RANK, RANK]}}}},
                 {"reportData": {"report": REPORT}}]
    cache = {}
    service = Mock(cache_prefix="forever:", cache=Mock(get=cache.get, set=cache.__setitem__),
                   client=Mock(query=AsyncMock(side_effect=responses)))
    for _ in range(2):
        assert asyncio.run(ranked_peers(service, 3337, 3, 20, "Warlock", "dps")) == [
            dict(code="xyz", fight=1, spec="Demo", duration=2500, casts=[[400, "Shadow Bolt"]])]
    assert service.client.query.call_count == 2


def test_reject_ambiguous_partial_and_unmatched_peers():
    filters = {"class": "Warlock", "size": 20, "difficulty": 3, "boss": 3337}
    for report in [dict(REPORT, fights=[dict(FIGHT, kill=False)]),
                   dict(REPORT, events=dict(REPORT["events"], nextPageTimestamp=1001)),
                   dict(REPORT, masterData=dict(REPORT["masterData"], actors=[PLAYER, PLAYER])),
                   dict(REPORT, fights=[dict(FIGHT, encounterID=3338)])]:
        assert peer_sample(report, RANK, filters) is None


def test_onyxia_allows_smaller_rosters_in_40_player_bracket():
    filters = {"class": "Warlock", "size": 40, "difficulty": 3, "boss": 251084}
    assert peer_sample(dict(REPORT, fights=[dict(FIGHT, size=39, encounterID=251084)]), RANK, filters)
    assert not peer_sample(dict(REPORT, fights=[dict(FIGHT, size=41, encounterID=251084)]), RANK, filters)


def test_onyxia_encounter_id_is_accepted_by_the_route():
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from app.api.reports import get_report_service, router

    app = FastAPI()
    app.include_router(router)
    app.dependency_overrides[get_report_service] = lambda: Mock(cache_prefix="forever:", cache=Mock(get=lambda _: []))
    response = TestClient(app).get("/reports/comparisons/ranked/rotations", params={
        "boss": 251084, "size": 40, "difficulty": 3, "player_class": "Warlock", "metric": "dps"})
    assert response.status_code == 200


def test_large_raid_refetches_complete_player_window():
    page = dict(REPORT, events={"data": [], "nextPageTimestamp": 1200})
    responses = [{"worldData": {"encounter": {"characterRankings": {"rankings": [RANK]}}}},
                 {"reportData": {"report": page}}, {"reportData": {"report": {"events": REPORT["events"]}}}]
    service = Mock(cache_prefix="forever:", cache=Mock(get=lambda _: None),
                   client=Mock(query=AsyncMock(side_effect=responses)))
    peers = asyncio.run(ranked_peers(service, 3337, 3, 20, "Warlock", "dps"))
    assert service.client.query.call_args.args[1] == {"code": "xyz", "fight": 1, "actor": 2, "start": 500, "end": 3000}
    assert peers[0]["casts"] == [[400, "Shadow Bolt"]]


def test_ranked_preparation_only_for_matched_actor():
    filters = {"class": "Warlock", "size": 20, "difficulty": 3, "boss": 3337}
    gear = [{} for _ in range(19)]
    gear[15]["temporaryEnchant"] = 25
    info = {"data": [{"sourceID": 1, "auras": [{"name": "Other"}]},
                     {"sourceID": 2, "auras": [{"name": "Well Fed"}], "gear": gear}]}
    sample = peer_sample({**REPORT, "info": info}, RANK, filters)
    assert sample["weaponBuff"] and sample["buffs"] == ["Well Fed"]
    info["nextPageTimestamp"] = 1200
    assert "buffs" not in peer_sample({**REPORT, "info": info}, RANK, filters)


def test_ranked_rotation_matches_spec_before_report_limit_and_separates_cache():
    ranks = [dict(RANK, spec="Affliction", report=dict(code=f"other{i}", fightID=1)) for i in range(6)]
    ranks += [dict(RANK, spec=None), dict(RANK, spec="Destruction")]
    ranking = {"worldData": {"encounter": {"characterRankings": {"rankings": ranks}}}}
    cache = {}
    query = AsyncMock(side_effect=[ranking, {"reportData": {"report": REPORT}}, ranking])
    service = Mock(cache_prefix="forever:", cache=Mock(get=cache.get, set=cache.__setitem__),
                   client=Mock(query=query))
    def peers(spec):
        return asyncio.run(ranked_peers(service, 3337, 3, 20, "Warlock", "dps", spec))
    for spec in ["destruction", " Destruction "]:
        assert [p["spec"] for p in peers(spec)] == ["Destruction"]
    assert query.call_args_list[1].args[1]["code"] == "xyz"
    assert peers("Demonology") == []
    assert peers("Unknown") == []
    assert query.call_count == 3
