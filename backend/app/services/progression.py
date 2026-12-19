"""Optional report-wide context for death timelines."""
from typing import Any

QUERY = """
query Progression($code: String!, $end: Float!) {
  reportData { report(code: $code) {
    fights { id bossPercentage phaseTransitions { id startTime } }
    masterData { actors { id type subType } }
    details: playerDetails(startTime: 0, endTime: $end)
    revives: events(startTime: 0, endTime: $end, filterExpression: "type = 'resurrect'",
                    useActorIDs: true, limit: 10000) { data nextPageTimestamp }
  } }
}
"""


def timelines(report: dict, deaths: dict, context: dict) -> list[dict[str, Any]]:
    metadata = {f["id"]: f for f in context.get("fights") or []}
    classes = {a["id"]: a.get("subType") for a in (context.get("masterData") or {}).get("actors") or []}
    names = {p["id"]: p["name"] for p in deaths["players"]}
    details = ((context.get("details") or {}).get("data") or {}).get("playerDetails") or {}
    roles: dict[int, set[str]] = {}
    for group, role in (("tanks", "Tank"), ("healers", "Healer"), ("dps", "DPS")):
        for player in details.get(group) or []:
            roles.setdefault(player.get("id"), set()).add(role)
    revives = context.get("revives") or {}
    complete = isinstance(revives.get("data"), list) and revives.get("nextPageTimestamp") is None
    attempts = []
    for fight in report["fights"]:
        if fight["encounter_id"] <= 0:
            continue
        fid = fight["fight_id"]
        raw = metadata.get(fid, {})
        start, end = fight["start_time_ms"], fight["end_time_ms"]
        roster = []
        for pid in set(fight["friendly_players"]).intersection(names):
            labels = roles.get(pid, set())
            roster.append({"id": str(pid), "name": names[pid], "job": classes.get(pid) or "Unknown",
                           "role": next(iter(labels)) if len(labels) == 1 else "Unknown"})
        ids = {p["id"] for p in roster}
        events = []
        for kind, stream in (("death", deaths["events"]), ("revive", revives.get("data") or [])):
            for row in stream:
                t = row.get("timestamp")
                target = str(row.get("targetID"))
                if target not in ids or not isinstance(t, (float, int)) or not start <= t <= end:
                    continue
                if row.get("fight") is not None and row["fight"] != fid:
                    continue
                events.append({"at": t - start, "id": target, "kind": kind, "raw": row if kind == "death" else {}})
        phases = [{"at": p["startTime"] - start, "phase": str(p["id"])}
                  for p in raw.get("phaseTransitions") or [] if isinstance(p.get("startTime"), (int, float))
                  and start <= p["startTime"] < end and p.get("id") is not None]
        attempts.append({"id": fid, "boss": fight["name"], "difficulty": fight.get("difficulty"),
                         "duration": end - start, "kill": fight.get("kill"), "hp": raw.get("bossPercentage"),
                         "rosterComplete": len(ids) == len(set(fight["friendly_players"])),
                         "roster": roster, "events": sorted(events, key=lambda e: e["at"]),
                         "phases": sorted(phases, key=lambda p: p["at"]), "revives": complete})
    return attempts
