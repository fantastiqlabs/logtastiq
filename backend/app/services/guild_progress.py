"""Normalize one cached fight. Saved group histories stay in the browser."""
from collections import Counter
from math import isfinite
from typing import Any


def measured(value: Any) -> bool:
    return type(value) in (int, float) and isfinite(value) and value >= 0


def metrics(analysis: dict[str, Any]) -> dict[str, Any]:
    fight = analysis["fight"]
    duration = fight["end_time_ms"] - fight["start_time_ms"]
    if duration <= 0:
        return {}
    roster = set(fight.get("friendly_players") or [])
    tables = analysis.get("tables") or {}

    def rates(key: str) -> dict[int, float]:
        data = (tables.get(key) or {}).get("data") or {}
        entries = data.get("entries") or []
        counts = Counter(e.get("id") for e in entries)
        return {e["id"]: e["total"] * 1000 / duration for e in entries
                if e.get("id") in roster and counts[e["id"]] == 1 and measured(e.get("total"))}

    damage, healing = rates("damage"), rates("healing")
    details = ((analysis.get("player_details") or {}).get("data") or {}).get("playerDetails") or {}
    members = [(role, p) for group, role in (("dps", "DPS"), ("healers", "Healer"), ("tanks", "Tank"))
               for p in details.get(group) or [] if p.get("id") in roster]
    counts = Counter(p["id"] for _, p in members)
    result = {}
    for role, p in members:
        pid = p["id"]
        specs = p.get("specs") or []
        spec = specs[0].get("spec") if len(specs) == 1 else None
        if counts[pid] != 1 or not spec or spec == "Unknown":
            continue
        if not all(p.get(k) for k in ("region", "server", "guid")):
            continue
        potion = p.get("potionUse")
        result[str(pid)] = {
            "identity": f"{p['region']}:{p['server']}:{p['guid']}", "spec": spec, "role": role,
            "dps": damage.get(pid), "hps": healing.get(pid),
            "potion": potion > 0 if measured(potion) else None,
        }
    return result
