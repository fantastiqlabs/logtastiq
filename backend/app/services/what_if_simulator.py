"""What-if simulator for DPS percentile scenarios.

This module calculates estimated raid outcome changes based on user-defined
DPS percentile targets, separating combat DPS from minutes saved.
"""

from typing import Any


def calculate_dps_scenario(
    baseline_dps: float,
    baseline_duration_ms: int,
    target_percentile: float,
    reference_dps_values: list[float],
    current_fight_percentage: float | None = None,
) -> dict[str, Any]:
    """Calculate estimated raid outcome changes for a DPS percentile scenario.

    Args:
        baseline_dps: Current DPS from the selected pull.
        baseline_duration_ms: Duration of the selected pull in milliseconds.
        target_percentile: Target DPS percentile (0-100).
        reference_dps_values: List of DPS values from reference reports.
        current_fight_percentage: Current fight percentage if applicable.

    Returns:
        Dictionary with scenario analysis including:
        - estimated_dps: Projected DPS at target percentile
        - estimated_duration_seconds: Projected duration in seconds
        - time_saved_seconds: Estimated time saved
        - dps_increase: Absolute DPS increase
        - dps_increase_percent: Percentage DPS increase
        - scenario_status: 'achievable', 'challenging', or 'not_achievable'
        - uncertainty_notes: List of notes about calculation assumptions
    """
    if not reference_dps_values:
        return {
            "status": "unavailable",
            "reason": "No reference DPS data available",
            "uncertainty_notes": [],
        }

    # Sort reference DPS values for percentile calculation
    sorted_dps = sorted(reference_dps_values)

    # Calculate the DPS at the target percentile using linear interpolation
    target_dps = _percentile_value(sorted_dps, target_percentile)

    # Calculate estimated duration based on DPS change
    # If DPS increases, duration decreases proportionally (same work)
    # If DPS decreases, duration increases proportionally
    if baseline_dps > 0 and target_dps > 0:
        duration_seconds = baseline_duration_ms / 1000
        estimated_duration_seconds = duration_seconds * (baseline_dps / target_dps)
        time_saved_seconds = duration_seconds - estimated_duration_seconds
    else:
        estimated_duration_seconds = baseline_duration_ms / 1000
        time_saved_seconds = 0.0

    dps_increase = target_dps - baseline_dps
    dps_increase_percent = (dps_increase / baseline_dps * 100) if baseline_dps > 0 else 0.0

    # Determine scenario status
    if target_dps <= baseline_dps:
        scenario_status = "not_achievable"
    elif current_fight_percentage is not None and current_fight_percentage >= 99.0:
        scenario_status = "not_achievable"  # Already at kill
    else:
        scenario_status = "achievable"

    # Generate uncertainty notes
    uncertainty_notes = _generate_uncertainty_notes(
        baseline_dps, target_dps, reference_dps_values, time_saved_seconds
    )

    return {
        "status": "available",
        "baseline_dps": round(baseline_dps, 2),
        "baseline_duration_seconds": round(baseline_duration_ms / 1000, 2),
        "target_percentile": target_percentile,
        "estimated_dps": round(target_dps, 2),
        "estimated_duration_seconds": round(estimated_duration_seconds, 2),
        "time_saved_seconds": round(time_saved_seconds, 2),
        "dps_increase": round(dps_increase, 2),
        "dps_increase_percent": round(dps_increase_percent, 2),
        "scenario_status": scenario_status,
        "reference_count": len(reference_dps_values),
        "reference_dps_min": round(min(reference_dps_values), 2),
        "reference_dps_max": round(max(reference_dps_values), 2),
        "reference_dps_median": round(_median(reference_dps_values), 2),
        "uncertainty_notes": uncertainty_notes,
    }


def _percentile_value(sorted_values: list[float], percentile: float) -> float:
    """Calculate percentile value using linear interpolation.

    Args:
        sorted_values: Sorted list of values.
        percentile: Percentile to calculate (0-100).

    Returns:
        Interpolated value at the given percentile.
    """
    if not sorted_values:
        return 0.0

    n = len(sorted_values)
    if n == 1:
        return sorted_values[0]

    # Use linear interpolation (similar to numpy's percentile method)
    index = (percentile / 100.0) * (n - 1)
    lower_idx = int(index)
    upper_idx = min(lower_idx + 1, n - 1)
    fraction = index - lower_idx

    return sorted_values[lower_idx] + fraction * (sorted_values[upper_idx] - sorted_values[lower_idx])


def _median(values: list[float]) -> float:
    """Calculate median of a list of values."""
    if not values:
        return 0.0
    sorted_values = sorted(values)
    n = len(sorted_values)
    if n % 2 == 1:
        return sorted_values[n // 2]
    else:
        mid = n // 2
        return (sorted_values[mid - 1] + sorted_values[mid]) / 2


def _generate_uncertainty_notes(
    baseline_dps: float,
    target_dps: float,
    reference_dps_values: list[float],
    time_saved_seconds: float,
) -> list[str]:
    """Generate uncertainty notes based on scenario parameters."""
    notes = []

    # Check for zero baseline
    if baseline_dps <= 0:
        notes.append("Baseline DPS is zero or negative; calculations may be unreliable.")

    # Check for small reference sample
    if len(reference_dps_values) < 3:
        notes.append(f"Small reference sample ({len(reference_dps_values)} reports); results may be unstable.")

    # Check for target being outside reference range
    min_ref = min(reference_dps_values)
    max_ref = max(reference_dps_values)
    if target_dps < min_ref:
        notes.append(f"Target DPS ({target_dps:.0f}) is below the reference minimum ({min_ref:.0f}).")
    elif target_dps > max_ref:
        notes.append(f"Target DPS ({target_dps:.0f}) exceeds the reference maximum ({max_ref:.0f}).")

    # Check for time savings that are too large
    if time_saved_seconds < 0:
        notes.append("Target DPS would increase fight duration (not recommended).")

    # Check for very high target percentiles
    if target_dps > max_ref * 1.2:
        notes.append("Target DPS is significantly higher than reference reports; achievement is uncertain.")

    # Check for overlapping scenarios (no double-counting)
    if baseline_dps == target_dps:
        notes.append("Target DPS equals baseline; no change expected.")

    return notes


def calculate_raid_outcome_scenario(
    baseline_dps: float,
    baseline_duration_ms: int,
    baseline_fight_percentage: float | None,
    target_dps: float,
    current_wipes: int = 0,
) -> dict[str, Any]:
    """Calculate estimated raid outcome changes for a DPS scenario.

    This separates combat DPS from minutes saved and avoids double-counting gains.

    Args:
        baseline_dps: Current DPS from the selected pull.
        baseline_duration_ms: Duration of the selected pull in milliseconds.
        baseline_fight_percentage: Current fight percentage (0-100).
        target_dps: Target DPS to achieve.
        current_wipes: Current number of wipes for this attempt.

    Returns:
        Dictionary with outcome scenario analysis.
    """
    if baseline_dps <= 0:
        return {
            "status": "unavailable",
            "reason": "Baseline DPS must be positive",
            "baseline_dps": baseline_dps,
            "target_dps": target_dps,
        }

    duration_seconds = baseline_duration_ms / 1000

    # Calculate new duration based on DPS change
    # More DPS = less time for same work
    if target_dps > 0:
        estimated_duration_seconds = duration_seconds * (baseline_dps / target_dps)
        time_saved_seconds = duration_seconds - estimated_duration_seconds
    else:
        estimated_duration_seconds = duration_seconds
        time_saved_seconds = 0.0

    # Calculate fight percentage improvement
    # This represents how much closer we get to the kill
    if baseline_fight_percentage is not None and baseline_fight_percentage < 100:
        # DPS improvement translates to fight percentage improvement
        dps_ratio = target_dps / baseline_dps
        estimated_fight_percentage = min(100.0, baseline_fight_percentage * dps_ratio)
    else:
        estimated_fight_percentage = baseline_fight_percentage

    # Determine if this would be a kill
    is_kill = estimated_fight_percentage >= 100.0

    # Calculate potential wipe reduction
    # Higher DPS and shorter duration typically mean fewer wipes
    if current_wipes > 0 and time_saved_seconds > 0:
        # Rough estimate: 1 minute saved ≈ 10% reduction in wipes (empirical)
        potential_wipe_reduction = min(current_wipes, int(time_saved_seconds / 60) + 1)
    else:
        potential_wipe_reduction = 0

    # Generate uncertainty notes
    uncertainty_notes = []
    if baseline_fight_percentage is None:
        uncertainty_notes.append("Fight percentage unavailable; outcome estimates are approximate.")
    if is_kill and current_wipes > 0:
        uncertainty_notes.append("Target DPS would achieve a kill; actual wipe reduction depends on execution consistency.")
    if time_saved_seconds < 10:
        uncertainty_notes.append("Time savings are minimal; impact on raid efficiency may be limited.")

    return {
        "status": "available",
        "baseline_dps": round(baseline_dps, 2),
        "baseline_duration_seconds": round(duration_seconds, 2),
        "baseline_fight_percentage": baseline_fight_percentage,
        "target_dps": round(target_dps, 2),
        "estimated_duration_seconds": round(estimated_duration_seconds, 2),
        "time_saved_seconds": round(time_saved_seconds, 2),
        "estimated_fight_percentage": round(estimated_fight_percentage, 2),
        "is_kill": is_kill,
        "current_wipes": current_wipes,
        "potential_wipe_reduction": potential_wipe_reduction,
        "dps_increase": round(target_dps - baseline_dps, 2),
        "dps_increase_percent": round((target_dps / baseline_dps - 1) * 100, 2),
        "uncertainty_notes": uncertainty_notes,
    }


def get_percentile_dps(
    reference_dps_values: list[float],
    percentile: float,
) -> float:
    """Get DPS value at a specific percentile from reference data.

    Args:
        reference_dps_values: List of DPS values from reference reports.
        percentile: Percentile to retrieve (0-100).

    Returns:
        DPS value at the specified percentile.
    """
    if not reference_dps_values:
        return 0.0

    sorted_values = sorted(reference_dps_values)
    return _percentile_value(sorted_values, percentile)


def validate_scenario_inputs(
    baseline_dps: float,
    target_percentile: float,
    reference_dps_values: list[float],
) -> list[str]:
    """Validate scenario inputs and return any warnings.

    Args:
        baseline_dps: Current DPS from the selected pull.
        target_percentile: Target DPS percentile (0-100).
        reference_dps_values: List of DPS values from reference reports.

    Returns:
        List of warning messages (empty if inputs are valid).
    """
    warnings = []

    # Validate baseline DPS
    if baseline_dps <= 0:
        warnings.append("Baseline DPS must be positive.")

    # Validate percentile
    if not 0 <= percentile <= 100:
        warnings.append("Target percentile must be between 0 and 100.")

    # Validate reference data
    if not reference_dps_values:
        warnings.append("No reference DPS data available.")
    elif len(reference_dps_values) < 3:
        warnings.append(f"Small reference sample ({len(reference_dps_values)} reports); consider using a broader cohort.")

    return warnings
