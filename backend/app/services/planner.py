"""Extra event streams fetched only for raid planning."""
from typing import Any

STREAMS = {
    "enemy": "Casts, hostilityType: Enemies",
    "interrupts": "Interrupts",
    "dispels": "Dispels",
    "hits": "DamageTaken",
    "heals": "Healing",
    "stacks": "Debuffs, hostilityType: Enemies",
}

ASSIGNMENT_STREAMS = {
    "interrupts": "Interrupts",
    "dispels": "Dispels",
    "deaths": "Deaths",
    "combatantInfo": "CombatantInfo",
}


def accumulate(buckets: dict, at: int, kind: str, actor: str, target: str, name: str, amount: int) -> None:
    # Retain healer attribution and combine all incoming damage for the recipient.
    key = (int(at // 3000) * 3000, kind, actor if kind == "heal" else "", target, name)
    buckets[key] = buckets.get(key, 0) + max(0, amount)


def totals(buckets: dict) -> list:
    return [[*key, "Healing" if key[1] == "heal" else "Incoming damage", value]
            for key, value in buckets.items() if value]


def normalize_plan(fight: dict, raw: dict, pages: dict, incomplete: list[str]) -> dict[str, Any]:
    metadata = raw.get("masterData") or {}
    actors = {a["id"]: a["name"] for a in metadata.get("actors") or []}
    names = {a["gameID"]: a["name"] for a in metadata.get("abilities") or []}
    players = set(fight["friendly_players"])
    events, buckets = [], {}
    for stream, records in pages.items():
        for event in records:
            kind = event.get("type")
            at = event.get("timestamp", -1) - fight["start_time_ms"]
            if not 0 <= at <= fight["duration_ms"]:
                continue
            actor, target = event.get("sourceID"), event.get("targetID")
            spell = event.get("abilityGameID")
            if stream in ("hits", "heals"):
                if target in players and kind in ("damage", "heal"):
                    accumulate(buckets, at, kind, str(actor), str(target), actors.get(target, "?"), event.get("amount") or 0)
                continue
            if stream == "enemy":
                if kind not in ("cast", "begincast") or actor in players:
                    continue
                kind = "completed" if kind == "cast" else "started"
                target = actor
            elif stream == "stacks":
                if kind not in ("applydebuffstack", "removedebuffstack"):
                    continue
                kind = "stack"
            elif kind in ("dispel", "interrupt") and actor in players:
                spell = event.get("extraAbilityGameID") or spell
            else:
                continue
            events.append([at, kind, str(actor), str(target), actors.get(target, "?"),
                           names.get(spell, f"Ability {spell}"), event.get("stack")])
    return {"events": sorted(events + totals(buckets), key=lambda e: e[0]), "incomplete": incomplete}
