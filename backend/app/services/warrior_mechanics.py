"""Warrior-specific mechanics parsing for Rage usage, Execute phase, and Sunder coverage."""
from typing import Any


# Warrior ability IDs (TBC Classic)
# Rage generation: Victory Rush, Melee attacks, Damage taken
# Execute: Spell ID 15284 (Execute)
# Sunder Armor: Spell ID 7386 (Sunder Armor), 12809 (Mastery: Sunder Armor)

EXECUTE_SPELL_ID = 15284
SUNDER_ARMOR_SPELL_ID = 7386
SUNDER_MASTERY_SPELL_ID = 12809

# Rage-related spells (TBC)
RAGE_GENERATION_SPELLS = {
    78: "Heroic Strike",  # Also generates rage on hit
    11584: "Bloodthirst",
    12292: "Death Wish",  # Rage generation effect
    1464: "Maneuvers",  # Tactical mastery
}

RAGE_SPENDING_SPELLS = {
    78: "Heroic Strike",
    11584: "Bloodthirst",
    12292: "Death Wish",
    15284: "Execute",
    25281: "Impale",
    25201: "Slam",
}


def parse_warrior_events(raw_events: dict[str, Any], actors: dict[int, dict]) -> dict[str, Any]:
    """Parse Warrior-specific events from WCL data.
    
    Args:
        raw_events: Raw WCL events dict with 'data' list
        actors: Dict mapping actor IDs to actor info
        
    Returns:
        Dict with rage_events, execute_events, sunder_events lists
    """
    result = {
        "rage_events": [],
        "execute_events": [],
        "sunder_events": [],
    }
    
    if not isinstance(raw_events, dict):
        return result
    
    events = raw_events.get("data", [])
    if not isinstance(events, list):
        return result
    
    for event in events:
        if not isinstance(event, dict):
            continue
            
        event_type = event.get("type")
        ability_id = event.get("abilityGameID")
        timestamp = event.get("timestamp")
        source_id = event.get("sourceID")
        target_id = event.get("targetID")
        
        # Skip invalid events
        if not isinstance(timestamp, (int, float)) or not isinstance(source_id, int):
            continue
            
        source_actor = actors.get(source_id, {})
        source_name = source_actor.get("name", f"Actor-{source_id}")
        source_class = source_actor.get("subType", "Unknown")
        
        # Check if this is a Warrior actor
        if source_class != "Warrior":
            continue
        
        # Execute events
        if ability_id == EXECUTE_SPELL_ID:
            result["execute_events"].append({
                "timestamp": timestamp,
                "offset_ms": timestamp,  # Relative to pull start
                "source_id": source_id,
                "source_name": source_name,
                "target_id": str(target_id) if target_id else "",
                "type": event_type,
            })
        
        # Sunder Armor events (apply, refresh, remove)
        elif ability_id in (SUNDER_ARMOR_SPELL_ID, SUNDER_MASTERY_SPELL_ID):
            result["sunder_events"].append({
                "timestamp": timestamp,
                "offset_ms": timestamp,
                "source_id": source_id,
                "source_name": source_name,
                "target_id": str(target_id) if target_id else "",
                "type": event_type,
            })
        
        # Rage generation events (damage taken, melee hits)
        elif event_type in ("damage", "applybuff", "refreshbuff"):
            # Check if this is rage-related
            if event_type == "damage" and target_id == source_id:
                # Damage taken generates rage
                result["rage_events"].append({
                    "timestamp": timestamp,
                    "offset_ms": timestamp,
                    "source_id": source_id,
                    "source_name": source_name,
                    "amount": event.get("amount", 0),
                    "type": "rage_generation",
                })
            elif event_type in ("applybuff", "refreshbuff"):
                # Check for rage-generating buffs
                buff_name = event.get("abilityName", "")
                if "Rage" in buff_name or "Bloodrage" in buff_name:
                    result["rage_events"].append({
                        "timestamp": timestamp,
                        "offset_ms": timestamp,
                        "source_id": source_id,
                        "source_name": source_name,
                        "buff_name": buff_name,
                        "type": "rage_buff",
                    })
    
    return result


def normalize_warrior_mechanics(fight: dict[str, Any], raw_events: dict[str, Any]) -> dict[str, Any]:
    """Normalize Warrior mechanics data for frontend consumption.
    
    Args:
        fight: Fight metadata
        raw_events: Raw WCL events dict
        
    Returns:
        Normalized Warrior mechanics data
    """
    # Build actor lookup
    metadata = raw_events.get("masterData", {})
    actors = {a["id"]: a for a in (metadata.get("actors") or [])}
    
    # Parse events
    parsed = parse_warrior_events(raw_events, actors)
    
    # Calculate metrics
    execute_events = parsed.get("execute_events", [])
    sunder_events = parsed.get("sunder_events", [])
    rage_events = parsed.get("rage_events", [])
    
    # Calculate Execute coverage (percentage of fight with Execute available)
    fight_duration_ms = fight.get("duration_ms", 0)
    execute_count = len(execute_events)
    
    # Calculate Sunder coverage
    sunder_count = len(sunder_events)
    
    # Calculate rage metrics
    rage_generation_count = len([r for r in rage_events if r.get("type") == "rage_generation"])
    rage_buff_count = len([r for r in rage_events if r.get("type") == "rage_buff"])
    
    return {
        "execute_events": execute_events,
        "execute_count": execute_count,
        "execute_coverage_pct": (execute_count / max(1, fight_duration_ms / 1000)) * 100 if fight_duration_ms > 0 else 0,
        "sunder_events": sunder_events,
        "sunder_count": sunder_count,
        "sunder_coverage_pct": (sunder_count / max(1, fight_duration_ms / 1000)) * 100 if fight_duration_ms > 0 else 0,
        "rage_events": rage_events,
        "rage_generation_count": rage_generation_count,
        "rage_buff_count": rage_buff_count,
        "rage_total_events": len(rage_events),
    }


def get_warrior_events_query() -> str:
    """Return the GraphQL query for Warrior-specific events."""
    return """
query WarriorEvents($code: String!, $fight: Int!, $start: Float!, $end: Float!) {
    reportData {
        report(code: $code) {
            masterData { actors { id name type subType } abilities { gameID name } }
            events(dataType: DamageTaken, fightIDs: [$fight], startTime: $start, endTime: $end, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
            events(dataType: Casts, fightIDs: [$fight], startTime: $start, endTime: $end, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
            events(dataType: Debuffs, fightIDs: [$fight], hostilityType: Enemies, startTime: $start, endTime: $end, limit: 10000, useActorIDs: true, useAbilityIDs: true) { data nextPageTimestamp }
        }
    }
}
"""


def filter_warrior_events(events: list[dict], actor_id: int) -> dict[str, list]:
    """Filter events for a specific Warrior actor.
    
    Args:
        events: List of all events
        actor_id: The Warrior's actor ID
        
    Returns:
        Dict with filtered events for this actor
    """
    result = {
        "execute_events": [],
        "sunder_events": [],
        "rage_events": [],
    }
    
    for event in events:
        source_id = event.get("sourceID")
        if source_id != actor_id:
            continue
            
        ability_id = event.get("abilityGameID")
        event_type = event.get("type")
        
        if ability_id == EXECUTE_SPELL_ID:
            result["execute_events"].append(event)
        elif ability_id in (SUNDER_ARMOR_SPELL_ID, SUNDER_MASTERY_SPELL_ID):
            result["sunder_events"].append(event)
        elif event_type == "damage" and event.get("targetID") == actor_id:
            result["rage_events"].append(event)
    
    return result
