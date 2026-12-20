"""Compact fight-relative event data shared by class and rotation reviews."""
from typing import Any

from app.services.planner import STREAMS as PLANNER

STREAMS = {
    "casts": "Casts",
    "effects": "Debuffs, hostilityType: Enemies",
    "buffs": "Buffs",
    "deaths": "Deaths",
}

KINDS = {
    "cast": "cast", "applydebuff": "apply", "refreshdebuff": "refresh", "removedebuff": "remove",
    "applybuff": "gain", "refreshbuff": "renew", "removebuff": "lose", "death": "death",
}

UPLOAD_KINDS = {
    "SPELL_CAST_SUCCESS": "cast", "SPELL_AURA_APPLIED": "apply", "SPELL_AURA_REFRESH": "refresh",
    "SPELL_AURA_REMOVED": "remove", "SPELL_MISSED": "miss", "UNIT_DIED": "death",
    "SPELL_DISPEL": "dispel",
}


def review_query(streams: list[str], metadata: bool, replay: bool = False) -> str:
    fields = []
    if metadata:
        fields.append("playerDetails(fightIDs: [$fight], includeCombatantInfo: true)")
        fields.append("fights(fightIDs: [$fight]) { size }")
        fields.append("masterData { actors { id name type subType petOwner } abilities { gameID name } }")
        fields.append("info: events(dataType: CombatantInfo, fightIDs: [$fight], limit: 500, useActorIDs: true) { data }")
    sources = {"mana": "Resources", **STREAMS, **PLANNER, "outgoing": "DamageDone", "afflictions": "Debuffs"}
    for key in streams:
        resources = "includeResources: true, " if replay and key in ("casts", "heals") else ""
        fields.append(
            f"{key}: events({resources}dataType: {sources[key]}, fightIDs: [$fight], startTime: $start, "
            "endTime: $end, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }"
        )
    return """query ClassReview($code: String!, $fight: Int!, $start: Float!, $end: Float!) {
        reportData { report(code: $code) { """ + "\n".join(fields) + " } } }"


def normalize_review(fight: dict[str, Any], raw: dict[str, Any], pages: dict[str, list],
                     incomplete: list[str]) -> dict[str, Any]:
    metadata = raw.get("masterData") or {}
    actors = {a["id"]: a for a in metadata.get("actors") or []}
    spells = {a["gameID"]: a["name"] for a in metadata.get("abilities") or []}
    roster = {i: actors[i] for i in fight["friendly_players"]
              if i in actors and actors[i].get("type") == "Player"}
    if not roster:
        raise ValueError("Missing player roster")
    players = [{"id": str(i), "name": a["name"], "className": a.get("subType") or "Unknown"}
               for i, a in roster.items()]
    pets = {i: a for i, a in actors.items() if a.get("type") == "Pet"
            and a.get("petOwner") in roster and roster[a["petOwner"]].get("subType") == "Hunter"}
    pet_casts: dict[int, list[float]] = {}
    events = []
    for item in (raw.get("info") or {}).get("data") or []:
        actor = item.get("sourceID")
        if actor in roster:
            for aura in item.get("auras") or []:
                name = aura.get("name") or spells.get(aura.get("ability"))
                if name:
                    events.append([0, "gain", str(aura.get("source") or ""), str(actor), roster[actor]["name"], name])
    for stream, records in pages.items():
        for event in records:
            kind = KINDS.get(event.get("type"))
            source, target = event.get("sourceID"), event.get("targetID")
            if not kind or not isinstance(event.get("timestamp"), (int, float)):
                continue
            at = event["timestamp"] - fight["start_time_ms"]
            if not 0 <= at <= fight["duration_ms"]:
                continue
            if stream == "casts" and kind == "cast" and source in pets:
                pet_casts.setdefault(source, []).append(at)
                continue
            if stream in ("deaths", "buffs"):
                if target not in roster:
                    continue
            elif source not in roster or (stream == "effects" and target in roster):
                continue
            spell = event.get("abilityGameID")
            name = spells.get(spell) or event.get("abilityName") or f"Ability {spell or '?'}"
            target_id = str(target or "")
            if (event.get("targetInstance") or 0) > 1:
                target_id += f".{event['targetInstance']}"
            events.append([at, kind, str(source or ""), target_id,
                           actors.get(target, {}).get("name") or "Unknown", name])
    observed = [{"id": str(i), "owner": str(pets[i]["petOwner"]), "name": pets[i].get("name") or "Pet",
                 "casts": sorted(times)} for i, times in pet_casts.items()]
    return {"pets": observed, "size": ((raw.get("fights") or [{}])[0]).get("size"), "players": players, "events": sorted(events, key=lambda row: row[0]), "incomplete": incomplete}


def upload_event(fight: dict[str, Any], fields: list[str], timestamp: int) -> None:
    kind = UPLOAD_KINDS.get(fields[0])
    if not kind or len(fields) < 7:
        return
    source, target, name = fields[1], fields[5], fields[6]
    spell = fields[10] if len(fields) > 10 else ""
    if kind == "death":
        if not target.startswith("Player-"):
            return
    elif kind == "dispel":
        if len(fields) <= 13:
            return
        spell = fields[13]
    elif kind in ("apply", "refresh", "remove") and target.startswith("Player-"):
        if len(fields) < 13 or fields[12] != "BUFF":
            return
        kind = {"apply": "gain", "refresh": "renew", "remove": "lose"}[kind]
    elif not source.startswith("Player-") or not spell:
        return
    elif kind == "miss":
        if len(fields) < 13 or fields[12] != "IMMUNE":
            return
        kind = "immune"
    elif kind != "cast" and (len(fields) < 13 or fields[12] != "DEBUFF"):
        return
    fight["review_events"].append([timestamp - fight["start"], kind, source, target, name, spell])
