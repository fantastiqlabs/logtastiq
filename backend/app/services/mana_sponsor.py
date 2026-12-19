"""Verified external Innervate applications on completed boss pulls."""
from typing import Any

QUERY = """
query ManaSponsor($code: String!, $end: Float!) {
  reportData { report(code: $code) {
    buffs: events(dataType: Buffs, abilityID: 29166, startTime: 0, endTime: $end,
      useActorIDs: true, useAbilityIDs: true, limit: 10000) { data nextPageTimestamp }
  } }
}
"""


def analyze_mana_sponsors(
    events: list[dict[str, Any]], fights: list[dict[str, Any]], players: set[int],
) -> list[dict[str, Any]]:
    # An application is the evidence unit. Refreshes never establish a new cast.
    applications = set()
    for fight in fights:
        if fight["encounter_id"] <= 0 or fight["kill"] is None:
            continue
        roster = players.intersection(fight["friendly_players"])
        start, end = fight["start_time_ms"], fight["end_time_ms"]
        fid = fight["fight_id"]
        for event in events:
            if not isinstance(event, dict) or event.get("type") != "applybuff" or event.get("abilityGameID") != 29166:
                continue
            source, target, at = event.get("sourceID"), event.get("targetID"), event.get("timestamp")
            if type(source) is not int or type(target) is not int or source == target:
                continue
            if source not in roster or target not in roster or event.get("fight", fid) != fid:
                continue
            if type(at) in (int, float) and start <= at < end:
                applications.add((fid, at - start, source, target))
    return [{"fight": fid, "at": at, "source": str(source), "target": str(target)}
            for fid, at, source, target in sorted(applications)]
