"""Conservative, pull-scoped estimates from replay cast positions."""
from collections import defaultdict
from math import hypot, isfinite
from typing import Any

# (map ID, floor ID) -> yards per coordinate unit. Require independent
# calibration before adding entries. Current Forever samples report map 0.
VERIFIED_SCALES: dict[tuple[int, int], float] = {}
MAX_GAP_MS = 2000
MAX_YARDS_PER_SECOND = 10
MIN_COVERAGE = 0.9


def _valid_position(row: dict) -> bool:
    x, y = row.get("x"), row.get("y")
    return (all(type(v) in (int, float) and isfinite(v) for v in (x, y))
            and (x != 0 or y != 0))


def _scale(row: dict) -> float | None:
    region, floor = row.get("map"), row.get("floor")
    if type(region) is not int or region <= 0 or type(floor) is not int or floor < 0:
        return None
    scale = VERIFIED_SCALES.get((region, floor))
    return scale if scale and isfinite(scale) and scale > 0 else None


def _estimate(rows: list[dict], deaths: set[int], duration: int, complete: bool) -> dict:
    # Conflicting simultaneous casts cannot establish a unique endpoint.
    points: dict[int, dict | None] = {}
    for row in rows:
        at = row["at"]
        points[at] = None if at in points and points[at] != row else row
    covered = positions = calibrated = 0
    yards = 0.0
    previous = None
    for at, row in sorted(points.items()):
        if not row or not _valid_position(row):
            previous = None
            continue
        positions += 1
        scale = _scale(row)
        if not scale:
            previous = None
            continue
        calibrated += 1
        if previous and not row.get("teleport") and (row["map"], row["floor"]) == (previous["map"], previous["floor"]):
            start = previous["at"]
            elapsed = at - start
            if elapsed <= MAX_GAP_MS and not any(start <= death <= at for death in deaths):
                step = hypot(row["x"] - previous["x"], row["y"] - previous["y"]) * scale
                if step <= MAX_YARDS_PER_SECOND * elapsed / 1000:
                    covered += elapsed
                    yards += step
                    row["linkedFrom"] = start
        previous = row
    coverage = covered / duration if duration > 0 else 0
    reliable = complete and coverage >= MIN_COVERAGE
    return dict(positions=positions, calibrated=calibrated, coveredMs=covered,
                yards=round(yards, 1) if reliable else None)


def distance_summary(samples: list[dict], review: dict, duration: int) -> dict[str, Any]:
    """Mark accepted trail edges on fresh samples and require coverage for the entire roster."""
    by_player = defaultdict(list)
    deaths = defaultdict(set)
    for row in samples:
        if 0 <= row["at"] <= duration:
            by_player[row["id"]].append(row)
    for at, kind, _, target, *_ in review["events"]:
        if kind == "death":
            deaths[target.split(".")[0]].add(at)
    complete = not {"casts", "deaths"}.intersection(review["incomplete"])
    players = {p["id"]: _estimate(by_player[p["id"]], deaths[p["id"]], duration, complete)
               for p in review["players"]}
    values = [p["yards"] for p in players.values()]
    best = max(values) if len(values) >= 2 and None not in values else None
    winners = [key for key, p in players.items() if best and p["yards"] == best]
    return dict(players=players, winners=winners, durationMs=duration, complete=complete)
