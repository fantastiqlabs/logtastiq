from typing import Any

from app.services.sqlite_cache import SQLiteCache
from app.services.wcl_client import WCLClient


class WrappedService:
    def __init__(self, client: WCLClient, cache: SQLiteCache):
        self.client = client
        self.cache = cache

    async def get_wrapped_summary(self, code: str, fight_ids: list[int] | None = None) -> dict[str, Any]:
        """Generate a raid night wrapped summary for the specified fights."""
        cache_key = f"wrapped:v1:{code}:{','.join(str(f) for f in (fight_ids or []))}"
        cached = self.cache.get(cache_key)
        if cached is not None:
            return cached

        # Get report overview to validate and get fight metadata
        report = await self.client.query(
            {"code": code},
            """
            query LogtastiqReport($code: String!) {
                reportData {
                    report(code: $code) {
                        code
                        title
                        startTime
                        endTime
                        zone { id name }
                        guild { name }
                        fights {
                            id
                            encounterID
                            difficulty
                            name
                            startTime
                            endTime
                            kill
                            averageItemLevel
                            fightPercentage
                            friendlyPlayers
                        }
                    }
                }
            }
        """,
        )
        report_data = report.get("reportData", {}).get("report")
        if not report_data:
            return {"error": "Report not found"}

        fights = report_data.get("fights", [])
        if fight_ids:
            fights = [f for f in fights if f.get("id") in fight_ids]

        # Aggregate summary data
        summary = self._aggregate_wrapped_data(report_data, fights)

        self.cache.set(cache_key, summary)
        return summary

    def _aggregate_wrapped_data(self, report: dict, fights: list[dict]) -> dict[str, Any]:
        """Aggregate wrapped summary data from report and fights."""
        # Boss progression
        completed_bosses = [f for f in fights if f.get("kill") is True]
        total_bosses = len([f for f in fights if f.get("encounterID", 0) > 0])
        boss_progression = {
            "completed": len(completed_bosses),
            "total": total_bosses,
            "percentage": round(len(completed_bosses) / max(1, total_bosses) * 100, 1),
        }

        # Standout moments (top 3 fights by duration or kills)
        standout_moments = []
        for fight in sorted(fights, key=lambda x: x.get("duration_ms", 0) or 0, reverse=True)[:3]:
            standout_moments.append({
                "boss": fight.get("name", "Unknown"),
                "duration_seconds": round((fight.get("duration_ms", 0) or 0) / 1000, 1),
                "result": "Kill" if fight.get("kill") else "Wipe" if fight.get("kill") is False else "In progress",
            })

        # Records (fastest kills, longest wipes)
        records = []
        for fight in fights:
            if fight.get("kill") and fight.get("encounterID", 0) > 0:
                records.append({
                    "boss": fight.get("name", "Unknown"),
                    "duration_seconds": round((fight.get("duration_ms", 0) or 0) / 1000, 1),
                    "type": "Fastest kill",
                })

        # Funniest verified awards (placeholder for future implementation)
        awards = [
            {"title": "The Immortal", "criteria": "Present on every completed boss pull with no recorded death.", "ids": [], "value": "No qualifying result"},
            {"title": "Floor Inspector", "criteria": "Longest combined time from death until revive or pull end.", "ids": [], "value": "No qualifying result"},
            {"title": "Most Improved", "criteria": "Largest increase in death-free pull rate.", "ids": [], "value": "No qualifying result"},
        ]

        # Next-raid goal
        next_raid_goal = self._generate_next_raid_goal(report, fights)

        return {
            "report_title": report.get("title", "Unknown Report"),
            "report_code": report.get("code", ""),
            "guild": report.get("guild", {}).get("name") if report.get("guild") else None,
            "boss_progression": boss_progression,
            "standout_moments": standout_moments,
            "records": records[:5],  # Top 5 records
            "awards": awards,
            "next_raid_goal": next_raid_goal,
            "total_fights": len(fights),
            "completed_fights": len(completed_bosses),
            "wipes": len([f for f in fights if f.get("kill") is False]),
        }

    def _generate_next_raid_goal(self, report: dict, fights: list[dict]) -> str:
        """Generate a next-raid goal based on current performance."""
        completed = len([f for f in fights if f.get("kill") is True])
        total = len([f for f in fights if f.get("encounterID", 0) > 0])

        if total == 0:
            return "Complete your first boss kill of the night"

        if completed == total:
            return "All bosses defeated! Focus on speed runs and personal bests."

        remaining = total - completed
        return f"Defeat {remaining} more boss{'s' if remaining > 1 else ''} this raid night"
