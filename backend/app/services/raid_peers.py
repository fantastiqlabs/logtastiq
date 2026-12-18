"""Find nearby kill times without assuming page one represents progression raids."""
from collections import Counter
from typing import Any

QUERY = """
query RaidPeers($boss: Int!, $difficulty: Int!, $size: Int!, $page: Int!) {
  worldData { encounter(id: $boss) {
    fightRankings(difficulty: $difficulty, size: $size, metric: speed, page: $page, includeOtherPlayers: true)
  } }
}
"""
# Maximum fraction saved and minimum class-count overlap.
MATCHES = {"strict": (0.05, 0.90), "balanced": (0.10, 0.80), "broad": (0.20, 0.70)}


OPEN_MATCHES = {"close", "open", "flexible"}


async def speed_rows(client: Any, fight: dict, size: int, classes: dict, strictness: str, fastest: bool) -> list:
    target = fight["duration_ms"]
    relaxed = strictness in OPEN_MATCHES
    if not fastest and not relaxed and (not classes or target <= 0):
        return []
    max_gain, min_overlap = MATCHES.get(strictness, (0, 0))
    parameters = {"boss": fight["encounter_id"], "difficulty": fight["difficulty"], "size": size}
    # WCL supports pages 1 to 20. Bisect towards a modest improvement, retaining
    # matching rows from every probe, including the closest adjacent pages.
    low, high = 1, 20
    page = 1
    scored = []
    goal = target * (1 - max_gain / 2)
    while low <= high:
        response = await client.query(QUERY, {**parameters, "page": page})
        encounter = (response.get("worldData") or {}).get("encounter") or {}
        listing = encounter.get("fightRankings") or {}
        rows = listing.get("rankings") or []
        if fastest:
            return rows
        for row in rows:
            duration = row.get("duration")
            if not isinstance(duration, (int, float)) or duration <= 0:
                continue
            if relaxed:
                if strictness != "close" or abs(duration - target) <= target * 0.25:
                    scored.append((abs(target - duration), 0, row))
                continue
            if not target * (1 - max_gain) <= duration < target:
                continue
            counts = Counter(a.get("class") for a in row.get("allCharacters") or [])
            if counts and sum(counts.values()) != sum(classes.values()):
                continue
            overlap = sum(min(counts[name], count) for name, count in classes.items()) / sum(classes.values())
            if counts and overlap < min_overlap:
                continue
            scored.append((1 - overlap, abs(goal - duration), row))
        if not rows or (rows[-1].get("duration") or 0) >= goal:
            high = page - 1
        elif not listing.get("hasMorePages"):
            break
        else:
            low = page + 1
        page = (low + high) // 2
    return [r for _, _, r in sorted(scored, key=lambda item: item[:2])]
