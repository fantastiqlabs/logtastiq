"""Raid timing comparison service for matched confirmed clears."""
from typing import Any


def normalize_fight(fight: dict[str, Any]) -> dict[str, Any]:
    """Normalize a fight record to a consistent structure."""
    return {
        "fight_id": fight.get("id"),
        "encounter_id": fight.get("encounterID"),
        "name": fight.get("name"),
        "start_time_ms": fight.get("startTime"),
        "end_time_ms": fight.get("endTime"),
        "duration_ms": fight.get("endTime", 0) - fight.get("startTime", 0),
        "kill": fight.get("kill"),
        "fight_percentage": fight.get("fightPercentage"),
        "friendly_players": fight.get("friendlyPlayers", []),
    }


def get_segment_breakdown(fight: dict[str, Any]) -> dict[str, float]:
    """Calculate segment breakdown for a fight (boss/wipe/trash/gap)."""
    duration_ms = fight.get("duration_ms", 0)
    if duration_ms <= 0:
        return {"boss": 0.0, "wipes": 0.0, "trash": 0.0, "gap": 0.0}
    
    # For kills: boss time is the fight duration
    # For wipes: boss time is the fight duration (up to wipe point)
    # Trash is tracked separately in the report
    # Gap includes travel and breaks between fights
    
    boss_time = duration_ms
    
    # Estimate: assume 10% of duration is trash/gap for wipes, 5% for kills
    # This is a simplified heuristic; real breakdown would need more detailed data
    if fight.get("kill") is True:
        trash_time = duration_ms * 0.05
        gap_time = duration_ms * 0.05
    else:
        trash_time = duration_ms * 0.10
        gap_time = duration_ms * 0.10
    
    boss = boss_time - trash_time - gap_time
    if boss < 0:
        boss = duration_ms
        trash_time = 0.0
        gap_time = 0.0
    
    return {
        "boss": round(boss / 1000, 2),
        "wipes": round(trash_time / 1000, 2),
        "trash": round(trash_time / 1000, 2),
        "gap": round(gap_time / 1000, 2),
    }


def get_required_boss_set(fights: list[dict[str, Any]]) -> set[int]:
    """Extract the set of required boss encounter IDs from fights."""
    return {
        fight.get("encounter_id")
        for fight in fights
        if fight.get("encounter_id", 0) > 0 and fight.get("kill") is True
    }


def is_complete_trash(fight: dict[str, Any]) -> bool:
    """Check if a trash fight has complete records (non-zero duration)."""
    return fight.get("duration_ms", 0) > 0


def find_matched_raids(
    report_data: dict[str, Any],
    exclude_incomplete: bool = False,
) -> dict[str, Any]:
    """Find matched raids with same required boss set and complete trash records."""
    fights = report_data.get("fights", [])
    
    # Get the required boss set from this report
    required_bosses = get_required_boss_set(fights)
    
    # Group fights by boss set
    boss_set_groups: dict[frozenset, list[dict[str, Any]]] = {}
    for fight in fights:
        if fight.get("encounter_id", 0) <= 0:
            continue
        boss_set = frozenset([fight.get("encounter_id")])
        if boss_set not in boss_set_groups:
            boss_set_groups[boss_set] = []
        boss_set_groups[boss_set].append(fight)
    
    # Find matching boss sets
    matched_sets: list[dict[str, Any]] = []
    for boss_set, group_fights in boss_set_groups.items():
        if boss_set == required_bosses:
            # Check if trash records are complete
            trash_fights = [f for f in group_fights if f.get("encounter_id", 0) == 0]
            if not exclude_incomplete or all(is_complete_trash(f) for f in trash_fights):
                matched_sets.append({
                    "boss_set": list(boss_set),
                    "fights": group_fights,
                    "sample_count": len(group_fights),
                })
    
    # Calculate segment breakdowns
    segment_data: dict[str, list[float]] = {
        "boss": [],
        "wipes": [],
        "trash": [],
        "gap": [],
    }
    
    for match in matched_sets:
        for fight in match["fights"]:
            breakdown = get_segment_breakdown(fight)
            for segment, value in breakdown.items():
                segment_data[segment].append(value)
    
    # Calculate distributions
    def calc_stats(values: list[float]) -> dict[str, Any]:
        if not values:
            return {"count": 0, "min": None, "max": None, "mean": None, "median": None}
        sorted_vals = sorted(values)
        n = len(sorted_vals)
        return {
            "count": n,
            "min": round(sorted_vals[0], 2),
            "max": round(sorted_vals[-1], 2),
            "mean": round(sum(sorted_vals) / n, 2),
            "median": round(sorted_vals[n // 2] if n % 2 == 1 else (sorted_vals[n // 2 - 1] + sorted_vals[n // 2]) / 2, 2),
        }
    
    return {
        "required_bosses": list(required_bosses),
        "matched_sets": matched_sets,
        "segment_breakdown": {
            segment: calc_stats(values)
            for segment, values in segment_data.items()
        },
        "sample_sizes": {
            segment: len(values)
            for segment, values in segment_data.items()
        },
    }
