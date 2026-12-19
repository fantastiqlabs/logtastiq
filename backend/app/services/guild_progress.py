"""Guild Progress Dashboard service for per-player metrics."""
from typing import Any

from app.services.sqlite_cache import SQLiteCache
from app.services.wcl_client import WCLClient


class GuildProgressService:
    """Service for guild progress dashboard metrics."""

    def __init__(self, client: WCLClient, cache: SQLiteCache):
        self.client = client
        self.cache = cache

    async def get_guild_progress(self, report_code: str, saved_nights: list[dict[str, Any]]) -> dict[str, Any]:
        """
        Calculate guild progress metrics across multiple nights.

        Args:
            report_code: The current report code
            saved_nights: List of saved nights from localStorage

        Returns:
            Dictionary with per-player metrics and guild progress data
        """
        key = f"guild-progress:v1:{report_code}"
        cached = self.cache.get(key)
        if cached is not None:
            return cached

        # Filter out incomplete nights (no kill or wipe status)
        complete_nights = [
            night for night in saved_nights
            if night.get("pulls") and all(
                pull.get("kill") is not None
                for pull in night.get("pulls", [])
            )
        ]

        # Group by boss/zone for comparison
        boss_data: dict[str, dict[str, Any]] = {}
        player_data: dict[str, dict[str, Any]] = {}

        for night in complete_nights:
            zone = night.get("zone", "Unknown")
            group = night.get("group", "Unknown")

            for pull in night.get("pulls", []):
                boss = pull.get("boss", "Unknown")
                difficulty = pull.get("difficulty")
                duration = pull.get("duration", 0)
                kill = pull.get("kill", False)

                boss_key = f"{zone} - {boss}"
                if boss_key not in boss_data:
                    boss_data[boss_key] = {
                        "zone": zone,
                        "boss": boss,
                        "attempts": 0,
                        "kills": 0,
                        "wipes": 0,
                        "kill_times": [],
                        "difficulty": difficulty,
                    }

                boss_data[boss_key]["attempts"] += 1
                if kill:
                    boss_data[boss_key]["kills"] += 1
                    if duration > 0:
                        boss_data[boss_key]["kill_times"].append(duration)
                else:
                    boss_data[boss_key]["wipes"] += 1

                # Track per-player metrics
                for member in pull.get("members", []):
                    player_name = member.get("name", "Unknown")
                    player_key = f"{player_name}"

                    if player_key not in player_data:
                        player_data[player_key] = {
                            "name": player_name,
                            "job": member.get("job", "Unknown"),
                            "nights_attended": 0,
                            "pulls_attended": 0,
                            "deaths": 0,
                            "survival_pulls": 0,
                            "best_times": [],
                            "bosses": {},
                        }

                    player_data[player_key]["nights_attended"] += 1
                    player_data[player_key]["pulls_attended"] += 1

                    if member.get("died", False):
                        player_data[player_key]["deaths"] += 1
                    else:
                        player_data[player_key]["survival_pulls"] += 1

                    if kill and duration > 0:
                        player_data[player_key]["best_times"].append(duration)

                    # Track boss-specific data
                    if boss not in player_data[player_key]["bosses"]:
                        player_data[player_key]["bosses"][boss] = {
                            "attempts": 0,
                            "kills": 0,
                            "deaths": 0,
                            "times": [],
                        }

                    player_data[player_key]["bosses"][boss]["attempts"] += 1
                    if kill:
                        player_data[player_key]["bosses"][boss]["kills"] += 1
                        if duration > 0:
                            player_data[player_key]["bosses"][boss]["times"].append(duration)
                    else:
                        player_data[player_key]["bosses"][boss]["deaths"] += 1

        # Calculate derived metrics
        result = {
            "report_code": report_code,
            "complete_nights_count": len(complete_nights),
            "total_nights": len(saved_nights),
            "incomplete_nights_excluded": len(saved_nights) - len(complete_nights),
            "bosses": self._normalize_boss_data(boss_data),
            "players": self._normalize_player_data(player_data, complete_nights),
            "guild_records": self._calculate_guild_records(boss_data),
            "most_improved": self._calculate_most_improved(player_data, complete_nights),
            "sample_sizes": self._calculate_sample_sizes(player_data, complete_nights),
        }

        self.cache.set(key, result)
        return result

    def _normalize_boss_data(self, boss_data: dict[str, dict]) -> list[dict[str, Any]]:
        """Normalize boss data for display."""
        result = []
        for boss_key, data in boss_data.items():
            kill_times = data.get("kill_times", [])
            avg_kill_time = None
            if kill_times:
                avg_kill_time = sum(kill_times) / len(kill_times)

            result.append({
                "boss_key": boss_key,
                "zone": data.get("zone", "Unknown"),
                "boss": data.get("boss", "Unknown"),
                "attempts": data.get("attempts", 0),
                "kills": data.get("kills", 0),
                "wipes": data.get("wipes", 0),
                "kill_rate": round(data.get("kills", 0) / max(1, data.get("attempts", 1)) * 100, 1),
                "avg_kill_time": avg_kill_time,
                "fastest_kill": min(kill_times) if kill_times else None,
                "difficulty": data.get("difficulty"),
            })
        return sorted(result, key=lambda x: x["boss"])

    def _normalize_player_data(
        self, player_data: dict[str, dict], complete_nights: list[dict]
    ) -> list[dict[str, Any]]:
        """Normalize player data for display."""
        result = []
        for player_key, data in player_data.items():
            survival_rate = None
            if data.get("pulls_attended", 0) > 0:
                survival_rate = round(
                    data.get("survival_pulls", 0) / data.get("pulls_attended", 1) * 100, 1
                )

            best_times = data.get("best_times", [])
            best_overall = min(best_times) if best_times else None

            # Calculate boss-specific stats
            boss_stats = []
            for boss, boss_data in data.get("bosses", {}).items():
                boss_times = boss_data.get("times", [])
                boss_stats.append({
                    "boss": boss,
                    "attempts": boss_data.get("attempts", 0),
                    "kills": boss_data.get("kills", 0),
                    "deaths": boss_data.get("deaths", 0),
                    "avg_time": sum(boss_times) / len(boss_times) if boss_times else None,
                    "fastest": min(boss_times) if boss_times else None,
                })

            result.append({
                "player_key": player_key,
                "name": data.get("name", "Unknown"),
                "job": data.get("job", "Unknown"),
                "nights_attended": data.get("nights_attended", 0),
                "pulls_attended": data.get("pulls_attended", 0),
                "deaths": data.get("deaths", 0),
                "survival_rate": survival_rate,
                "best_overall": best_overall,
                "boss_stats": sorted(boss_stats, key=lambda x: x["boss"]),
            })

        # Sort by survival rate (descending), then by name
        return sorted(
            result,
            key=lambda x: (-x.get("survival_rate") or 0, x["name"].lower()),
        )

    def _calculate_guild_records(self, boss_data: dict[str, dict]) -> list[dict[str, Any]]:
        """Calculate guild records (fastest kills, most kills, etc.)."""
        records = []

        for boss_key, data in boss_data.items():
            kill_times = data.get("kill_times", [])
            if kill_times:
                records.append({
                    "type": "fastest_kill",
                    "boss_key": boss_key,
                    "boss": data.get("boss", "Unknown"),
                    "time": min(kill_times),
                    "description": f"Fastest kill of {data.get('boss', 'Unknown')}",
                })

            if data.get("kills", 0) > 0:
                records.append({
                    "type": "most_kills",
                    "boss_key": boss_key,
                    "boss": data.get("boss", "Unknown"),
                    "count": data.get("kills", 0),
                    "description": f"Most kills of {data.get('boss', 'Unknown')}",
                })

        return sorted(records, key=lambda x: x["boss"])

    def _calculate_most_improved(
        self, player_data: dict[str, dict], complete_nights: list[dict]
    ) -> list[dict[str, Any]]:
        """Calculate most improved players based on survival rate changes."""
        # Group players by name for identity change handling
        player_history: dict[str, list[dict]] = {}

        for night in complete_nights:
            for pull in night.get("pulls", []):
                for member in pull.get("members", []):
                    player_name = member.get("name", "Unknown")
                    if player_name not in player_history:
                        player_history[player_name] = []

                    player_history[player_name].append({
                        "night_date": night.get("date"),
                        "died": member.get("died", False),
                        "boss": pull.get("boss", "Unknown"),
                    })

        improvements = []
        for player_name, history in player_history.items():
            if len(history) < 2:
                continue

            # Calculate survival rate for first half vs second half
            mid = len(history) // 2
            first_half = history[:mid]
            second_half = history[mid:]

            first_survival = sum(1 for h in first_half if not h.get("died", False)) / len(first_half)
            second_survival = sum(1 for h in second_half if not h.get("died", False)) / len(second_half)

            improvement = (second_survival - first_survival) * 100
            if improvement > 0:
                improvements.append({
                    "name": player_name,
                    "improvement_points": round(improvement, 1),
                    "first_half_rate": round(first_survival * 100, 1),
                    "second_half_rate": round(second_survival * 100, 1),
                })

        # Sort by improvement (descending) and return top players
        return sorted(improvements, key=lambda x: -x["improvement_points"])[:5]

    def _calculate_sample_sizes(
        self, player_data: dict[str, dict], complete_nights: list[dict]
    ) -> dict[str, Any]:
        """Calculate sample sizes for metrics."""
        total_pulls = sum(
            len(night.get("pulls", [])) for night in complete_nights
        )
        total_players = len(player_data)

        return {
            "total_pulls": total_pulls,
            "total_players": total_players,
            "pulls_per_player": round(total_pulls / max(1, total_players), 1),
            "nights_sampled": len(complete_nights),
        }
