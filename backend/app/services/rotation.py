"""Small, anonymous samples from distinct ranked reports."""
from typing import Any

from app.services.wcl_client import WCLAPIError

RANKINGS = """
query RankedPlayers($boss: Int!, $difficulty: Int!, $size: Int!, $class: String!) {
  worldData { encounter(id: $boss) {
    characterRankings(difficulty: $difficulty, size: $size, metric: METRIC, className: $class)
  } }
}
"""
CASTS = """
query RankedCasts($code: String!, $fight: Int!) {
  reportData { report(code: $code) {
    fights(fightIDs: [$fight]) { id encounterID difficulty size kill friendlyPlayers startTime endTime }
    masterData { actors { id name type subType } abilities { gameID name } }
    info: events(fightIDs: [$fight], dataType: CombatantInfo, limit: 500, useActorIDs: true) { data nextPageTimestamp }
    events(fightIDs: [$fight], dataType: Casts, limit: 10000, useAbilityIDs: true, useActorIDs: true) {
      data nextPageTimestamp
    }
  } }
}
"""


PLAYER_CASTS = """
query PlayerCasts($code: String!, $fight: Int!, $actor: Int!, $start: Float!, $end: Float!) {
  reportData { report(code: $code) {
    events(fightIDs: [$fight], sourceID: $actor, startTime: $start, endTime: $end,
           dataType: Casts, limit: 10000, useAbilityIDs: true, useActorIDs: true) {
      data nextPageTimestamp
    }
  } }
}
"""


def player_ids(master: dict, fight: dict, rank: dict, filters: dict) -> list[int]:
    return [a["id"] for a in master.get("actors") or [] if a.get("type") == "Player"
               and a.get("name") == rank.get("name") and a.get("subType") == filters["class"]
               and a.get("id") in (fight.get("friendlyPlayers") or [])]


def peer_sample(report: dict, rank: dict, filters: dict) -> dict | None:
    event_page = report.get("events") or {}
    fights = report.get("fights") or []
    if len(fights) != 1 or event_page.get("nextPageTimestamp") is not None:
        return None
    fight = fights[0]
    size = fight.get("size")
    matches_size = size == filters["size"] or (filters["boss"] == 251084 and filters["size"] == 40
                                                and isinstance(size, int) and 0 < size <= 40)
    if not (fight.get("kill") and fight.get("id") == rank["report"]["fightID"]
            and fight.get("encounterID") == filters["boss"] and fight.get("difficulty") == filters["difficulty"]
            and matches_size):
        return None
    master = report.get("masterData") or {}
    matches = player_ids(master, fight, rank, filters)
    if len(matches) != 1:
        return None
    spells = {a["gameID"]: a["name"] for a in master.get("abilities") or []}
    start, end = fight.get("startTime"), fight.get("endTime")
    if not isinstance(start, (int, float)) or not isinstance(end, (int, float)) or end <= start:
        return None
    casts = [[e["timestamp"] - start, spells[e["abilityGameID"]]] for e in event_page.get("data") or []
             if e.get("type") == "cast" and e.get("sourceID") == matches[0]
             and e.get("abilityGameID") in spells and start <= e.get("timestamp", -1) <= end]
    if not casts:
        return None
    result = {"code": rank["report"]["code"], "fight": fight["id"], "spec": rank.get("spec"),
              "duration": end - start, "casts": casts}
    page = report.get("info") or {}
    for row in page.get("data") or []:
        if row.get("sourceID") != matches[0] or page.get("nextPageTimestamp") is not None:
            continue
        if isinstance(row.get("auras"), list):
            result["buffs"] = sorted({a["name"] for a in row["auras"] if isinstance(a, dict) and a.get("name")})
        gear = row.get("gear")
        if isinstance(gear, list) and len(gear) == 19:
            result["weaponBuff"] = any(isinstance(item, dict) and item.get("temporaryEnchant")
                                       for item in gear[15:17])
        break
    return result


async def ranked_peers(service: Any, boss: int, difficulty: int, size: int, player_class: str, metric: str,
                       spec: str | None = None) -> list:
    if metric not in ("dps", "hps"):
        raise ValueError("Unknown metric")
    target = spec.strip().casefold() if spec is not None else None
    if target in ("", "unknown", "unspecified", "none", "n/a", "unavailable"):
        return []
    key = f"{service.cache_prefix}rotation:v3:{boss}:{difficulty}:{size}:{player_class}:{metric}:{target or ''}"
    cached = service.cache.get(key)
    if cached is not None:
        return cached
    filters = {"boss": boss, "difficulty": difficulty, "size": size, "class": player_class}
    response = await service.client.query(RANKINGS.replace("METRIC", metric), filters)
    encounter = (response.get("worldData") or {}).get("encounter") or {}
    ranks = (encounter.get("characterRankings") or {}).get("rankings") or []
    seen = set()
    samples = []
    for rank in ranks:
        # Only matching players can consume the limited report-fetch budget.
        if target and (not isinstance(rank.get("spec"), str) or rank["spec"].strip().casefold() != target):
            continue
        ref = rank.get("report") or {}
        code = ref.get("code")
        if not code or code in seen or not ref.get("fightID") or rank.get("class") != player_class:
            continue
        seen.add(code)
        try:
            raw = await service.client.query(CASTS, {"code": code, "fight": ref["fightID"]})
        except WCLAPIError:
            break
        report = (raw.get("reportData") or {}).get("report") or {}
        # A large raid can fill a page. Retry the entire window for the matched player only.
        if (report.get("events") or {}).get("nextPageTimestamp") is not None:
            fight = (report.get("fights") or [{}])[0]
            ids = player_ids(report.get("masterData") or {}, fight, rank, filters)
            if len(ids) == 1 and fight.get("startTime") is not None and fight.get("endTime") is not None:
                try:
                    result = await service.client.query(PLAYER_CASTS, {
                        "code": code, "fight": ref["fightID"], "actor": ids[0],
                        "start": fight["startTime"], "end": fight["endTime"],
                    })
                except WCLAPIError:
                    break
                single = (result.get("reportData") or {}).get("report") or {}
                report = {**report, "events": single.get("events")}
        sample = peer_sample(report, rank, filters)
        if sample:
            samples.append(sample)
        if len(samples) == 3 or len(seen) == 5:
            break
    if samples:
        service.cache.set(key, samples)
    return samples
