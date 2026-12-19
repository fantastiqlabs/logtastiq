"""Warrior cast resources from the replay stream."""
from math import isfinite
from typing import Any


def rage_sample(resources: list, spell: str, actor: int, at: int) -> dict[str, Any] | None:
    """Express both values as percentages of capacity, independent of log scaling."""
    rows = [r for r in resources if isinstance(r, dict) and type(r.get("type")) is int and r["type"] == 1]
    if len(rows) != 1:
        return None
    row = rows[0]
    cap = row.get("max")
    if type(cap) not in (int, float) or not isfinite(cap) or cap <= 0:
        return None

    def percent(value: Any) -> float | None:
        if type(value) in (int, float) and 0 <= value <= cap:
            return round(value / cap * 100, 1)
        return None

    amount, cost = percent(row.get("amount")), percent(row.get("cost"))
    if amount is None and cost is None:
        return None
    return {"id": str(actor), "at": at, "spell": spell, "percent": amount, "cost": cost}
