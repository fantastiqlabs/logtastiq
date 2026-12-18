import asyncio
import json
from typing import Any

from app.services.report_service import (
    BENCHMARK_REPORT_QUERY,
    ENCOUNTER_RANKINGS_QUERY,
    FIGHT_ANALYSIS_QUERY,
    REPORT_QUERY,
    ReportService,
    _actor_specs,
    _average_item_level,
    _class_counts,
    _ranking_candidate,
    _ranking_rows,
)


class MemoryCache:
    def __init__(self):
        self.values: dict[str, Any] = {}

    def get(self, key: str) -> Any:
        return self.values.get(key)

    def set(self, key: str, value: Any) -> None:
        self.values[key] = value


class BenchmarkClient:
    def __init__(self):
        self.analysis_query: str | None = None
        self.analysis_variables: dict[str, Any] | None = None
        self.peer_reports = {
            ("PeerA123", 10): _peer_report(10, "Warrior", "Priest", 70),
            ("PeerB123", 20): _peer_report(20, "Mage", "Druid", 82),
        }

    async def query(self, query: str, variables: dict[str, Any]) -> dict[str, Any]:
        if query == REPORT_QUERY:
            return {"reportData": {"report": _selected_report()}}
        if query.lstrip().startswith("query LogtastiqFightAnalysis"):
            self.analysis_query = query
            self.analysis_variables = variables
            return {"reportData": {"report": {
                "fights": [_selected_report()["fights"][0]],
                "masterData": {"actors": [*_actors("Warrior", "Priest"), {"id": 99, "name": "Test Boss", "type": "NPC"}], "abilities": [{"gameID": 30528, "name": "Shadow Bolt Volley"}]},
                "bossDebuffs": {"data": [{"type": "applydebuff", "sourceID": 11, "targetID": 99, "timestamp": 11_000, "ability": {"name": "Sunder Armor"}}], "nextPageTimestamp": None},
                "playerBuff0": {"data": {"auras": [{"name": "Well Fed", "guid": 33254, "totalUptime": 60_000}] }},
                "playerBuff1": {"data": {"auras": []}},
                "friendlyDamage0": {"data": [], "nextPageTimestamp": None},
                "friendlyDamage1": {"data": [], "nextPageTimestamp": None},
                "playerDetails": {"players": [
                    {"id": 11, "name": "Player One", "spec": "Fury", "server": {"slug": "realm-one", "region": {"compactName": "US"}}},
                    {"id": 12, "name": "Player Two", "spec": "Holy", "server": {"slug": "realm-two", "region": {"compactName": "EU"}}},
                ]},
            }}}
        if query == ENCOUNTER_RANKINGS_QUERY:
            return {"worldData": {"encounter": {"name": "Test Boss", "fightRankings": json.dumps({"rankings": [
                {"report": {"code": "PeerA123", "fightID": 10}, "duration": 60, "guild": "Peer A", "rankPercent": 92},
                {"report": {"code": "PeerB123", "fightID": 20}, "duration": 60, "guild": "Peer B", "rankPercent": 88},
            ]})}}}
        if query.lstrip().startswith("query LogtastiqRecentPeerRankings"):
            return {"characterData": {
                "player0": {"encounterRankings": {"rankings": [{"report": {"code": "PeerA123", "fightID": 10}, "rankPercent": 92}]}},
                "player1": {"encounterRankings": {"rankings": [{"report": {"code": "PeerA123", "fightID": 10}, "rankPercent": 88}]}},
            }}
        if query == BENCHMARK_REPORT_QUERY:
            code = variables["code"]
            fight_id = variables["fightId"]
            return {"reportData": {"report": self.peer_reports[(code, fight_id)]}}
        raise AssertionError(f"Unexpected query: {query[:80]}")


def _actors(first_class: str, second_class: str) -> list[dict[str, Any]]:
    return [
        {"id": 11, "name": "Player One", "type": "Player", "subType": first_class},
        {"id": 12, "name": "Player Two", "type": "Player", "subType": second_class},
    ]


def _fight(fight_id: int, first_class: str, second_class: str, average_item_level: float) -> dict[str, Any]:
    return {
        "id": fight_id,
        "encounterID": 100,
        "difficulty": 3,
        "name": "Test Boss",
        "startTime": 10_000,
        "endTime": 70_000,
        "kill": True,
        "averageItemLevel": average_item_level,
        "friendlyPlayers": [11, 12],
    }


def _selected_report() -> dict[str, Any]:
    return {
        "code": "Guild123",
        "title": "Guild report",
        "startTime": 1_700_000_000_000,
        "endTime": 1_700_000_060_000,
        "zone": {"id": 10, "name": "Test Zone"},
        "fights": [_fight(1, "Warrior", "Priest", 70)],
    }


def _peer_report(fight_id: int, first_class: str, second_class: str, average_item_level: float) -> dict[str, Any]:
    return {
        "code": f"Peer{fight_id}",
        "title": "Reference kill",
        "fights": [_fight(fight_id, first_class, second_class, average_item_level)],
        "masterData": {"actors": _actors(first_class, second_class)},
        "damage": {"data": {"entries": []}},
        "healing": {"data": {"entries": []}},
        "damageTaken": {"data": {"entries": []}},
        "casts": {"data": {"entries": []}},
        "interrupts": {"data": {"entries": []}},
        "buffUptimes": {"data": {"entries": []}},
        "abilityUptimes": {"data": {"entries": []}},
        "debuffUptimes": {"data": {"entries": []}},
        "deaths": {"data": [], "nextPageTimestamp": None},
        "interruptEvents": {"data": [], "nextPageTimestamp": None},
        "playerDetails": {"players": [
            {"id": 11, "spec": "Fury"},
            {"id": 12, "spec": "Holy"},
        ]},
    }


def test_ranking_helpers_extract_public_fight_metadata() -> None:
    ranking = {"report": {"code": "PeerA123", "fightID": 4}, "duration": 90_000, "rankPercent": 85}
    rows = _ranking_rows(json.dumps({"rankings": [ranking]}))

    assert rows == [ranking]
    assert _ranking_candidate(ranking, "fresh.warcraftlogs.com") == {
        "report_code": "PeerA123",
        "fight_id": 4,
        "title": None,
        "guild": None,
        "duration_seconds": 90,
        "rank_percent": 85,
        "composition_similarity": None,
        "average_item_level": None,
        "item_level_difference": None,
        "url": "https://fresh.warcraftlogs.com/reports/PeerA123#fight=4",
    }


def test_fight_analysis_returns_hostile_debuff_events_and_enemy_actor_names() -> None:
    client = BenchmarkClient()
    service = ReportService(client, MemoryCache())
    analysis = asyncio.run(service.get_fight_analysis("Guild123", 1))

    assert analysis["events"]["boss_debuffs"]["data"][0]["ability"]["name"] == "Sunder Armor"
    assert analysis["enemy_actors"] == [{"id": 99, "name": "Test Boss", "type": "NPC"}]
    assert analysis["abilities"] == [{"gameID": 30528, "name": "Shadow Bolt Volley"}]
    assert analysis["tables"]["player_buffs"]["11"]["data"]["auras"][0]["name"] == "Well Fed"
    assert "targetID: $playerBuffTarget0" in client.analysis_query
    assert "hostilityType: Friendlies" in client.analysis_query
    assert "viewOptions: 16, viewBy: Target" in client.analysis_query
    assert client.analysis_variables["playerBuffTarget0"] == 11
    assert client.analysis_variables["playerBuffTarget1"] == 12


def test_benchmark_helpers_use_actor_class_and_item_data() -> None:
    participants = [
        {"type": "Player", "subType": "Warrior"},
        {"type": "Player", "subType": "Priest"},
    ]
    details = {"players": [{"id": 11, "spec": "Fury", "gear": [{"itemLevel": 70}]}]}

    assert _class_counts(participants) == {"Warrior": 1, "Priest": 1}
    assert _average_item_level(details) == 70
    assert _actor_specs(details) == {11: "Fury"}


def test_recent_peer_sources_require_actor_spec_and_server_identity() -> None:
    from app.services.report_service import _recent_player_sources

    details = {"players": [
        {"id": 11, "name": "Player One", "spec": "Fury", "server": {"slug": "realm-one", "region": {"compactName": "US"}}},
        {"id": 12, "name": "Player Two", "spec": "Holy", "server": {"slug": "realm-two", "region": {"compactName": "EU"}}},
        {"id": 99, "name": "Outsider", "spec": "Fury", "server": "realm-three", "region": "US"},
    ]}

    assert _recent_player_sources(details, {11, 12}) == [
        {"actor_id": "11", "name": "Player One", "spec": "Fury", "server_slug": "realm-one", "server_region": "US"},
        {"actor_id": "12", "name": "Player Two", "spec": "Holy", "server_slug": "realm-two", "server_region": "EU"},
    ]


def test_get_benchmarks_filters_and_returns_reference_reports() -> None:
    service = ReportService(BenchmarkClient(), MemoryCache())  # type: ignore[arg-type]

    result = asyncio.run(service.get_benchmarks("Guild123", 1, "strict"))

    assert result["status"] == "available"
    assert result["sample_size"] == 1
    assert result["candidates"][0]["report_code"] == "PeerA123"
    assert result["candidates"][0]["composition_similarity"] == 1
    assert result["candidates"][0]["average_item_level"] == 70
    assert result["reference_analyses"][0]["player_specs"] == {"11": "Fury", "12": "Holy"}
    assert result["reference_analyses"][0]["tables"]["casts"] == {"data": {"entries": []}}
    assert "average item level within ±3" in result["match_basis"]


def test_recent_peer_benchmarks_use_roster_rankings() -> None:
    service = ReportService(BenchmarkClient(), MemoryCache())  # type: ignore[arg-type]

    result = asyncio.run(service.get_benchmarks("Guild123", 1, "strict", "recent"))

    assert result["cohort_source"] == "recent"
    assert result["source"] == "Warcraft Logs recent two-week spec parses"
    assert result["sample_size"] == 1
    assert result["candidates"][0]["matched_specs"] == ["Fury", "Holy"]


def test_benchmark_searches_past_first_five_nonmatching_reports() -> None:
    class LateMatchClient(BenchmarkClient):
        def __init__(self):
            super().__init__()
            for index in range(5):
                fight_id = 30 + index
                self.peer_reports[(f"PeerBad{index}", fight_id)] = _peer_report(fight_id, "Mage", "Druid", 82)

        async def query(self, query: str, variables: dict[str, Any]) -> dict[str, Any]:
            if query == ENCOUNTER_RANKINGS_QUERY:
                rankings = [
                    {"report": {"code": f"PeerBad{index}", "fightID": 30 + index}, "duration": 60}
                    for index in range(5)
                ]
                rankings.append({"report": {"code": "PeerA123", "fightID": 10}, "duration": 60, "rankPercent": 92})
                return {"worldData": {"encounter": {"name": "Test Boss", "fightRankings": json.dumps({"rankings": rankings})}}}
            return await super().query(query, variables)

    service = ReportService(LateMatchClient(), MemoryCache())  # type: ignore[arg-type]

    result = asyncio.run(service.get_benchmarks("Guild123", 1, "strict", "execution"))

    assert result["sample_size"] == 1
    assert result["candidates"][0]["report_code"] == "PeerA123"


def test_benchmark_does_not_compare_wipes_with_completed_kills() -> None:
    class WipeClient(BenchmarkClient):
        async def query(self, query: str, variables: dict[str, Any]) -> dict[str, Any]:
            if query == REPORT_QUERY:
                report = _selected_report()
                report["fights"][0]["kill"] = False
                return {"reportData": {"report": report}}
            if query == ENCOUNTER_RANKINGS_QUERY:
                raise AssertionError("A wipe should not query kill rankings")
            return await super().query(query, variables)

    service = ReportService(WipeClient(), MemoryCache())  # type: ignore[arg-type]

    result = asyncio.run(service.get_benchmarks("Guild123", 1, "balanced", "execution"))

    assert result["status"] == "unavailable"
    assert "completed kills" in result["limitations"][0]


def test_progression_benchmarks_compare_same_report_wipes() -> None:
    class ProgressionClient(BenchmarkClient):
        async def query(self, query: str, variables: dict[str, Any]) -> dict[str, Any]:
            if query == REPORT_QUERY:
                report = _selected_report()
                report["fights"][0]["kill"] = False
                report["fights"][0]["fightPercentage"] = 20.0
                report["fights"].append({**_fight(2, "Warrior", "Priest", 70), "kill": False, "fightPercentage": 18.0})
                report["fights"].append({**_fight(3, "Warrior", "Priest", 70), "kill": False, "fightPercentage": 40.0})
                return {"reportData": {"report": report}}
            if query == BENCHMARK_REPORT_QUERY and variables.get("code") == "Guild123" and variables.get("fightId") in {2, 3}:
                fight_id = variables["fightId"]
                reference = _peer_report(fight_id, "Warrior", "Priest", 70)
                reference["code"] = "Guild123"
                reference["fights"][0]["kill"] = False
                reference["fights"][0]["fightPercentage"] = 18.0 if fight_id == 2 else 40.0
                return {"reportData": {"report": reference}}
            return await super().query(query, variables)

    service = ReportService(ProgressionClient(), MemoryCache())  # type: ignore[arg-type]

    result = asyncio.run(service.get_benchmarks("Guild123", 1, "strict", "progression"))

    assert result["status"] == "available"
    assert result["source"] == "Same-report progression attempts"
    assert result["sample_size"] == 1
    assert result["candidates"][0]["fight_id"] == 2
    assert result["candidates"][0]["fight_percentage"] == 18.0
    assert any("same kill/wipe result" in item for item in result["match_basis"])
    assert any("wipe progress within ±10" in item for item in result["match_basis"])


def test_similar_groups_and_fastest_have_separate_time_and_class_filters():
    from app.services.raid_peers import QUERY

    class SpeedClient(BenchmarkClient):
        async def query(self, query, variables):
            if query == QUERY:
                return {"worldData": {"encounter": {"fightRankings": {"rankings": [
                    {"report": {"code": "Guild123", "fightID": 1}, "duration": 57000},
                    {"report": {"code": "PeerB123", "fightID": 20}, "duration": 40000},
                    {"report": {"code": "PeerA123", "fightID": 10}, "duration": 57000},
                ]}}}}
            return await super().query(query, variables)

    client = SpeedClient()
    client.peer_reports[("PeerA123", 10)]["fights"][0]["endTime"] = 67000
    client.peer_reports[("PeerB123", 20)]["fights"][0]["endTime"] = 50000
    service = ReportService(client, MemoryCache())
    similar = asyncio.run(service.get_benchmarks("Guild123", 1, "balanced", "nearby"))
    assert [(c["report_code"], c["time_saved"], c["composition_similarity"]) for c in similar["candidates"]] == [
        ("PeerA123", 3, 1.0)]
    top = asyncio.run(service.get_benchmarks("Guild123", 1, "balanced", "fastest"))
    assert [c["time_saved"] for c in top["candidates"]] == [20, 3]
    client.peer_reports[("PeerA123", 10)]["fights"][0]["endTime"] = 70001
    assert asyncio.run(service.get_benchmarks("Guild123", 1, "broad", "nearby"))["status"] == "empty"
    wide = asyncio.run(service.get_benchmarks("Guild123", 1, "flexible", "nearby"))
    assert wide["sample_size"] == 2
    assert wide["candidates"][0]["report_code"] == "PeerA123"
    assert wide["candidates"][0]["duration_seconds"] > 60


def test_slightly_faster_search_prefers_matching_rosters_near_midpoint():
    from unittest.mock import AsyncMock, Mock
    from app.services.raid_peers import speed_rows
    rows = [{"duration": duration, "allCharacters": [{"class": role}]} for duration, role in [
        (54000, "Priest"), (57000, "Mage"), (57000, "Priest"), (59999, "Priest"), (60000, "Priest")]]
    client = Mock(query=AsyncMock(return_value={"worldData": {"encounter": {"fightRankings": {"rankings": rows}}}}))
    results = asyncio.run(speed_rows(client, dict(duration_ms=60000, encounter_id=100, difficulty=3),
                                     1, {"Priest": 1}, "balanced", False))
    assert [r["duration"] for r in results] == [57000, 59999, 54000]


def test_damage_taken_grouped_by_recipient_for_both_sides():
    from app.services.report_service import FIGHT_ANALYSIS_QUERY, BENCHMARK_REPORT_QUERY

    # For DamageTaken, WCL's Target view lists attacking NPCs and bosses.
    for query in (FIGHT_ANALYSIS_QUERY, BENCHMARK_REPORT_QUERY):
        assert "damageTaken: table(dataType: DamageTaken, fightIDs: [$fightId], viewBy: Source)" in query


def test_filter_changes_reuse_confirmed_reference_data():
    from app.services.report_service import BENCHMARK_REPORT_QUERY

    class CountingClient(BenchmarkClient):
        calls = 0

        async def query(self, query, variables):
            if query == BENCHMARK_REPORT_QUERY and variables["code"] == "PeerA123":
                self.calls += 1
            return await super().query(query, variables)

    client = CountingClient()
    service = ReportService(client, MemoryCache())
    for mode in ("strict", "flexible"):
        result = asyncio.run(service.get_benchmarks("Guild123", 1, mode))
        assert any(r["report_code"] == "PeerA123" for r in result["reference_analyses"])
    assert client.calls == 1


def test_null_actors_retries_only_metadata_and_skips_incomplete_cache():
    from app.services.report_service import ROSTER_QUERY

    class NullRosterClient(BenchmarkClient):
        retries = 0

        async def query(self, query, variables):
            if query == ROSTER_QUERY:
                self.retries += 1
                return {"reportData": {"report": {"masterData": {
                    "actors": None if self.retries == 1 else _actors("Warrior", "Priest"),
                    "abilities": None,
                }}}}
            value = await super().query(query, variables)
            if query.lstrip().startswith("query LogtastiqFightAnalysis"):
                value["reportData"]["report"]["masterData"]["actors"] = None
            return value

    client = NullRosterClient()
    service = ReportService(client, MemoryCache())
    assert asyncio.run(service.get_fight_analysis("Guild123", 1))["actors"] == []
    for _ in range(2):
        result = asyncio.run(service.get_fight_analysis("Guild123", 1))
        assert len(result["actors"]) == 2
        assert result["abilities"][0]["gameID"] == 30528
    assert client.retries == 2


def test_builds_limit_peer_metadata():
    from app.services.report_service import _builds
    row = {"id": 5, "server": "realm", "combatantInfo": {"talentTree": [{"id": 7, "rank": 2}], "gear": [{"id": 123}]}}
    assert _builds({"data":{"playerDetails":{"dps":[row]}}}) == {"5":{"role":"dps","ranks":{"7":2},"stats":{}}}
    assert _builds(None) == {}
