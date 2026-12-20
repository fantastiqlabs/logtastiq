"""Time targeted by a boss in WCL's Threat table, independent of player role."""
from collections import defaultdict
from math import isfinite

QUERY = """
query BossTargets($code: String!, $fight: Int!, $start: Float!, $end: Float!, $first: Boolean!) {
  reportData { report(code: $code) {
    focus: table(dataType: Threat, fightIDs: [$fight]) @include(if: $first)
    hits: events(dataType: DamageTaken, fightIDs: [$fight], startTime: $start, endTime: $end,
      limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
  } }
}
"""


def _number(value: object) -> bool:
    return type(value) in (int, float) and isfinite(value)


def summarize(fight: dict, threat: list, hits: list | None) -> list[dict]:
    start, end = fight["start_time_ms"], fight["end_time_ms"]
    roster = set(fight["friendly_players"])
    groups = defaultdict(list)
    for player in threat:
        pid = player.get("id")
        if pid not in roster:
            continue
        for target in player.get("targets") or []:
            if target.get("type") != "Boss":
                continue
            bands = target.get("bands")
            if not isinstance(bands, list):
                raise ValueError("Missing boss target intervals")
            for band in bands:
                left, right = band.get("startTime"), band.get("endTime")
                if not (_number(left) and _number(right) and start <= left <= right <= end):
                    raise ValueError("Invalid boss target interval")
                if left < right:
                    groups[pid].append((left, right, target.get("name") or "Boss"))

    incoming = defaultdict(list)
    invalid = set()
    for event in hits or []:
        pid = event.get("targetID")
        if pid not in groups or event.get("type") != "damage":
            continue
        at, amount = event.get("timestamp"), event.get("amount")
        if not _number(at) or not _number(amount) or amount < 0:
            invalid.add(pid)
        elif start <= at < end:
            incoming[pid].append((at, amount))

    rows = []
    for pid, windows in groups.items():
        merged: list[tuple[float, float]] = []
        windows.sort()
        for left, right, _ in windows:
            if merged and left <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(right, merged[-1][1]))
            else:
                merged.append((left, right))
        damage = None
        if hits is not None and pid not in invalid:
            damage = sum(amount for at, amount in incoming[pid] if any(a <= at < b for a, b in merged))
        rows.append({
            "id": pid, "activeMs": sum(b - a for a, b in merged), "damage": damage,
            "windows": [{"boss": boss, "start": a - start, "end": b - start} for a, b, boss in windows],
        })
    return sorted(rows, key=lambda r: (-r["activeMs"], r["id"]))
