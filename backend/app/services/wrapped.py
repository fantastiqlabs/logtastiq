from math import isfinite
from typing import Any


def summarize_wrapped(fights: list[dict[str, Any]]) -> dict[str, Any]:
    """Use only boss metadata from the normalized report, never roster or report identifiers."""
    groups: dict[tuple[int, int | None], list[dict[str, Any]]] = {}
    excluded = 0
    for fight in fights:
        if fight["encounter_id"] <= 0:
            continue
        duration = fight["end_time_ms"] - fight["start_time_ms"]
        if not isinstance(fight["kill"], bool) or not isfinite(duration) or duration <= 0:
            excluded += 1
            continue
        key = (fight["encounter_id"], fight.get("difficulty"))
        groups.setdefault(key, []).append({
            "id": fight["fight_id"], "boss": fight["name"], "kill": fight["kill"], "ms": duration,
        })

    bosses = []
    for (_, difficulty), attempts in groups.items():
        wins = [a for a in attempts if a["kill"]]
        fastest = min((a["ms"] for a in wins), default=None)
        bosses.append({
            "boss": attempts[0]["boss"], "difficulty": difficulty,
            "pulls": len(attempts), "kills": len(wins),
            "fastest_ms": fastest, "fastest_ids": [a["id"] for a in wins if a["ms"] == fastest],
        })

    pulls = [a for attempts in groups.values() for a in attempts]
    kills = sum(b["kills"] for b in bosses)
    longest = max((a["ms"] for a in pulls), default=None)
    return {
        "pulls": len(pulls), "kills": kills, "wipes": len(pulls) - kills, "excluded": excluded,
        "bosses": bosses, "marathon_ms": longest,
        "marathon_ids": [a["id"] for a in pulls if a["ms"] == longest],
    }
