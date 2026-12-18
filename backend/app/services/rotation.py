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
    damageTaken: table(dataType: DamageTaken, fightIDs: [$fight], viewBy: Source)
    healing: table(dataType: Healing, fightIDs: [$fight], viewBy: Source)
    dispelEvents: events(dataType: Dispels, fightIDs: [$fight], limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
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


def _extract_metrics(report: dict, player_id: int, duration_ms: int) -> dict:
    """Extract role-specific metrics from WCL report data."""
    result = {}
    duration_s = duration_ms / 1000 if duration_ms > 0 else 1

    # Damage taken metrics
    damage_taken = report.get("damageTaken") or {}
    dt_entries = (damage_taken.get("data") or {}).get("entries") or []
    for entry in dt_entries:
        if entry.get("sourceID") == player_id:
            total_taken = entry.get("total", {}).get("damageTaken", {}).get("damage")
            if isinstance(total_taken, (int, float)) and total_taken >= 0:
                result["damage_taken_per_s"] = round(total_taken / duration_s, 2)
            break

    # Healing metrics (HPS and overhealing)
    healing = report.get("healing") or {}
    h_entries = (healing.get("data") or {}).get("entries") or []
    total_healing = 0
    total_overheal = 0
    for entry in h_entries:
        if entry.get("sourceID") == player_id:
            total_healing += entry.get("total", {}).get("amount", {}).get("healing") or 0
            total_overheal += entry.get("overheal") or 0
    if total_healing > 0:
        result["hps"] = round(total_healing / duration_s, 2)
        overheal_pct = round(100 * total_overheal / total_healing, 1) if total_healing > 0 else None
        if overheal_pct is not None:
            result["overhealing_pct"] = overheal_pct

    # Dispels
    dispels = report.get("dispelEvents") or {}
    d_data = dispels.get("data") or []
    if not dispels.get("nextPageTimestamp") and isinstance(d_data, list):
        dispel_count = sum(1 for e in d_data if e.get("type") == "dispel" and e.get("sourceID") == player_id)
        result["dispels"] = dispel_count

    return result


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
    duration_ms = end - start
    result = {"code": rank["report"]["code"], "fight": fight["id"], "spec": rank.get("spec"),
              "duration": duration_ms, "casts": casts}
    # Extract role-specific metrics
    metrics = _extract_metrics(report, matches[0], duration_ms)
    result.update(metrics)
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


async def ranked_peers(service: Any, boss: int, difficulty: int, size: int, player_class: str, metric: str) -> list:
    if metric not in ("dps", "hps"):
        raise ValueError("Unknown metric")
    key = f"{service.cache_prefix}rotation:v2:{boss}:{difficulty}:{size}:{player_class}:{metric}"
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
