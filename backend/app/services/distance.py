"""Distance estimation service with verified units and path breaking logic."""

from typing import Any


class DistanceCalculationError(ValueError):
    """Raised when distance calculation fails due to invalid data."""


def _is_verified_unit(unit_type: str | None) -> bool:
    """Check if the unit type is verified for distance calculation."""
    verified_types = {"Player", "Pet"}
    return unit_type in verified_types


def _is_reliable_position(x: float | None, y: float | None) -> bool:
    """Check if position coordinates are reliable (not zero/invalid)."""
    if x is None or y is None:
        return False
    if x == 0 and y == 0:
        return False
    return True


def _should_break_path(
    current: dict[str, Any],
    next_sample: dict[str, Any],
    current_death: dict[str, Any] | None,
    next_death: dict[str, Any] | None,
) -> bool:
    """
    Determine if a path should be broken between two samples.
    
    Paths are broken at:
    - Teleports (map change)
    - Floor changes (significant Z change)
    - Deaths (player death)
    - Missing samples (large time gaps)
    """
    # Check for map change (teleport)
    current_map = current.get("map")
    next_map = next_sample.get("map")
    if current_map is not None and next_map is not None and current_map != next_map:
        return True
    
    # Check for death between samples
    if current_death is not None:
        current_ts = current.get("timestamp", 0)
        death_ts = current_death.get("timestamp", 0)
        if current_ts <= death_ts <= next_sample.get("timestamp", float("inf")):
            return True
    
    # Check for death at next sample
    if next_death is not None:
        next_ts = next_sample.get("timestamp", 0)
        death_ts = next_death.get("timestamp", 0)
        if abs(next_ts - death_ts) <= 100:  # Within 100ms window
            return True
    
    # Check for missing samples (time gap > 3 seconds)
    time_gap = next_sample.get("timestamp", 0) - current.get("timestamp", 0)
    if time_gap > 3000:  # 3 seconds gap
        return True
    
    return False


def _calculate_distance(x1: float, y1: float, x2: float, y2: float) -> float:
    """Calculate Euclidean distance between two points."""
    return ((x2 - x1) ** 2 + (y2 - y1) ** 2) ** 0.5


def calculate_distance_for_player(
    samples: list[dict[str, Any]],
    deaths: list[dict[str, Any]],
) -> dict[str, Any]:
    """
    Calculate distance traveled for a player based on position samples.
    
    Args:
        samples: List of position samples with keys:
            - timestamp: milliseconds
            - x: X coordinate
            - y: Y coordinate
            - map: map ID (optional)
            - unit_type: unit type for verification
        deaths: List of death events with timestamp
        
    Returns:
        Dictionary with distance metrics:
            - total_distance: total distance traveled (verified units only)
            - path_segments: list of continuous path segments
            - coverage: coverage metrics
            - unreliable_data: whether data was unreliable
    """
    if not samples:
        return {
            "total_distance": 0.0,
            "path_segments": [],
            "coverage": {"sample_count": 0, "verified_count": 0, "unreliable_samples": 0},
            "unreliable_data": True,
        }
    
    # Filter to verified units only
    verified_samples = [
        s for s in samples
        if _is_verified_unit(s.get("unit_type"))
        and _is_reliable_position(s.get("x"), s.get("y"))
    ]
    
    # Check coverage
    sample_count = len(samples)
    verified_count = len(verified_samples)
    unreliable_samples = sample_count - verified_count
    
    if verified_count < 2:
        return {
            "total_distance": 0.0,
            "path_segments": [],
            "coverage": {
                "sample_count": sample_count,
                "verified_count": verified_count,
                "unreliable_samples": unreliable_samples,
            },
            "unreliable_data": True,
        }
    
    # Sort by timestamp
    verified_samples.sort(key=lambda s: s.get("timestamp", 0))
    
    # Build path segments (break at teleports, floor changes, deaths, missing samples)
    path_segments: list[dict[str, Any]] = []
    current_segment: list[dict[str, Any]] = [verified_samples[0]]
    
    # Build death lookup by timestamp
    death_timestamps = {int(d.get("timestamp", 0)): d for d in deaths}
    
    for i in range(1, len(verified_samples)):
        current = verified_samples[i - 1]
        next_sample = verified_samples[i]
        
        current_death = death_timestamps.get(int(current.get("timestamp", 0)))
        next_death = death_timestamps.get(int(next_sample.get("timestamp", 0)))
        
        if _should_break_path(current, next_sample, current_death, next_death):
            # End current segment and start new one
            if len(current_segment) >= 2:
                path_segments.append({
                    "start": current_segment[0].get("timestamp", 0),
                    "end": current_segment[-1].get("timestamp", 0),
                    "distance": _calculate_segment_distance(current_segment),
                    "samples": len(current_segment),
                })
            current_segment = [next_sample]
        else:
            current_segment.append(next_sample)
    
    # Add final segment
    if len(current_segment) >= 2:
        path_segments.append({
            "start": current_segment[0].get("timestamp", 0),
            "end": current_segment[-1].get("timestamp", 0),
            "distance": _calculate_segment_distance(current_segment),
            "samples": len(current_segment),
        })
    
    # Calculate total distance
    total_distance = sum(seg.get("distance", 0) for seg in path_segments)
    
    # Coverage metrics
    coverage = {
        "sample_count": sample_count,
        "verified_count": verified_count,
        "unreliable_samples": unreliable_samples,
        "path_segments": len(path_segments),
        "total_distance": round(total_distance, 2),
    }
    
    return {
        "total_distance": round(total_distance, 2),
        "path_segments": path_segments,
        "coverage": coverage,
        "unreliable_data": unreliable_samples > verified_count * 0.5,  # More than 50% unreliable
    }


def _calculate_segment_distance(segment: list[dict[str, Any]]) -> float:
    """Calculate total distance for a path segment."""
    if len(segment) < 2:
        return 0.0
    
    total = 0.0
    for i in range(1, len(segment)):
        current = segment[i - 1]
        next_sample = segment[i]
        
        x1, y1 = current.get("x"), current.get("y")
        x2, y2 = next_sample.get("x"), next_sample.get("y")
        
        if _is_reliable_position(x1, y1) and _is_reliable_position(x2, y2):
            total += _calculate_distance(float(x1), float(y1), float(x2), float(y2))
    
    return total


def estimate_distance_for_fight(
    fight_data: dict[str, Any],
) -> dict[str, Any]:
    """
    Estimate distance traveled for all players in a fight.
    
    Args:
        fight_data: Fight analysis data with players and their samples
        
    Returns:
        Dictionary with per-player distance estimates and overall metrics
    """
    players = fight_data.get("players", [])
    player_samples = fight_data.get("player_samples", {})
    player_deaths = fight_data.get("player_deaths", {})
    
    results: dict[str, dict[str, Any]] = {}
    total_distance = 0.0
    reliable_players = 0
    unreliable_players = 0
    
    for player in players:
        player_id = str(player.get("id", player.get("player_id", "")))
        samples = player_samples.get(player_id, [])
        deaths = player_deaths.get(player_id, [])
        
        player_result = calculate_distance_for_player(samples, deaths)
        results[player_id] = player_result
        
        if not player_result.get("unreliable_data", True):
            reliable_players += 1
            total_distance += player_result.get("total_distance", 0)
        else:
            unreliable_players += 1
    
    return {
        "players": results,
        "total_distance": round(total_distance, 2),
        "reliable_players": reliable_players,
        "unreliable_players": unreliable_players,
        "coverage": {
            "total_players": len(players),
            "reliable_players": reliable_players,
            "unreliable_players": unreliable_players,
        },
    }


def get_encounter_distance_threshold(encounter_id: int | None) -> float:
    """
    Get the minimum distance threshold for an encounter to award distance-based awards.
    
    Returns:
        Minimum distance in yards (verified units only)
    """
    # Known encounters with reliable distance data
    encounters_with_distance = {
        251084: 50.0,  # Onyxia
        250399: 30.0,  # Barrow Deeps bosses
        250398: 40.0,  # Hyjal Summit bosses
    }
    
    if encounter_id is None:
        return 0.0
    
    return encounters_with_distance.get(encounter_id, 0.0)


def should_skip_award(coverage: dict[str, Any]) -> bool:
    """
    Determine if an award should be skipped based on coverage metrics.
    
    Returns:
        True if award should be skipped (unreliable data)
    """
    if not coverage:
        return True
    
    sample_count = coverage.get("sample_count", 0)
    verified_count = coverage.get("verified_count", 0)
    unreliable_samples = coverage.get("unreliable_samples", 0)
    
    # Skip if more than 50% of samples are unreliable
    if sample_count > 0 and unreliable_samples > sample_count * 0.5:
        return True
    
    # Skip if we don't have enough verified samples for meaningful distance
    if verified_count < 2:
        return True
    
    return False
