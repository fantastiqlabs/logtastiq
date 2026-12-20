"""Compact playback events for a single encounter, requested only on demand."""
from typing import Any

from app.services.class_review import normalize_review
from app.services.distance import distance_summary
from app.services.planner import normalize_plan
from app.services.investigation import evidence
from app.services.warrior_mechanics import rage_sample
from app.services.support import support_evidence

STREAMS = ["casts", "deaths", "enemy", "interrupts", "dispels", "hits", "heals", "outgoing", "afflictions", "buffs", "effects"]


def _combo_values(resources: list[dict]) -> dict[str, int]:
    """Only report unambiguous, bounded combo point values from the caster."""
    points = [r for r in resources if type(r.get("type")) is int and r["type"] == 4]
    if len(points) != 1:
        return {}
    resource = points[0]
    cap = resource.get("max")
    if type(cap) is not int or cap <= 0:
        return {}
    return {k: resource[k] for k in ("amount", "cost")
            if type(resource.get(k)) is int and 0 <= resource[k] <= cap}


def normalize_practice(fight: dict, raw: dict, pages: dict, incomplete: list[str]) -> dict[str, Any]:
    review = normalize_review(fight, raw, {k: pages.get(k, []) for k in ("casts", "deaths")}, incomplete)
    plan = normalize_plan(fight, raw, {k: v for k, v in pages.items() if k not in ("outgoing", "casts", "deaths", "afflictions", "buffs", "effects")}, incomplete)
    names = {a["id"]: a["name"] for a in raw["masterData"]["actors"]}
    players = {int(p["id"]) for p in review["players"]}
    buckets: dict[tuple, int] = {}
    samples = []
    warriors = {int(p["id"]) for p in review["players"] if p["className"] == "Warrior"}
    spells = {a["gameID"]: a["name"] for a in raw["masterData"].get("abilities") or []}
    rage = []
    rogues = {int(p["id"]) for p in review["players"] if p["className"] == "Rogue"}
    combo = []
    for stream in ("casts", "outgoing", "heals"):
        for row in pages.get(stream, []):
            actor, target = row.get("sourceID"), row.get("targetID")
            at = row.get("timestamp", -1) - fight["start_time_ms"]
            if actor not in players or not 0 <= at <= fight["duration_ms"]:
                continue
            if stream == "casts" and row.get("resourceActor") == 1 and row.get("type") == "cast":
                resources = [r for r in row.get("classResources") or [] if isinstance(r, dict)]
                if actor in warriors or actor in rogues:
                    spell = spells.get(row.get("abilityGameID")) or row.get("abilityName") or "Unknown cast"
                if actor in rogues:
                    values = _combo_values(resources)
                    if values:
                        combo.append(dict(id=str(actor), at=at, spell=spell, **values))
                if actor in warriors:
                    sample = rage_sample(resources, spell, actor, at)
                    if sample:
                        rage.append(sample)
                mana = next((r for r in resources if r.get("type") == 0
                             and (r.get("max") or 0) > 0 and isinstance(r.get("amount"), (int, float))), None)
                metadata = {key: row[field] for key, field in (("floor", "floorID"), ("teleport", "teleport")) if field in row}
                samples.append({**metadata, "id": str(actor), "at": at, "x": row.get("x"), "y": row.get("y"),
                                "map": row.get("mapID"), "mana": round(100 * mana["amount"] / mana["max"]) if mana else None})
            elif stream == "outgoing" and row.get("type") == "damage" and target not in players:
                key = (at // 3000 * 3000, "output", str(actor), str(target), names.get(target, "Unknown"), "Damage dealt")
                buckets[key] = buckets.get(key, 0) + max(0, row.get("amount") or 0)
            elif stream == "heals" and row.get("type") == "heal" and target in players and row.get("overheal") is not None:
                key = (at // 3000 * 3000, "overheal", str(actor), str(target), names.get(target, "?"), "Overhealing")
                buckets[key] = buckets.get(key, 0) + max(0, row["overheal"])
    events = [e for e in review["events"] if e[1] in ("cast", "death")] + plan["events"]
    events.extend([*key, value] for key, value in buckets.items())
    distance = distance_summary(samples, review, fight["duration_ms"])
    return {**review, "distance": distance, "evidence": evidence(fight, raw, pages), "support": support_evidence(fight, raw, pages), "events": sorted(events, key=lambda e: e[0]), "samples": samples, "rage": rage, "combo": combo}
