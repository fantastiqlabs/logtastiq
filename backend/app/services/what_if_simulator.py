"""Independent alternatives for one kill or one between-pull interval."""

from math import isfinite
from typing import Any


def simulate(
    baseline_dps: float,
    duration_seconds: float,
    references: dict[str, float],
    percentile: float,
    reset_seconds: float | None,
    reset_target: float | None,
) -> dict[str, Any]:
    # One value per other report. Never stack player, death or debuff gains
    # on top of a raid-wide target that could already include them.
    values = sorted(dps for dps in references.values() if isfinite(dps) and dps > 0)
    result: dict[str, Any] = {"combat": None, "reset_saved_seconds": None}
    if reset_seconds is not None and reset_target is not None and 0 <= reset_target < reset_seconds:
        result["reset_saved_seconds"] = reset_seconds - reset_target

    if baseline_dps <= 0 or duration_seconds <= 0 or len(values) < 3:
        return result

    # Linear interpolation between adjacent ordered kills.
    index = (percentile / 100) * (len(values) - 1)
    left = int(index)
    right = min(left + 1, len(values) - 1)
    target = values[left] + (index - left) * (values[right] - values[left])
    gain = max(0.0, target - baseline_dps)
    result["combat"] = {
        "target_dps": target,
        "gain_dps": gain,
        "saved_seconds": duration_seconds * (gain / target),
        "low": values[0],
        "high": values[-1],
        "count": len(values),
    }
    return result
