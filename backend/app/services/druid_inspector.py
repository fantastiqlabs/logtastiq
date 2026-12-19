"""Keep explicit mana gains separate from inferred changes between casts."""
from typing import Any


def mana_gains(fight: dict, raw: dict, rows: list, incomplete: list[str]) -> dict[str, Any]:
    metadata = raw.get("masterData") or {}
    druids = {a["id"] for a in metadata.get("actors") or []
              if a.get("type") == "Player" and a.get("subType") == "Druid"
              and a.get("id") in fight["friendly_players"]}
    names = {a["gameID"]: a["name"] for a in metadata.get("abilities") or []}
    gains = []
    for row in rows:
        if not isinstance(row, dict) or row.get("type") != "energize":
            continue
        target, resource = row.get("targetID"), row.get("resourceChangeType")
        if type(target) is not int or target not in druids or type(resource) is not int or resource != 0:
            continue
        stamp, spell, amount = row.get("timestamp"), row.get("abilityGameID"), row.get("resourceChange")
        if type(spell) is not int or spell <= 0 or type(stamp) not in (int, float):
            continue
        at = stamp - fight["start_time_ms"]
        if not 0 <= at <= fight["duration_ms"] or type(amount) not in (int, float) or not 0 < amount < float("inf"):
            continue
        gains.append(dict(id=str(target), at=at, spell=spell, name=names.get(spell), amount=amount))
    return {"gains": gains, "incomplete": incomplete}
