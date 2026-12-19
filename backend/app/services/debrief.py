"""Raid debrief generation for Discord export."""
from typing import Any


def generate_debrief(
    report_data: dict[str, Any],
    show_player_names: bool = False,
    max_characters: int = 2000,
) -> str:
    """
    Generate a Discord-ready raid debrief summary.

    Args:
        report_data: The report data from the API
        show_player_names: Whether to include player names (default: hidden)
        max_characters: Maximum character count (Discord limit: 2000)

    Returns:
        A formatted string suitable for Discord messages
    """
    if not report_data:
        return "No raid data available."

    title = report_data.get("title", "Raid Report")
    zone = report_data.get("zone", {})
    zone_name = zone.get("name", "Unknown zone") if isinstance(zone, dict) else "Unknown zone"
    guild = report_data.get("guild", {})
    guild_name = guild.get("name", "Unknown guild") if isinstance(guild, dict) else "Unknown guild"

    fights = report_data.get("fights", [])
    if not fights:
        return "No fight data available."

    # Filter to boss fights only (non-zero encounter ID)
    boss_fights = [f for f in fights if f.get("encounterID", 0) > 0]

    if not boss_fights:
        return "No boss encounters recorded in this raid."

    # Sort by fight ID
    boss_fights.sort(key=lambda x: x.get("id", 0))

    # Get top 5 fights for truncation
    top_fights = boss_fights[:5]

    lines = [
        f"**Raid Debrief · {title}**",
        f"Zone: {zone_name} · Guild: {guild_name}",
        "",
        f"Encounters: {len(boss_fights)}",
        f"Kills: {sum(1 for f in boss_fights if f.get('kill') is True)}",
        f"Wipes: {sum(1 for f in boss_fights if f.get('kill') is False)}",
        "",
        "**Top 5 Encounters**",
    ]

    for i, fight in enumerate(top_fights, 1):
        name = fight.get("name", "Unknown encounter")
        kill = fight.get("kill")
        kill_status = "✓ Kill" if kill is True else "✗ Wipe" if kill is False else "? Incomplete"
        duration_ms = fight.get("endTime", 0) - fight.get("startTime", 0)
        duration_sec = duration_ms // 1000
        duration_str = f"{duration_sec // 60}m {duration_sec % 60}s"

        lines.append(f"{i}. {name} · {duration_str} · {kill_status}")

        # Add player count if available
        friendly_players = fight.get("friendlyPlayers", [])
        if friendly_players:
            player_count = len(friendly_players)
            lines.append(f"   Roster: {player_count} players")

    # Add summary line
    lines.append("")
    lines.append("Review assignments and wipe calls before drawing conclusions.")

    # Join and truncate if needed
    result = "\n".join(lines)

    if len(result) > max_characters:
        # Truncate to fit within limit
        # Find a good breaking point
        truncated = result[:max_characters - 100]
        # Find last newline before truncation
        last_newline = truncated.rfind("\n")
        if last_newline > max_characters - 150:
            truncated = truncated[:last_newline]
        result = truncated + "\n... (truncated)"

    return result


def generate_debrief_with_priorities(
    report_data: dict[str, Any],
    priorities: list[dict[str, Any]],
    show_player_names: bool = False,
    max_characters: int = 2000,
) -> str:
    """
    Generate a Discord-ready raid debrief with priorities.

    Args:
        report_data: The report data from the API
        priorities: List of priority items (deaths, mechanics, etc.)
        show_player_names: Whether to include player names (default: hidden)
        max_characters: Maximum character count (Discord limit: 2000)

    Returns:
        A formatted string suitable for Discord messages
    """
    if not report_data:
        return "No raid data available."

    title = report_data.get("title", "Raid Report")
    zone = report_data.get("zone", {})
    zone_name = zone.get("name", "Unknown zone") if isinstance(zone, dict) else "Unknown zone"
    guild = report_data.get("guild", {})
    guild_name = guild.get("name", "Unknown guild") if isinstance(guild, dict) else "Unknown guild"

    fights = report_data.get("fights", [])
    if not fights:
        return "No fight data available."

    # Filter to boss fights only (non-zero encounter ID)
    boss_fights = [f for f in fights if f.get("encounterID", 0) > 0]

    if not boss_fights:
        return "No boss encounters recorded in this raid."

    # Sort by fight ID
    boss_fights.sort(key=lambda x: x.get("id", 0))

    # Get top 5 fights for truncation
    top_fights = boss_fights[:5]

    lines = [
        f"**Raid Debrief · {title}**",
        f"Zone: {zone_name} · Guild: {guild_name}",
        "",
        f"Encounters: {len(boss_fights)}",
        f"Kills: {sum(1 for f in boss_fights if f.get('kill') is True)}",
        f"Wipes: {sum(1 for f in boss_fights if f.get('kill') is False)}",
        "",
        "**Top 5 Encounters**",
    ]

    for i, fight in enumerate(top_fights, 1):
        name = fight.get("name", "Unknown encounter")
        kill = fight.get("kill")
        kill_status = "✓ Kill" if kill is True else "✗ Wipe" if kill is False else "? Incomplete"
        duration_ms = fight.get("endTime", 0) - fight.get("startTime", 0)
        duration_sec = duration_ms // 1000
        duration_str = f"{duration_sec // 60}m {duration_sec % 60}s"

        lines.append(f"{i}. {name} · {duration_str} · {kill_status}")

        # Add player count if available
        friendly_players = fight.get("friendlyPlayers", [])
        if friendly_players:
            player_count = len(friendly_players)
            lines.append(f"   Roster: {player_count} players")

    # Add priorities section
    if priorities:
        lines.append("")
        lines.append("**Priorities**")

        for i, priority in enumerate(priorities[:3], 1):
            ability = priority.get("ability", "Unknown ability")
            count = priority.get("count", 0)
            pulls = priority.get("pulls", 0)

            lines.append(f"{i}. Review {ability} × {count} across {pulls} pull(s)")

            # Add assignment link if available
            fight_id = priority.get("fight_id")
            if fight_id:
                lines.append(f"   Assignments: Fight #{fight_id}")

    # Add summary line
    lines.append("")
    lines.append("Review assignments and wipe calls before drawing conclusions.")

    # Join and truncate if needed
    result = "\n".join(lines)

    if len(result) > max_characters:
        # Truncate to fit within limit
        # Find a good breaking point
        truncated = result[:max_characters - 100]
        # Find last newline before truncation
        last_newline = truncated.rfind("\n")
        if last_newline > max_characters - 150:
            truncated = truncated[:last_newline]
        result = truncated + "\n... (truncated)"

    return result
