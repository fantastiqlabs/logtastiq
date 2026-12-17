"""Compact pull evidence. Never infer causality or avoidability from a hit."""
from collections import Counter


def evidence(fight, raw, pages):
    roster = set(fight["friendly_players"])
    names = {a["gameID"]: a["name"] for a in raw["masterData"].get("abilities", [])}
    hits, healing, first = Counter(), Counter(), {}
    urgent, curses = Counter(), Counter()
    for stream in ("hits", "heals", "outgoing", "effects"):
        for event in pages.get(stream, []):
            at = int(event["timestamp"] - fight["start_time_ms"])
            if not 0 <= at <= fight["duration_ms"]:
                continue
            source, target = event.get("sourceID"), event.get("targetID")
            spell = event.get("abilityGameID")
            name = names.get(spell) or f"Ability {spell}"
            kind = event.get("type")
            if stream == "effects" and kind == "applydebuff" and source in roster and name.startswith("Curse of "):
                curses[str(source)] += 1
            amount = event.get("amount") or 0
            if amount <= 0:
                continue
            if stream == "hits" and target in roster and kind == "damage":
                hits[at // 1000, str(target), name] += amount
            elif stream == "outgoing" and source in roster and target not in roster and kind == "damage":
                first[str(source)] = min(at, first.get(str(source), at))
            elif stream == "heals" and target in roster and kind == "heal":
                healing[at // 1000, str(target)] += amount
                hp, cap = event.get("hitPoints"), event.get("maxHitPoints")
                if (source in roster and source != target and event.get("resourceActor") == 2
                        and hp and cap and 0 < hp <= cap * 0.25):
                    urgent[str(source)] += 1
    return {"hits": [[*key, value] for key, value in hits.items()],
            "healing": [[*key, value] for key, value in healing.items()],
            "first": first, "urgent": dict(urgent), "curses": dict(curses)}
