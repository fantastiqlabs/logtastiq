from app.services.practice import STREAMS as PRACTICE, normalize_practice
from app.services.planner import STREAMS as PLANNER, normalize_plan
import asyncio
import json
from typing import Any

from app.services.progression import QUERY as PROGRESSION_QUERY, timelines
from app.services.raid_peers import MATCHES, OPEN_MATCHES, speed_rows
from app.services.class_review import STREAMS, normalize_review, review_query
from app.services.report_normalizer import normalize_fight, normalize_report
from app.services.report_parser import REPORT_HOSTS, ReportSite
from app.services.sqlite_cache import SQLiteCache
from app.services.wcl_client import WCLClient
from app.services.guild_progress import GuildProgressService


INCOMING_QUERY = """
query IncomingDamage($code: String!, $fight: Int!, $end: Float!, $start: Float!, $metadata: Boolean!) {
  reportData {
    report(code: $code) {
      masterData @include(if: $metadata) { actors { id name type } abilities { gameID name type } }
      incoming: events(dataType: DamageTaken, fightIDs: [$fight], startTime: $start, endTime: $end,
        limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
    }
  }
}
"""

REPLAY_QUERY = """
query DeathReplay($code: String!, $start: Float!, $end: Float!, $target: Int!) {
  reportData {
    report(code: $code) {
      masterData { actors { id name } abilities { gameID name } }
      window: events(startTime: $start, endTime: $end, targetID: $target,
        limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
    }
  }
}
"""

REPORT_DEATHS_QUERY = """
query ReportDeaths($code: String!, $start: Float!, $end: Float!, $metadata: Boolean!) {
  reportData {
    report(code: $code) {
      masterData @include(if: $metadata) {
        actors { id name type }
        abilities { gameID name }
      }
      deaths: events(dataType: Deaths, startTime: $start, endTime: $end,
        limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
    }
  }
}
"""

REPORT_QUERY = """
query LogtastiqReport($code: String!) {
  reportData {
    report(code: $code) {
      code
      title
      startTime
      endTime
      zone { id name }
      guild { name }
      fights {
        id
        encounterID
        difficulty
        name
        startTime
        endTime
        kill
        averageItemLevel
        fightPercentage
        friendlyPlayers
      }
    }
  }
}
"""

REPORT_FIGHTS_QUERY = """
query LogtastiqReportFights($code: String!) {
  reportData {
    report(code: $code) {
      code
      fights {
        id
        encounterID
        difficulty
        name
        startTime
        endTime
        kill
        averageItemLevel
        fightPercentage
        friendlyPlayers
      }
    }
  }
}
"""

ROSTER_QUERY = """
query MissingRoster($code: String!) {
  reportData { report(code: $code) {
    masterData { actors { id name type subType petOwner } abilities { gameID name } }
  } }
}
"""

FIGHT_ANALYSIS_QUERY = """
query LogtastiqFightAnalysis($code: String!, $fightId: Int!__PLAYER_BUFF_VARIABLES__) {
  reportData {
    report(code: $code) {
      code
      fights { id name encounterID startTime endTime kill }
      masterData { actors { id name type subType petOwner } abilities { gameID name } }
      damage: table(dataType: DamageDone, fightIDs: [$fightId], viewBy: Source)
      healing: table(dataType: Healing, fightIDs: [$fightId], viewBy: Source)
      damageTaken: table(dataType: DamageTaken, fightIDs: [$fightId], viewBy: Source)
      casts: table(dataType: Casts, fightIDs: [$fightId], viewBy: Source)
      deaths: events(dataType: Deaths, fightIDs: [$fightId], limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      interrupts: table(dataType: Interrupts, fightIDs: [$fightId], viewBy: Source)
      buffUptimes: table(dataType: Buffs, fightIDs: [$fightId], viewBy: Target)
      __PLAYER_BUFF_TABLES__
      abilityUptimes: table(dataType: Buffs, fightIDs: [$fightId], viewBy: Ability)
      debuffUptimes: table(dataType: Debuffs, fightIDs: [$fightId], viewBy: Ability)
      bossDebuffs: events(dataType: Debuffs, fightIDs: [$fightId], hostilityType: Enemies, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      interruptEvents: events(dataType: Interrupts, fightIDs: [$fightId], limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      dispelEvents: events(dataType: Dispels, fightIDs: [$fightId], limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      bossCasts: events(dataType: Casts, fightIDs: [$fightId], hostilityType: Enemies, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      combatantInfo: events(dataType: CombatantInfo, fightIDs: [$fightId], limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      playerDetails: playerDetails(fightIDs: [$fightId], includeCombatantInfo: true)
      parseRankings: rankings(compare: Parses, fightIDs: [$fightId])
      bestRankings: rankings(compare: Rankings, fightIDs: [$fightId])
      __FRIENDLY_DAMAGE_EVENT_FIELDS__
    }
  }
}
"""


class ReportNotFoundError(LookupError):
    pass


def _unavailable_benchmarks(fight: dict[str, Any], strictness: str, reason: str, cohort_source: str = "execution") -> dict[str, Any]:
    sources = {
        "recent": "Warcraft Logs recent two-week spec parses",
        "execution": "Warcraft Logs execution leaderboard",
        "progression": "Same-report progression attempts",
    }
    return {
        "status": "unavailable",
        "encounter": fight.get("name"),
        "strictness": strictness,
        "cohort_source": cohort_source,
        "source": sources.get(cohort_source, "Warcraft Logs execution leaderboard"),
        "sample_size": 0,
        "match_basis": [],
        "limitations": [reason],
        "candidates": [],
    }


def _ranking_rows(value: Any) -> list[dict[str, Any]]:
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except (TypeError, ValueError):
            return []
    found: list[dict[str, Any]] = []
    visited: set[int] = set()

    def visit(node: Any, depth: int = 0) -> None:
        if depth > 9 or id(node) in visited:
            return
        if isinstance(node, (dict, list)):
            visited.add(id(node))
        if isinstance(node, list):
            for item in node:
                visit(item, depth + 1)
        elif isinstance(node, dict):
            report = node.get("report")
            code = node.get("reportCode") or (report.get("code") if isinstance(report, dict) else None)
            if isinstance(code, str) and code:
                found.append(node)
            else:
                for item in node.values():
                    visit(item, depth + 1)

    visit(value)
    return found


def _records(value: Any) -> list[dict[str, Any]]:
    if isinstance(value, str):
        try:
            value = json.loads(value)
        except (TypeError, ValueError):
            return []
    records: list[dict[str, Any]] = []
    def visit(node: Any, depth: int = 0) -> None:
        if depth > 10:
            return
        if isinstance(node, dict):
            records.append(node)
            for item in node.values():
                visit(item, depth + 1)
        elif isinstance(node, list):
            for item in node:
                visit(item, depth + 1)
    visit(value)
    return records


def _class_counts(value: Any) -> dict[str, int]:
    counts: dict[str, int] = {}
    for record in _records(value):
        if record.get("type") not in (None, "Player"):
            continue
        class_name = record.get("subType") or record.get("className") or record.get("class")
        if isinstance(class_name, dict):
            class_name = class_name.get("name")
        if isinstance(class_name, str) and class_name:
            counts[class_name] = counts.get(class_name, 0) + 1
    return counts


def _builds(details: Any) -> dict[str, Any]:
    """Keep just the role, talent ranks and named stat ranges for comparisons."""
    data = details.get("data", details) if isinstance(details, dict) else {}
    groups = data.get("playerDetails", {}) if isinstance(data, dict) else {}
    result = {}
    for role, players in groups.items() if isinstance(groups, dict) else ():
        if role not in ("dps", "healers", "tanks") or not isinstance(players, list):
            continue
        for player in players:
            if not isinstance(player, dict) or not isinstance(player.get("id"), int):
                continue
            info = player.get("combatantInfo") or {}
            talents = info.get("talentTree") or []
            ranks = {str(t["id"]): t["rank"] for t in talents if isinstance(t, dict)
                     and isinstance(t.get("id"), int) and isinstance(t.get("rank"), int)}
            result[str(player["id"])] = {"role": role, "ranks": ranks, "stats": info.get("stats") or {}}
    return result


def _actor_specs(value: Any) -> dict[int, str]:
    specs: dict[int, str] = {}
    for record in _records(value):
        actor_id = record.get("id", record.get("actorID", record.get("actorId")))
        spec = _record_spec(record)
        if isinstance(actor_id, int) and isinstance(spec, str) and spec:
            specs.setdefault(actor_id, spec)
    return specs


def _record_spec(record: dict[str, Any]) -> str | None:
    spec = record.get("specName", record.get("spec", record.get("specialization")))
    if isinstance(spec, dict):
        spec = spec.get("name")
    if isinstance(spec, str) and spec:
        return spec
    specs = record.get("specs")
    if isinstance(specs, list):
        active = [item for item in specs if isinstance(item, dict) and (item.get("active") is True or item.get("isActive") is True or item.get("selected") is True)]
        candidates = active or [item for item in specs if isinstance(item, dict)]
        names = {item.get("name", item.get("spec")) for item in candidates}
        names.discard(None)
        if len(names) == 1:
            chosen = next(iter(names))
            return chosen if isinstance(chosen, str) and chosen else None
    combatant = record.get("combatantInfo", record.get("combatantinfo"))
    if isinstance(combatant, dict):
        spec = combatant.get("specName", combatant.get("spec"))
        if isinstance(spec, dict):
            spec = spec.get("name")
        if isinstance(spec, str) and spec:
            return spec
    return None


def _recent_player_sources(value: Any, participant_ids: set[int], limit: int = 10) -> list[dict[str, str]]:
    sources: list[dict[str, str]] = []
    seen: set[tuple[str, str, str]] = set()
    for record in _records(value):
        actor_id = record.get("id", record.get("actorID", record.get("actorId")))
        if not isinstance(actor_id, int) or actor_id not in participant_ids:
            continue
        name = record.get("name")
        spec = _record_spec(record)
        server = record.get("server")
        region = record.get("serverRegion", record.get("region"))
        if isinstance(server, dict):
            region = region or server.get("region")
            server = server.get("slug", server.get("name"))
        if isinstance(region, dict):
            region = region.get("compactName", region.get("slug", region.get("name")))
        server_slug = record.get("serverSlug", server)
        if not all(isinstance(item, str) and item for item in (name, spec, server_slug, region)):
            continue
        source = {
            "actor_id": str(actor_id),
            "name": name,
            "spec": spec,
            "server_slug": server_slug,
            "server_region": region,
        }
        key = (name.casefold(), server_slug.casefold(), region.casefold())
        if key in seen:
            continue
        seen.add(key)
        sources.append(source)
        if len(sources) >= limit:
            break
    return sources


def _recent_rankings_query(sources: list[dict[str, str]], encounter_id: int, difficulty: int, size: int) -> tuple[str, dict[str, Any]]:
    definitions = ["$encounterId: Int!", "$difficulty: Int!", "$size: Int!"]
    variables: dict[str, Any] = {"encounterId": encounter_id, "difficulty": difficulty, "size": size}
    fields = []
    for index, source in enumerate(sources):
        definitions.extend((f"$name{index}: String!", f"$server{index}: String!", f"$region{index}: String!", f"$spec{index}: String!"))
        variables.update({
            f"name{index}": source["name"],
            f"server{index}": source["server_slug"],
            f"region{index}": source["server_region"],
            f"spec{index}": source["spec"],
        })
        fields.append(
            f"player{index}: character(name: $name{index}, serverSlug: $server{index}, serverRegion: $region{index}) "
            f"{{ encounterRankings(compare: Parses, difficulty: $difficulty, encounterID: $encounterId, "
            f"includeOtherPlayers: true, byBracket: true, size: $size, specName: $spec{index}, timeframe: Today) }}"
        )
    query = f"query LogtastiqRecentPeerRankings({', '.join(definitions)}) {{ characterData {{ {' '.join(fields)} }} }}"
    return query, variables


def _average_item_level(value: Any) -> float | None:
    records = _records(value)
    summaries = [
        record.get(key)
        for record in records
        for key in ("averageItemLevel", "averageItemLevelEquipped", "avgItemLevel", "ilvl")
        if isinstance(record.get(key), (int, float)) and not isinstance(record.get(key), bool)
    ]
    values = summaries
    if not values:
        values = [
            record.get("itemLevel", record.get("ilvl"))
            for record in records
            if isinstance(record.get("itemLevel", record.get("ilvl")), (int, float))
            and not isinstance(record.get("itemLevel", record.get("ilvl")), bool)
        ]
    return sum(values) / len(values) if values else None


def _ranking_candidate(row: dict[str, Any], host: str) -> dict[str, Any] | None:
    report = row.get("report") if isinstance(row.get("report"), dict) else {}
    code = row.get("reportCode") or report.get("code")
    fight_id = row.get("fightID", row.get("fightId", report.get("fightID", report.get("fightId"))))
    if not isinstance(code, str) or not code.isalnum() or not isinstance(fight_id, int):
        return None
    duration = next((row.get(key) for key in ("duration", "durationMS", "durationMs", "fightDuration") if isinstance(row.get(key), (int, float)) and not isinstance(row.get(key), bool)), None)
    if duration is not None:
        duration = float(duration) / (1000 if duration > 10000 else 1)
    guild = row.get("guild")
    if isinstance(guild, dict):
        guild = guild.get("name")
    return {
        "report_code": code,
        "fight_id": fight_id,
        "title": row.get("title") or report.get("title"),
        "guild": guild if isinstance(guild, str) else None,
        "duration_seconds": duration,
        "rank_percent": row.get("rankPercent", row.get("rankPercentile")),
        "composition_similarity": None,
        "average_item_level": None,
        "item_level_difference": None,
        "url": f"https://{host}/reports/{code}#fight={fight_id}",
    }


FRIENDLY_DAMAGE_PAGE_QUERY = """
query LogtastiqFriendlyDamagePage($code: String!, $fightId: Int!, $sourceId: Int!, $startTime: Float!) {
  reportData {
    report(code: $code) {
      friendlyDamagePage: events(dataType: DamageDone, fightIDs: [$fightId], sourceID: $sourceId, startTime: $startTime, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
    }
  }
}
"""

BOSS_DEBUFF_PAGE_QUERY = """
query LogtastiqBossDebuffPage($code: String!, $fightId: Int!, $startTime: Float!) {
  reportData {
    report(code: $code) {
      bossDebuffPage: events(dataType: Debuffs, fightIDs: [$fightId], hostilityType: Enemies, startTime: $startTime, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
    }
  }
}
"""

ENCOUNTER_RANKINGS_QUERY = """
query LogtastiqEncounterBenchmarks($encounterId: Int!, $difficulty: Int!, $size: Int!) {
  worldData {
    encounter(id: $encounterId) {
      id
      name
      fightRankings(difficulty: $difficulty, size: $size, metric: execution, includeOtherPlayers: true)
    }
  }
}
"""

BENCHMARK_REPORT_QUERY = """
query LogtastiqBenchmarkReport($code: String!, $fightId: Int!) {
  reportData {
    report(code: $code) {
      code
      title
      fights { id encounterID difficulty name startTime endTime kill averageItemLevel fightPercentage friendlyPlayers }
      masterData { actors { id name type subType petOwner } }
      damage: table(dataType: DamageDone, fightIDs: [$fightId], viewBy: Source)
      healing: table(dataType: Healing, fightIDs: [$fightId], viewBy: Source)
      damageTaken: table(dataType: DamageTaken, fightIDs: [$fightId], viewBy: Source)
      casts: table(dataType: Casts, fightIDs: [$fightId], viewBy: Source)
      interrupts: table(dataType: Interrupts, fightIDs: [$fightId], viewBy: Source)
      buffUptimes: table(dataType: Buffs, fightIDs: [$fightId], viewBy: Target)
      abilityUptimes: table(dataType: Buffs, fightIDs: [$fightId], viewBy: Ability)
      debuffUptimes: table(dataType: Debuffs, fightIDs: [$fightId], viewBy: Ability)
      deaths: events(dataType: Deaths, fightIDs: [$fightId], limit: 1000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      interruptEvents: events(dataType: Interrupts, fightIDs: [$fightId], limit: 1000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      dispelEvents: events(dataType: Dispels, fightIDs: [$fightId], limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
      playerDetails: playerDetails(fightIDs: [$fightId], includeCombatantInfo: true)
    }
  }
}
"""


class ReportService:
    async def progression(self, code: str) -> dict[str, Any]:
        report = await self.get_report(code)
        key = f"{self.cache_prefix}progression:v2:{code}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        deaths = await self.get_raid_deaths(code)
        try:
            data = await self.client.query(PROGRESSION_QUERY, {"code": code, "end": report["duration_ms"]})
            context = self._report_from_response(data)
        except WCLAPIError:
            context = {}
        result = {"attempts": timelines(report, deaths, context), "abilities": deaths["abilities"]}
        if context:
            self.cache.set(key, result)
        return result

    async def guild_progress(self, code: str, saved_nights: list[dict[str, Any]]) -> dict[str, Any]:
        """Get guild progress dashboard data for the current report."""
        key = f"{self.cache_prefix}guild-progress:v1:{code}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached

        # Filter out incomplete nights (no kill or wipe status)
        complete_nights = [
            night for night in saved_nights
            if night.get("pulls") and all(
                pull.get("kill") is not None
                for pull in night.get("pulls", [])
            )
        ]

        # Group by boss/zone for comparison
        boss_data: dict[str, dict[str, Any]] = {}
        player_data: dict[str, dict[str, Any]] = {}

        for night in complete_nights:
            zone = night.get("zone", "Unknown")
            group = night.get("group", "Unknown")

            for pull in night.get("pulls", []):
                boss = pull.get("boss", "Unknown")
                difficulty = pull.get("difficulty")
                duration = pull.get("duration", 0)
                kill = pull.get("kill", False)

                boss_key = f"{zone} - {boss}"
                if boss_key not in boss_data:
                    boss_data[boss_key] = {
                        "zone": zone,
                        "boss": boss,
                        "attempts": 0,
                        "kills": 0,
                        "wipes": 0,
                        "kill_times": [],
                        "difficulty": difficulty,
                    }

                boss_data[boss_key]["attempts"] += 1
                if kill:
                    boss_data[boss_key]["kills"] += 1
                    if duration > 0:
                        boss_data[boss_key]["kill_times"].append(duration)
                else:
                    boss_data[boss_key]["wipes"] += 1

                # Track per-player metrics
                for member in pull.get("members", []):
                    player_name = member.get("name", "Unknown")
                    player_key = f"{player_name}"

                    if player_key not in player_data:
                        player_data[player_key] = {
                            "name": player_name,
                            "job": member.get("job", "Unknown"),
                            "nights_attended": 0,
                            "pulls_attended": 0,
                            "deaths": 0,
                            "survival_pulls": 0,
                            "best_times": [],
                            "bosses": {},
                        }

                    player_data[player_key]["nights_attended"] += 1
                    player_data[player_key]["pulls_attended"] += 1

                    if member.get("died", False):
                        player_data[player_key]["deaths"] += 1
                    else:
                        player_data[player_key]["survival_pulls"] += 1

                    if kill and duration > 0:
                        player_data[player_key]["best_times"].append(duration)

                    # Track boss-specific data
                    if boss not in player_data[player_key]["bosses"]:
                        player_data[player_key]["bosses"][boss] = {
                            "attempts": 0,
                            "kills": 0,
                            "deaths": 0,
                            "times": [],
                        }

                    player_data[player_key]["bosses"][boss]["attempts"] += 1
                    if kill:
                        player_data[player_key]["bosses"][boss]["kills"] += 1
                        if duration > 0:
                            player_data[player_key]["bosses"][boss]["times"].append(duration)
                    else:
                        player_data[player_key]["bosses"][boss]["deaths"] += 1

        # Calculate derived metrics
        result = {
            "report_code": code,
            "complete_nights_count": len(complete_nights),
            "total_nights": len(saved_nights),
            "incomplete_nights_excluded": len(saved_nights) - len(complete_nights),
            "bosses": self._normalize_boss_data(boss_data),
            "players": self._normalize_player_data(player_data, complete_nights),
            "guild_records": self._calculate_guild_records(boss_data),
            "most_improved": self._calculate_most_improved(player_data, complete_nights),
            "sample_sizes": self._calculate_sample_sizes(player_data, complete_nights),
        }

        self.cache.set(key, result)
        return result

    @staticmethod
    def _normalize_boss_data(boss_data: dict[str, dict]) -> list[dict[str, Any]]:
        """Normalize boss data for display."""
        result = []
        for boss_key, data in boss_data.items():
            kill_times = data.get("kill_times", [])
            avg_kill_time = None
            if kill_times:
                avg_kill_time = sum(kill_times) / len(kill_times)

            result.append({
                "boss_key": boss_key,
                "zone": data.get("zone", "Unknown"),
                "boss": data.get("boss", "Unknown"),
                "attempts": data.get("attempts", 0),
                "kills": data.get("kills", 0),
                "wipes": data.get("wipes", 0),
                "kill_rate": round(data.get("kills", 0) / max(1, data.get("attempts", 1)) * 100, 1),
                "avg_kill_time": avg_kill_time,
                "fastest_kill": min(kill_times) if kill_times else None,
                "difficulty": data.get("difficulty"),
            })
        return sorted(result, key=lambda x: x["boss"])

    @staticmethod
    def _normalize_player_data(
        player_data: dict[str, dict], complete_nights: list[dict]
    ) -> list[dict[str, Any]]:
        """Normalize player data for display."""
        result = []
        for player_key, data in player_data.items():
            survival_rate = None
            if data.get("pulls_attended", 0) > 0:
                survival_rate = round(
                    data.get("survival_pulls", 0) / data.get("pulls_attended", 1) * 100, 1
                )

            best_times = data.get("best_times", [])
            best_overall = min(best_times) if best_times else None

            # Calculate boss-specific stats
            boss_stats = []
            for boss, boss_data in data.get("bosses", {}).items():
                boss_times = boss_data.get("times", [])
                boss_stats.append({
                    "boss": boss,
                    "attempts": boss_data.get("attempts", 0),
                    "kills": boss_data.get("kills", 0),
                    "deaths": boss_data.get("deaths", 0),
                    "avg_time": sum(boss_times) / len(boss_times) if boss_times else None,
                    "fastest": min(boss_times) if boss_times else None,
                })

            result.append({
                "player_key": player_key,
                "name": data.get("name", "Unknown"),
                "job": data.get("job", "Unknown"),
                "nights_attended": data.get("nights_attended", 0),
                "pulls_attended": data.get("pulls_attended", 0),
                "deaths": data.get("deaths", 0),
                "survival_rate": survival_rate,
                "best_overall": best_overall,
                "boss_stats": sorted(boss_stats, key=lambda x: x["boss"]),
            })

        # Sort by survival rate (descending), then by name
        return sorted(
            result,
            key=lambda x: (-x.get("survival_rate") or 0, x["name"].lower()),
        )

    @staticmethod
    def _calculate_guild_records(boss_data: dict[str, dict]) -> list[dict[str, Any]]:
        """Calculate guild records (fastest kills, most kills, etc.)."""
        records = []

        for boss_key, data in boss_data.items():
            kill_times = data.get("kill_times", [])
            if kill_times:
                records.append({
                    "type": "fastest_kill",
                    "boss_key": boss_key,
                    "boss": data.get("boss", "Unknown"),
                    "time": min(kill_times),
                    "description": f"Fastest kill of {data.get('boss', 'Unknown')}",
                })

            if data.get("kills", 0) > 0:
                records.append({
                    "type": "most_kills",
                    "boss_key": boss_key,
                    "boss": data.get("boss", "Unknown"),
                    "count": data.get("kills", 0),
                    "description": f"Most kills of {data.get('boss', 'Unknown')}",
                })

        return sorted(records, key=lambda x: x["boss"])

    @staticmethod
    def _calculate_most_improved(
        player_data: dict[str, dict], complete_nights: list[dict]
    ) -> list[dict[str, Any]]:
        """Calculate most improved players based on survival rate changes."""
        # Group players by name for identity change handling
        player_history: dict[str, list[dict]] = {}

        for night in complete_nights:
            for pull in night.get("pulls", []):
                for member in pull.get("members", []):
                    player_name = member.get("name", "Unknown")
                    if player_name not in player_history:
                        player_history[player_name] = []

                    player_history[player_name].append({
                        "night_date": night.get("date"),
                        "died": member.get("died", False),
                        "boss": pull.get("boss", "Unknown"),
                    })

        improvements = []
        for player_name, history in player_history.items():
            if len(history) < 2:
                continue

            # Calculate survival rate for first half vs second half
            mid = len(history) // 2
            first_half = history[:mid]
            second_half = history[mid:]

            first_survival = sum(1 for h in first_half if not h.get("died", False)) / len(first_half)
            second_survival = sum(1 for h in second_half if not h.get("died", False)) / len(second_half)

            improvement = (second_survival - first_survival) * 100
            if improvement > 0:
                improvements.append({
                    "name": player_name,
                    "improvement_points": round(improvement, 1),
                    "first_half_rate": round(first_survival * 100, 1),
                    "second_half_rate": round(second_survival * 100, 1),
                })

        # Sort by improvement (descending) and return top players
        return sorted(improvements, key=lambda x: -x["improvement_points"])[:5]

    @staticmethod
    def _calculate_sample_sizes(
        player_data: dict[str, dict], complete_nights: list[dict]
    ) -> dict[str, Any]:
        """Calculate sample sizes for metrics."""
        total_pulls = sum(
            len(night.get("pulls", [])) for night in complete_nights
        )
        total_players = len(player_data)

        return {
            "total_pulls": total_pulls,
            "total_players": total_players,
            "pulls_per_player": round(total_pulls / max(1, total_players), 1),
            "nights_sampled": len(complete_nights),
        }

    def __init__(self, client: WCLClient, cache: SQLiteCache, site: ReportSite = "fresh"):
        self.client = client
        self.cache = cache
        self.host = REPORT_HOSTS[site]
        self.cache_prefix = "" if site == "fresh" else f"{site}:"

    @staticmethod
    def _report_from_response(data: dict[str, Any]) -> dict[str, Any]:
        report_data = data.get("reportData")
        report = report_data.get("report") if isinstance(report_data, dict) else None
        if not isinstance(report, dict):
            raise ReportNotFoundError("Report was not found or is not publicly accessible.")
        return report

    async def get_report(self, code: str, refresh: bool = False) -> dict[str, Any]:
        cache_key = f"{self.cache_prefix}report:v3:{code}"
        cached = self.cache.get(cache_key)
        if cached is not None and not refresh:
            return cached
        data = await self.client.query(REPORT_QUERY, {"code": code})
        normalized = normalize_report(self._report_from_response(data))
        if refresh or cached and cached.get("fights") != normalized["fights"]:
            self.cache.delete(f"{self.cache_prefix}raid-deaths:v1:{code}")
            self.cache.delete(f"{self.cache_prefix}progression:v2:{code}")
            previous_fights = {fight["fight_id"]: fight for fight in (cached or {}).get("fights", [])}
            for fight in normalized["fights"]:
                if previous_fights.get(fight["fight_id"]) != fight:
                    old = previous_fights.get(fight["fight_id"])
                    if old:
                        self.cache.delete(f"{self.cache_prefix}practice:v3:{code}:{old['fight_id']}:{old['end_time_ms']}")
                        self.cache.delete(f"{self.cache_prefix}planner:v1:{code}:{old['fight_id']}:{old['end_time_ms']}")
                        self.cache.delete(f"{self.cache_prefix}class:v2:{code}:{old['fight_id']}:{old['end_time_ms']}")
                        self.cache.delete(f"{self.cache_prefix}incoming:v2:{code}:{old['fight_id']}:{old['end_time_ms']}")
                    self.cache.delete(f"{self.cache_prefix}analysis:v9:{code}:{fight['fight_id']}")
        self.cache.set(cache_key, normalized)
        self.cache.set(f"{self.cache_prefix}fights:v3:{code}", normalized["fights"])
        return normalized

    async def get_raid_deaths(self, code: str) -> dict[str, Any]:
        key = f"{self.cache_prefix}raid-deaths:v1:{code}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        report = await self.get_report(code)
        end = report["duration_ms"]
        start = 0
        rows = []
        for page in range(20):
            data = await self.client.query(REPORT_DEATHS_QUERY, {
                "code": code, "start": start, "end": end, "metadata": page == 0,
            })
            raw = self._report_from_response(data)
            if page == 0:
                metadata = raw.get("masterData") or {}
                if not isinstance(metadata.get("actors"), list):
                    raise ValueError("Missing actor data")
                players = [actor for actor in metadata["actors"] if actor.get("type") == "Player"]
            events = raw.get("deaths") or {}
            if not isinstance(events.get("data"), list):
                raise ValueError("Missing death events")
            rows.extend(events["data"])
            cursor = events.get("nextPageTimestamp")
            if cursor is None:
                result = {"events": rows, "players": players, "abilities": metadata.get("abilities") or []}
                self.cache.set(key, result)
                return result
            if not isinstance(cursor, (float, int)) or not start < cursor <= end:
                break
            start = cursor
        raise ValueError("Incomplete death stream")

    async def class_review(self, code: str, fight_id: int, planner: bool = False, replay: bool = False) -> dict[str, Any]:
        report = await self.get_report(code)
        fight = next((f for f in report["fights"] if f["fight_id"] == fight_id), None)
        if not fight:
            raise ReportNotFoundError("Fight unavailable.")
        scope = "practice:v3" if replay else "planner:v1" if planner else "class:v2"
        streams = PRACTICE if replay else PLANNER if planner else STREAMS
        key = f"{self.cache_prefix}{scope}:{code}:{fight_id}:{fight['end_time_ms']}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        variables = {"code": code, "fight": fight_id, "start": fight["start_time_ms"], "end": fight["end_time_ms"]}
        raw = self._report_from_response(await self.client.query(review_query(list(streams), True, replay), variables))
        pages: dict[str, list] = {key: [] for key in streams}
        incomplete = []
        for stream in streams:
            page = raw.get(stream)
            start = variables["start"]
            for index in range(10):
                if not isinstance(page, dict) or not isinstance(page.get("data"), list):
                    incomplete.append(stream)
                    break
                pages[stream].extend(page["data"])
                cursor = page.get("nextPageTimestamp")
                if cursor is None:
                    break
                if index == 9 or not isinstance(cursor, (float, int)) or not start < cursor <= variables["end"]:
                    incomplete.append(stream)
                    break
                start = cursor
                result = await self.client.query(review_query([stream], False, replay), {**variables, "start": start})
                page = self._report_from_response(result).get(stream)
        review = (normalize_practice if replay else normalize_plan if planner else normalize_review)(fight, raw, pages, incomplete)
        if not incomplete:
            self.cache.set(key, review)
        return review

    async def incoming_damage(self, code: str, fight_id: int) -> list[dict[str, Any]]:
        report = await self.get_report(code)
        fight = next((f for f in report["fights"] if f["fight_id"] == fight_id), None)
        if not fight:
            raise ReportNotFoundError("Fight unavailable.")
        key = f"{self.cache_prefix}incoming:v2:{code}:{fight_id}:{fight['end_time_ms']}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        start = fight["start_time_ms"]
        roster = set(fight.get("friendly_players") or [])
        totals: dict[tuple[int, str, str], dict[str, Any]] = {}
        for page in range(20):
            raw = self._report_from_response(await self.client.query(INCOMING_QUERY, {
                "code": code, "fight": fight_id, "start": start, "end": fight["end_time_ms"], "metadata": page == 0,
            }))
            if page == 0:
                metadata = raw.get("masterData") or {}
                players = {a["id"]: a["name"] for a in metadata.get("actors") or []
                           if a.get("type") == "Player" and (not roster or a["id"] in roster)}
                spells = {a["gameID"]: a for a in metadata.get("abilities") or []}
                if not players:
                    raise ValueError("Missing player roster")
            events = raw.get("incoming") or {}
            if not isinstance(events.get("data"), list):
                raise ValueError("Missing incoming damage")
            for event in events["data"]:
                target = event.get("targetID")
                amount = event.get("amount")
                if (target not in players or event.get("type") != "damage"
                        or not isinstance(amount, (int, float)) or amount <= 0):
                    continue
                spell = event.get("abilityGameID")
                info = spells.get(spell, {})
                school = str(event.get("school") or info.get("type") or "Unknown")
                ability = info.get("name") or event.get("abilityName") or f"Ability {spell or '?'}"
                row = totals.setdefault((target, ability, school), {
                    "playerId": target, "school": school,
                    "player": players[target], "ability": ability, "amount": 0, "hits": 0,
                })
                row["amount"] += amount
                row["hits"] += 1
            cursor = events.get("nextPageTimestamp")
            if cursor is None:
                rows = list(totals.values())
                self.cache.set(key, rows)
                return rows
            if not isinstance(cursor, (float, int)) or not start < cursor <= fight["end_time_ms"]:
                break
            start = cursor
        raise ValueError("Incomplete damage stream")

    async def death_replay(self, code: str, target: int, timestamp: int) -> list[dict[str, Any]]:
        deaths = await self.get_raid_deaths(code)
        if not any(player["id"] == target for player in deaths["players"]):
            raise ReportNotFoundError("Player unavailable.")
        times = [e["timestamp"] for e in deaths["events"]
                 if e.get("targetID") == target and isinstance(e.get("timestamp"), (int, float))]
        if timestamp not in times:
            raise ReportNotFoundError("Death unavailable.")
        key = f"{self.cache_prefix}replay:v1:{code}:{target}:{timestamp}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached
        report = await self.get_report(code)
        pull_start = next((f["start_time_ms"] for f in report["fights"]
                           if f["start_time_ms"] <= timestamp <= f["end_time_ms"]), 0)
        previous = max((time for time in times if time < timestamp), default=-1)
        start = max(pull_start, timestamp - 10_000, previous + 1)
        raw = self._report_from_response(await self.client.query(REPLAY_QUERY, {
            "code": code, "target": target, "start": start, "end": timestamp + 1,
        }))
        page = raw.get("window") or {}
        if not isinstance(page.get("data"), list) or page.get("nextPageTimestamp") is not None:
            raise ValueError("Incomplete death replay")
        metadata = raw.get("masterData") or {}
        sources = {a["id"]: a.get("name") for a in metadata.get("actors") or []}
        abilities = {a["gameID"]: a.get("name") for a in metadata.get("abilities") or []}
        rows = []
        for event in page["data"]:
            at = event.get("timestamp")
            kind = event.get("type")
            if event.get("targetID") != target or not isinstance(at, (int, float)) or not start <= at <= timestamp:
                continue
            if kind == "death":
                break
            if kind not in {"damage", "heal"}:
                continue
            spell = event.get("abilityGameID")
            rows.append({"offset": at - timestamp, "kind": kind, "amount": event.get("amount"),
                         "source": sources.get(event.get("sourceID")) or "Unknown source",
                         "ability": abilities.get(spell) or (f"Ability {spell}" if spell else "Unknown ability")})
        self.cache.set(key, rows)
        return rows

    async def get_fights(self, code: str) -> list[dict[str, Any]]:
        cache_key = f"{self.cache_prefix}fights:v3:{code}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        data = await self.client.query(REPORT_FIGHTS_QUERY, {"code": code})
        report = self._report_from_response(data)
        fights = [normalize_fight(fight) for fight in (report.get("fights") or [])]
        self.cache.set(cache_key, fights)
        return fights

    async def get_fight_analysis(self, code: str, fight_id: int) -> dict[str, Any]:
        report = await self.get_report(code)
        fight = next((item for item in report["fights"] if item["fight_id"] == fight_id), None)
        if fight is None:
            raise ReportNotFoundError("Fight was not found in this report.")
        cache_key = f"{self.cache_prefix}analysis:v9:{code}:{fight_id}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        participant_ids = set(fight.get("friendly_players") or [])
        player_ids = sorted(player_id for player_id in participant_ids if isinstance(player_id, int) and not isinstance(player_id, bool))
        friendly_fields = "\n".join(
            f"friendlyDamage{index}: events(dataType: DamageDone, fightIDs: [$fightId], sourceID: {player_id}, limit: 10000, useActorIDs: true, useAbilityIDs: true) {{ data nextPageTimestamp }}"
            for index, player_id in enumerate(player_ids)
        ) or "__typename"
        player_buff_variables = "".join(f", $playerBuffTarget{index}: Int!" for index in range(len(player_ids)))
        player_buff_fields = "\n".join(
            f"playerBuff{index}: table(dataType: Buffs, fightIDs: [$fightId], hostilityType: Friendlies, targetID: $playerBuffTarget{index}, viewOptions: 16, viewBy: Target)"
            for index in range(len(player_ids))
        ) or "__typename"
        analysis_query = (
            FIGHT_ANALYSIS_QUERY
            .replace("__PLAYER_BUFF_VARIABLES__", player_buff_variables)
            .replace("__PLAYER_BUFF_TABLES__", player_buff_fields)
            .replace("__FRIENDLY_DAMAGE_EVENT_FIELDS__", friendly_fields)
        )
        query_variables = {"code": code, "fightId": fight_id}
        query_variables.update({f"playerBuffTarget{index}": player_id for index, player_id in enumerate(player_ids)})
        data = await self.client.query(analysis_query, query_variables)
        raw_report = self._report_from_response(data)
        metadata = raw_report.get("masterData") or {}
        if metadata.get("actors") is None and participant_ids:
            response = await self.client.query(ROSTER_QUERY, {"code": code})
            recovered = self._report_from_response(response).get("masterData") or {}
            metadata = {**metadata, **{k: v for k, v in recovered.items() if v is not None}}
        all_actors = metadata.get("actors") or []
        participant_actors = [
            actor for actor in all_actors
            if isinstance(actor, dict)
            and actor.get("type") == "Player"
            and actor.get("id") in participant_ids
        ]
        source_event_data = {player_id: raw_report.get(f"friendlyDamage{index}") for index, player_id in enumerate(player_ids)}
        boss_debuffs = raw_report.get("bossDebuffs")
        boss_debuff_page = boss_debuffs
        boss_debuff_pages = 1
        while isinstance(boss_debuff_page, dict) and boss_debuff_page.get("nextPageTimestamp") is not None and boss_debuff_pages < 6:
            cursor = boss_debuff_page["nextPageTimestamp"]
            next_data = await self.client.query(BOSS_DEBUFF_PAGE_QUERY, {"code": code, "fightId": fight_id, "startTime": cursor})
            next_report = self._report_from_response(next_data)
            next_page = next_report.get("bossDebuffPage")
            if not isinstance(next_page, dict) or not isinstance(next_page.get("data"), list):
                break
            previous_events = boss_debuff_page.get("data") if isinstance(boss_debuff_page.get("data"), list) else []
            boss_debuffs = {"data": previous_events + next_page["data"], "nextPageTimestamp": next_page.get("nextPageTimestamp")}
            boss_debuff_page = boss_debuffs
            boss_debuff_pages += 1
        for player_id, first_page in source_event_data.items():
            page = first_page
            page_count = 1
            while isinstance(page, dict) and page.get("nextPageTimestamp") is not None and page_count < 6:
                cursor = page["nextPageTimestamp"]
                next_data = await self.client.query(
                    FRIENDLY_DAMAGE_PAGE_QUERY,
                    {"code": code, "fightId": fight_id, "sourceId": player_id, "startTime": cursor},
                )
                next_report = self._report_from_response(next_data)
                next_page = next_report.get("friendlyDamagePage")
                if not isinstance(next_page, dict) or not isinstance(next_page.get("data"), list):
                    page["nextPageTimestamp"] = cursor
                    break
                previous_events = page.get("data") if isinstance(page.get("data"), list) else []
                source_event_data[player_id] = {
                    "data": previous_events + next_page["data"],
                    "nextPageTimestamp": next_page.get("nextPageTimestamp"),
                }
                page = source_event_data[player_id]
                page_count += 1
        friendly_damage, friendly_damage_abilities, friendly_damage_complete = _friendly_damage_by_player(
            source_event_data, participant_ids
        )
        result = {
            "fight": fight,
            "tables": {
                "damage": raw_report.get("damage"),
                "healing": raw_report.get("healing"),
                "damage_taken": raw_report.get("damageTaken"),
                "friendly_damage": friendly_damage,
                "friendly_damage_abilities": friendly_damage_abilities,
                "friendly_damage_complete": friendly_damage_complete,
                "casts": raw_report.get("casts"),
                "deaths": raw_report.get("deaths"),
                "interrupts": raw_report.get("interrupts"),
                "buff_uptimes": raw_report.get("buffUptimes"),
                "player_buffs": {str(player_id): raw_report.get(f"playerBuff{index}") for index, player_id in enumerate(player_ids)},
                "ability_uptimes": raw_report.get("abilityUptimes"),
                "debuff_uptimes": raw_report.get("debuffUptimes"),
            },
            "events": {
                "deaths": raw_report.get("deaths"),
                "interrupts": raw_report.get("interruptEvents"),
                "dispels": raw_report.get("dispelEvents"),
                "boss_casts": raw_report.get("bossCasts"),
                "combatant_info": raw_report.get("combatantInfo"),
                "boss_debuffs": boss_debuffs,
            },
            "player_details": raw_report.get("playerDetails"),
            "rankings": {
                "recent_parses": raw_report.get("parseRankings"),
                "best_rankings": raw_report.get("bestRankings"),
            },
            "actors": participant_actors,
            "enemy_actors": [actor for actor in all_actors if isinstance(actor, dict) and actor.get("type") != "Player"],
            "abilities": metadata.get("abilities") or [],
        }
        if participant_actors:
            self.cache.set(cache_key, result)
        return result

    async def _get_benchmark_report(self, candidate: dict[str, Any], target_encounter_id: int, target_difficulty: int, target_size: int, target_kill: bool = True, size_margin: int = 0) -> dict[str, Any] | None:
        key = f"{self.cache_prefix}peer:v1:{candidate['report_code']}:{candidate['fight_id']}"
        raw_report = self.cache.get(key) if target_kill else None
        cached = raw_report is not None
        if not cached:
            data = await self.client.query(BENCHMARK_REPORT_QUERY, {
                "code": candidate["report_code"], "fightId": candidate["fight_id"],
            })
            raw_report = self._report_from_response(data)
        raw_fight = next((
            row for row in (raw_report.get("fights") or [])
            if isinstance(row, dict) and row.get("id") == candidate["fight_id"]
        ), None)
        if not isinstance(raw_fight, dict):
            return None
        normalized_fight = normalize_fight(raw_fight)
        if (
            normalized_fight["encounter_id"] != target_encounter_id
            or normalized_fight.get("difficulty") != target_difficulty
            or normalized_fight.get("kill") is not target_kill
            or abs(len(normalized_fight.get("friendly_players") or []) - target_size) > size_margin
        ):
            return None
        if target_kill and not cached:
            self.cache.set(key, raw_report)
        participant_ids = set(normalized_fight.get("friendly_players") or [])
        actors = [
            actor for actor in ((raw_report.get("masterData") or {}).get("actors") or [])
            if isinstance(actor, dict) and actor.get("id") in participant_ids and actor.get("type") == "Player"
        ]
        return {
            "report_code": candidate["report_code"],
            "fight_id": candidate["fight_id"],
            "title": raw_report.get("title"),
            "fight": normalized_fight,
            "actors": actors,
            "tables": {
                "damage": raw_report.get("damage"),
                "healing": raw_report.get("healing"),
                "damage_taken": raw_report.get("damageTaken"),
                "casts": raw_report.get("casts"),
                "interrupts": raw_report.get("interrupts"),
                "buff_uptimes": raw_report.get("buffUptimes"),
                "ability_uptimes": raw_report.get("abilityUptimes"),
                "debuff_uptimes": raw_report.get("debuffUptimes"),
            },
            "events": {
                "deaths": raw_report.get("deaths"),
                "interrupts": raw_report.get("interruptEvents"),
                "dispels": raw_report.get("dispelEvents"),
            },
            "player_details": raw_report.get("playerDetails"),
        }

    async def get_benchmarks(self, code: str, fight_id: int, strictness: str = "balanced", cohort_source: str = "recent") -> dict[str, Any]:
        """Return public encounter reports matched by raid size, duration, and available roster data."""
        relaxed = strictness in OPEN_MATCHES
        if strictness not in {"strict", "balanced", "broad"} and not relaxed:
            raise ValueError("Unknown benchmark matching option.")
        if cohort_source not in {"recent", "execution", "progression", "nearby", "fastest"}:
            raise ValueError("Unknown benchmark source.")
        report = await self.get_report(code)
        fight = next((item for item in report["fights"] if item["fight_id"] == fight_id), None)
        if fight is None:
            raise ReportNotFoundError("Fight was not found in this report.")
        difficulty = fight.get("difficulty")
        roster_size = len(fight.get("friendly_players") or [])
        margin = roster_size // 5 if strictness == "flexible" else 0
        ranking_size = 40 if self.host == REPORT_HOSTS["forever"] and fight["encounter_id"] == 251084 else roster_size
        if fight["encounter_id"] <= 0 or not isinstance(difficulty, int) or roster_size <= 0:
            return _unavailable_benchmarks(fight, strictness, "This pull is missing encounter, difficulty, or roster-size data.", cohort_source)
        if cohort_source == "progression" and not isinstance(fight.get("kill"), bool):
            return _unavailable_benchmarks(fight, strictness, "Warcraft Logs did not report whether this attempt ended in a kill or wipe.", cohort_source)
        if cohort_source != "progression" and fight.get("kill") is not True:
            return _unavailable_benchmarks(
                fight,
                strictness,
                "Public comparison cohorts contain completed kills. Wipe attempts need progression and phase-aware comparisons, so kill benchmarks are not shown for this pull.",
                cohort_source,
            )

        cache_key = f"{self.cache_prefix}benchmarks:v7:{code}:{fight_id}:{strictness}:{cohort_source}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached
        analysis = await self.get_fight_analysis(code, fight_id)
        speed = cohort_source in ("nearby", "fastest")
        nearby = cohort_source == "nearby"
        target_classes = _class_counts(analysis.get("actors", []))
        if sum(target_classes.values()) != roster_size:
            target_classes = {}
        if speed:
            if nearby and not relaxed and not target_classes:
                return _unavailable_benchmarks(fight, strictness, "Complete class counts are required to match similar raids.", cohort_source)
            rows = await speed_rows(self.client, fight, ranking_size, target_classes, strictness, not nearby)
            encounter_name = fight["name"]
            source_label = ("Closest kill times" if relaxed else "Similar raids · slightly faster") if nearby else "Top speed kills"
            matched_specs = {}
        elif cohort_source == "progression":
            rows = []
            for attempt in report["fights"]:
                if (
                    attempt["fight_id"] == fight_id
                    or attempt["encounter_id"] != fight["encounter_id"]
                    or attempt.get("difficulty") != difficulty
                    or attempt.get("kill") is not fight["kill"]
                    or abs(len(attempt.get("friendly_players") or []) - roster_size) > margin
                ):
                    continue
                rows.append({
                    "report_code": code,
                    "fight_id": attempt["fight_id"],
                    "title": report["title"],
                    "guild": report.get("guild"),
                    "duration_seconds": attempt["duration_ms"] / 1000,
                    "rank_percent": None,
                    "composition_similarity": None,
                    "average_item_level": attempt.get("average_item_level"),
                    "fight_percentage": attempt.get("fight_percentage"),
                    "item_level_difference": None,
                    "url": f"https://{self.host}/reports/{code}#fight={attempt['fight_id']}",
                })
            encounter_name = fight["name"]
            source_label = "Same-report progression attempts"
            matched_specs: dict[tuple[str, int], set[str]] = {}
        elif cohort_source == "execution":
            data = await self.client.query(ENCOUNTER_RANKINGS_QUERY, {
                "encounterId": fight["encounter_id"],
                "difficulty": difficulty,
                "size": ranking_size,
            })
            world_data = data.get("worldData")
            encounter = world_data.get("encounter") if isinstance(world_data, dict) else None
            if not isinstance(encounter, dict):
                return _unavailable_benchmarks(fight, strictness, "Warcraft Logs returned no encounter leaderboard for this pull.", cohort_source)
            encounter_name = encounter.get("name") or fight["name"]
            rows = _ranking_rows(encounter.get("fightRankings"))
            source_label = "Warcraft Logs execution leaderboard"
            matched_specs: dict[tuple[str, int], set[str]] = {}
        else:
            identities = _recent_player_sources(analysis.get("player_details"), set(fight.get("friendly_players") or []))
            if not identities:
                return _unavailable_benchmarks(fight, strictness, "Recent peer matching needs player name, specialization, realm, and region from Warcraft Logs player details.", cohort_source)
            rankings_query, variables = _recent_rankings_query(identities, fight["encounter_id"], difficulty, ranking_size)
            data = await self.client.query(rankings_query, variables)
            character_data = data.get("characterData")
            if not isinstance(character_data, dict):
                return _unavailable_benchmarks(fight, strictness, "Warcraft Logs returned no recent character rankings for this roster.", cohort_source)
            rows = []
            matched_specs = {}
            for index, identity in enumerate(identities):
                character = character_data.get(f"player{index}")
                ranking_rows = _ranking_rows(character.get("encounterRankings") if isinstance(character, dict) else None)
                for row in ranking_rows:
                    candidate = _ranking_candidate(row, self.host)
                    if candidate is None:
                        continue
                    key = (candidate["report_code"], candidate["fight_id"])
                    matched_specs.setdefault(key, set()).add(identity["spec"])
                    rows.append(row)
            encounter_name = fight["name"]
            source_label = "Warcraft Logs recent two-week spec parses"
        duration_seconds = fight["duration_ms"] / 1000
        duration_tolerance = {"strict": 0.10, "balanced": 0.20, "broad": None}.get(strictness)
        progress_tolerance = {"strict": 10.0, "balanced": 20.0, "broad": None}.get(strictness) if cohort_source == "progression" and fight["kill"] is False else None
        target_ilvl = fight.get("average_item_level") or _average_item_level(analysis.get("player_details"))
        composition_floor = {"strict": 0.80, "balanced": 0.60, "broad": None}.get(strictness)
        item_level_tolerance = {"strict": 3.0, "balanced": 6.0, "broad": None}.get(strictness)
        if speed:
            item_level_tolerance = None
            duration_tolerance, composition_floor = MATCHES.get(strictness, (None, 0.0)) if nearby else (None, 0.0)
        if strictness == "close" and cohort_source != "fastest":
            duration_tolerance = 0.25
        candidate_rows = []
        seen_candidates: set[tuple[str, int]] = set()
        for row in rows:
            if cohort_source == "progression":
                candidate_rows.append(row)
                if len(candidate_rows) >= 25:
                    break
                continue
            candidate = _ranking_candidate(row, self.host)
            if candidate is None:
                continue
            key = (candidate["report_code"], candidate["fight_id"])
            if speed and candidate["report_code"] == code:
                continue
            if key in seen_candidates:
                continue
            seen_candidates.add(key)
            if cohort_source == "recent":
                candidate["matched_specs"] = sorted(matched_specs.get(key, set()))
            if duration_tolerance is not None and candidate["duration_seconds"] is not None:
                difference = abs(candidate["duration_seconds"] - duration_seconds) / max(1, duration_seconds)
                if difference > duration_tolerance:
                    continue
            candidate_rows.append(candidate)
            # WCL ranking order is useful, but its first few reports may not
            # match the selected pull's composition or item level. Inspect a
            # bounded pool so those filters do not leave a cohort needlessly
            # empty when comparable reports are available farther down.
            if len(candidate_rows) >= 25:
                break

        candidates = []
        reference_analyses = []
        failed_reports = 0
        for batch_start in range(0, len(candidate_rows), 5):
            batch = candidate_rows[batch_start:batch_start + 5]
            loaded = await asyncio.gather(*(
                self._get_benchmark_report(candidate, fight["encounter_id"], difficulty, roster_size, fight["kill"] is True, margin)
                for candidate in batch
            ), return_exceptions=True)
            for candidate, reference in zip(batch, loaded):
                if isinstance(reference, Exception):
                    failed_reports += 1
                    continue
                if reference is None:
                    continue
                reference_fight = reference["fight"]
                candidate_duration = reference_fight["duration_ms"] / 1000
                candidate["duration_seconds"] = candidate_duration
                candidate["roster_size"] = len(reference_fight.get("friendly_players") or [])
                if nearby and not relaxed and not 0 < candidate_duration < duration_seconds:
                    continue
                if speed and duration_seconds:
                    candidate["time_saved"] = round(duration_seconds - candidate_duration, 2)
                if duration_tolerance is not None:
                    duration_difference = abs(candidate_duration - duration_seconds) / max(1, duration_seconds)
                    if duration_difference > duration_tolerance:
                        continue
                selected_progress = fight.get("fight_percentage")
                candidate_progress = reference_fight.get("fight_percentage")
                if (
                    progress_tolerance is not None
                    and isinstance(selected_progress, (int, float))
                    and isinstance(candidate_progress, (int, float))
                    and abs(candidate_progress - selected_progress) > progress_tolerance
                ):
                    continue
                candidate_classes = _class_counts(reference["actors"])
                if composition_floor and target_classes and sum(candidate_classes.values()) != roster_size:
                    continue
                if composition_floor is not None and target_classes and sum(candidate_classes.values()) == roster_size:
                    overlap = sum(min(count, candidate_classes.get(name, 0)) for name, count in target_classes.items())
                    similarity = overlap / max(1, sum(target_classes.values()), sum(candidate_classes.values()))
                    if similarity < composition_floor:
                        continue
                    candidate["composition_similarity"] = round(similarity, 3)
                candidate_ilvl = reference_fight.get("average_item_level") or _average_item_level(reference.get("player_details"))
                if item_level_tolerance is not None and target_ilvl is not None and candidate_ilvl is None:
                    continue
                if candidate_ilvl is not None:
                    candidate["average_item_level"] = round(candidate_ilvl, 1)
                    if target_ilvl is not None:
                        item_level_difference = candidate_ilvl - target_ilvl
                        if item_level_tolerance is not None and abs(item_level_difference) > item_level_tolerance:
                            continue
                        candidate["item_level_difference"] = round(item_level_difference, 1)
                actor_specs = _actor_specs(reference.get("player_details"))
                reference["player_specs"] = {str(actor_id): spec for actor_id, spec in actor_specs.items() if actor_id in {actor["id"] for actor in reference["actors"]}}
                reference["builds"] = _builds(reference.pop("player_details", None))
                reference_analyses.append(reference)
                candidates.append(candidate)
                if len(candidates) >= 5:
                    break
            if len(candidates) >= 5:
                break
        limitations = [
            "Public speed rankings are sampled across up to 20 pages. Class counts do not establish roles, gear or assignments."
            if speed else "Reference reports are drawn from WCL's execution-ranked kills, so this cohort is aspirational and not a typical-performance baseline."
            if cohort_source == "execution"
            else "Recent references are limited to reports surfaced by up to ten roster characters' same-spec WCL rankings; this is not a random or comprehensive raid sample."
            if cohort_source == "recent"
            else "Progression references come only from other pulls in this report, so the sample may be small and roster strategy may change between attempts.",
            "Cross-log player comparisons use class when specialization is absent; role and assignment differences can still matter.",
            "This is a reference cohort, not a player grade; assignments and encounter context still matter.",
        ]
        if failed_reports:
            limitations.append(f"{failed_reports} candidate report(s) could not be loaded for detailed comparison.")
        result = {
            "status": "available" if candidates else "unavailable" if failed_reports else "empty",
            "encounter": encounter_name,
            "strictness": strictness,
            "cohort_source": cohort_source,
            "source": source_label,
            "sample_size": len(candidates),
            "match_basis": [
                "same encounter",
                "same difficulty",
                f"raid size {roster_size} ± {margin}" if margin else f"same raid size ({roster_size})",
                "public speed rankings" if speed else "same-report attempts with the same kill/wipe result" if cohort_source == "progression" else "same-spec recent rankings" if cohort_source == "recent" else "execution leaderboard kills",
                f"up to {int(duration_tolerance * 100)}% shorter" if nearby and not relaxed else f"pull duration within {int(duration_tolerance * 100)}%" if duration_tolerance is not None else "duration not filtered",
                f"wipe progress within ±{progress_tolerance:.0f} percentage points when reported" if progress_tolerance is not None else "wipe progress not filtered",
                f"class composition overlap ≥ {int(composition_floor * 100)}%" if composition_floor and target_classes else "class composition not filtered",
                f"average item level within ±{item_level_tolerance:.0f}" if item_level_tolerance is not None and target_ilvl is not None else "item level not filtered",
            ],
            "limitations": limitations,
            "candidates": candidates,
            "reference_analyses": reference_analyses,
        }
        if not failed_reports:
            self.cache.set(cache_key, result)
        return result


def _friendly_damage_by_player(
    source_events: dict[int, Any], participant_ids: set[int]
) -> tuple[dict[int, int], dict[int, list[dict[str, Any]]], bool]:
    totals: dict[int, int] = {}
    by_ability: dict[int, list[dict[str, Any]]] = {}
    complete = True
    for source_id, page in source_events.items():
        if not isinstance(page, dict) or not isinstance(page.get("data"), list):
            complete = False
            continue
        totals[source_id] = 0
        by_ability[source_id] = []
        if page.get("nextPageTimestamp") is not None:
            complete = False
        for event in page["data"]:
            if not isinstance(event, dict):
                continue
            target_id = event.get("targetID", event.get("targetId"))
            amount = event.get("amount")
            if target_id not in participant_ids or isinstance(amount, bool) or not isinstance(amount, (int, float)):
                continue
            damage = int(amount)
            totals[source_id] = totals.get(source_id, 0) + damage
            ability = event.get("ability") if isinstance(event.get("ability"), dict) else {}
            ability_id = ability.get("guid", ability.get("id"))
            ability_name = ability.get("name", "Unknown ability")
            existing = next((row for row in by_ability.setdefault(source_id, []) if row["id"] == ability_id), None)
            if existing is None:
                by_ability[source_id].append({"id": ability_id, "name": ability_name, "amount": damage, "hits": 1})
            else:
                existing["amount"] += damage
                existing["hits"] += 1
    return totals, by_ability, complete
