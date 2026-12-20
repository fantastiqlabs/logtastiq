"""Boss Homework: Generate checklist items from observed findings and guide suggestions."""
from typing import Any


def generate_homework(fight: dict[str, Any], analysis: dict[str, Any]) -> dict[str, Any]:
    """Generate boss homework checklist items from fight analysis data.
    
    Returns a structure with observed findings (from recent deaths/loadout) and
    guide suggestions (from encounter guides).
    """
    # Get boss name and encounter ID
    boss_name = fight.get("name", "")
    encounter_id = fight.get("encounter_id", 0)
    
    # Extract observed findings from analysis data
    observed_findings = _extract_observed_findings(analysis)
    
    # Get guide suggestions based on boss name
    guide_suggestions = _get_guide_suggestions(boss_name, encounter_id)
    
    return {
        "boss_name": boss_name,
        "encounter_id": encounter_id,
        "observed_findings": observed_findings,
        "guide_suggestions": guide_suggestions,
    }


def _extract_observed_findings(analysis: dict[str, Any]) -> list[dict[str, Any]]:
    """Extract observed findings from analysis data.
    
    Looks at recent deaths, class responsibilities, rotation gaps, and loadout evidence.
    """
    findings = []
    
    # Extract death-related findings
    death_events = analysis.get("events", {}).get("deaths", {})
    if isinstance(death_events, dict):
        death_data = death_events.get("data", [])
    else:
        death_data = death_events or []
    
    if isinstance(death_data, list) and death_data:
        # Group deaths by player
        player_deaths: dict[str, list[dict[str, Any]]] = {}
        for event in death_data:
            if not isinstance(event, dict):
                continue
            target_id = event.get("targetID")
            if not isinstance(target_id, int):
                continue
            player_id = str(target_id)
            if player_id not in player_deaths:
                player_deaths[player_id] = []
            player_deaths[player_id].append(event)
        
        # Create findings for players with deaths
        for player_id, deaths in player_deaths.items():
            if len(deaths) > 0:
                # Get player name from actors
                actors = analysis.get("actors", [])
                player_name = "Unknown"
                for actor in actors:
                    if isinstance(actor, dict) and actor.get("id") == target_id:
                        player_name = actor.get("name", "Unknown") or "Unknown"
                        break
                
                # Find the first death timestamp
                timestamps = [e.get("timestamp", 0) for e in deaths if isinstance(e.get("timestamp"), (int, float))]
                first_death = min(timestamps) if timestamps else 0
                
                # Get the killing ability
                killing_ability = "Unknown"
                for event in deaths:
                    ability = event.get("killingAbility")
                    if isinstance(ability, dict):
                        killing_ability = ability.get("name", "Unknown") or "Unknown"
                        break
                    elif isinstance(ability, str) and ability:
                        killing_ability = ability
                        break
                
                findings.append({
                    "type": "death",
                    "player_id": player_id,
                    "player_name": player_name,
                    "timestamp": first_death,
                    "ability": killing_ability,
                    "count": len(deaths),
                    "severity": "high" if len(deaths) > 2 else "medium" if len(deaths) > 0 else "low",
                })
    
    # Extract cast gaps (potential rotation issues)
    casts_data = analysis.get("tables", {}).get("casts", {})
    if isinstance(casts_data, dict):
        casts = casts_data.get("data", [])
    else:
        casts = casts_data or []
    
    if isinstance(casts, list) and casts:
        # Group casts by player
        player_casts: dict[str, list[dict[str, Any]]] = {}
        for event in casts:
            if not isinstance(event, dict):
                continue
            source_id = event.get("sourceID")
            if not isinstance(source_id, int):
                continue
            player_id = str(source_id)
            if player_id not in player_casts:
                player_casts[player_id] = []
            player_casts[player_id].append(event)
        
        # Look for players with low cast activity
        for player_id, player_cast_list in player_casts.items():
            if len(player_cast_list) < 10:  # Low activity threshold
                actors = analysis.get("actors", [])
                player_name = "Unknown"
                for actor in actors:
                    if isinstance(actor, dict) and actor.get("id") == source_id:
                        player_name = actor.get("name", "Unknown") or "Unknown"
                        break
                
                findings.append({
                    "type": "low_cast_activity",
                    "player_id": player_id,
                    "player_name": player_name,
                    "cast_count": len(player_cast_list),
                    "severity": "low",
                })
    
    # Extract buff uptime issues
    buff_uptimes = analysis.get("tables", {}).get("buff_uptimes", {})
    if isinstance(buff_uptimes, dict):
        buff_data = buff_uptimes.get("data", [])
    else:
        buff_data = buff_uptimes or []
    
    if isinstance(buff_data, list) and buff_data:
        # Find players with missing consumable buffs
        for entry in buff_data:
            if not isinstance(entry, dict):
                continue
            target_id = entry.get("targetID")
            if not isinstance(target_id, int):
                continue
            
            # Check for missing potion/food buffs
            for buff_entry in entry.get("entries", []) or []:
                if not isinstance(buff_entry, dict):
                    continue
                name = buff_entry.get("name", "") or ""
                if "potion" in name.lower() or "food" in name.lower():
                    uptime = buff_entry.get("totalUptime", 0)
                    total_time = buff_entry.get("totalTime", 0)
                    if total_time > 0 and uptime / total_time < 0.5:  # Less than 50% uptime
                        actors = analysis.get("actors", [])
                        player_name = "Unknown"
                        for actor in actors:
                            if isinstance(actor, dict) and actor.get("id") == target_id:
                                player_name = actor.get("name", "Unknown") or "Unknown"
                                break
                        
                        findings.append({
                            "type": "low_buff_uptime",
                            "player_id": str(target_id),
                            "player_name": player_name,
                            "buff_name": name,
                            "uptime_percent": round(uptime / total_time * 100, 1) if total_time > 0 else 0,
                            "severity": "medium",
                        })
    
    return findings


def _get_guide_suggestions(boss_name: str, encounter_id: int) -> list[dict[str, Any]]:
    """Get guide suggestions based on boss name and encounter ID.
    
    Returns suggestions from encounter guides for Forever Hyjal Summit,
    Barrow Deeps, and Onyxia.
    """
    suggestions = []
    
    # Normalize boss name for matching
    boss_key = boss_name.lower().replace(" ", "").replace("'", "")
    
    # Forever Hyjal Summit bosses
    hyjal_bosses = {
        "bandalar": {
            "summary": "Keep the front clear and plan how to handle reflected damage and roots.",
            "tasks": [
                "Face Wild Slash away from the raid (Tank)",
                "Watch melee health during Thorns Aura (Healer)",
                "Leave space around the marked player before the burst (Position)",
                "Attack from behind and watch for reflected damage (Melee)",
                "Reserve space for the marked player to move away (Ranged)",
            ],
        },
        "ancientofdecay": {
            "summary": "Watch for overlapping Nature damage and reduced healing.",
            "tasks": [
                "Call the healing debuff before taking another hit (Tank)",
                "Track Mycosis and healing reduction separately (Healer)",
                "Identify a path away from fungi (Melee)",
                "Give marked players a clear route out (Ranged)",
            ],
        },
        "time-lostbattalion": {
            "summary": "Call target switches and preserve movement through overlapping enemy attacks.",
            "tasks": [
                "Step out of lingering fire (Position)",
                "Check incoming melee pressure after the armor loss (Tank)",
                "Call out unavailable healers or tanks (Raid)",
                "Follow the target call and move off fire (Melee)",
                "Watch incoming troops and avoid blocking clear ground (Ranged)",
            ],
        },
        "sylvestrisdusksong": {
            "summary": "Follow protection changes between Sylvestris and Stormwraith.",
            "tasks": [
                "Switch off a protected target (Raid)",
                "Leave the targeted area promptly (Position)",
                "Keep space between nearby players (Position)",
                "Follow the exposed target without crossing arrows (Melee)",
                "Time casts around Shriek and call Haunt pressure (Ranged)",
            ],
        },
        "oldgloomlurker": {
            "summary": "Prepare for threat loss and limited visibility in the mist.",
            "tasks": [
                "Have a pickup ready when the target loses threat (Tank)",
                "Track increased physical vulnerability (Tank)",
                "Plan healing for nearby players (Raid)",
                "Pause for threat recovery after knockback (Melee)",
                "Call new Horrors and check your distance during Wail (Ranged)",
            ],
        },
        "gharalistheabyssal": {
            "summary": "Choose a safe route away from boiling water before the pull.",
            "tasks": [
                "Account for bleeding after the hit (Tank)",
                "Track the Nature damage over time (Raid)",
                "Move clear of rapidly ticking water damage (Position)",
                "Plan a route out of water that keeps healers in range (Tank)",
                "Cover Bite bleeds while the raid moves (Healer)",
            ],
        },
        "kathristhehaunted": {
            "summary": "Coordinate dispels and plan for repeated Shadow damage.",
            "tasks": [
                "A dispel can hurt the dispeller and release a Phantasm (Raid)",
                "Prepare for interrupted casts (Raid)",
                "Check overlapping Shadow damage (Raid)",
                "Call Phantasms created by dispels (Tank)",
                "Agree on dispel timing and prepare healing before Shriek (Healer)",
            ],
        },
        "anarachillwind": {
            "summary": "Agree on separate placement areas for Lunar and Umbral effects.",
            "tasks": [
                "Plan where the star will form when the mark clears (Raid)",
                "Move away from the Arcane damage area (Position)",
                "Keep clear of the nearby Shadow burst (Position)",
                "Leave open space for mark placement (Tank)",
                "Coordinate mark removal with the target (Healer)",
            ],
        },
        "elderminderel": {
            "summary": "Watch for changing vulnerabilities and reflected damage.",
            "tasks": [
                "Check for a Fire damage opportunity while frozen (Raid)",
                "Avoid attacking into reflected damage (Raid)",
                "Watch for stuns and reduced healing (Raid)",
                "Call changes in protection and threat (Tank)",
                "Arrange backup coverage for stunned healers (Healer)",
            ],
        },
        "trackerstillwind": {
            "summary": "Plan how to respond when weapon effects change.",
            "tasks": [
                "Cover the loss of armor (Tank)",
                "Watch for extra Fire damage (Raid)",
                "Allow extra movement time while slowed (Raid)",
                "Plan defensive windows for Pierce Armor (Tank)",
                "Watch physical spikes and recurring Frost damage (Healer)",
            ],
        },
        "councilofthorns": {
            "summary": "Call the active target and react to overlapping schools of damage.",
            "tasks": [
                "Move out of the sustained Nature damage area (Position)",
                "Check incoming Arcane pressure on affected players (Raid)",
                "Plan defensives for accelerated attacks (Tank)",
                "Call Berserk and assign a backup defensive (Tank)",
                "Cover the Berserk target and track Arcane vulnerability (Healer)",
            ],
        },
        "nythusthedreambound": {
            "summary": "Coordinate control and burst as Nythus changes state.",
            "tasks": [
                "Leave room between potential chain targets (Position)",
                "Call out players taking repeated vine damage (Raid)",
                "Watch for a vulnerable boss before using offensive cooldowns (Raid)",
                "Prepare for Furious Breach and call movement (Tank)",
                "Plan raid coverage for Rootbound Agony (Healer)",
            ],
        },
        "thewildking": {
            "summary": "Use form changes as cues for movement and rescue assignments.",
            "tasks": [
                "Call immobilized players immediately (Raid)",
                "Clear space around the charge target (Position)",
                "Spread before lightning can jump (Position)",
                "Call form changes and preserve room for charges (Tank)",
                "Arrange backup coverage for webbed healers (Healer)",
            ],
        },
    }
    
    # Barrow Deeps bosses
    barrow_bosses = {
        "chillhowl": {
            "summary": "Manage blizzard positioning and avoid stuns.",
            "tasks": [
                "Move out of blizzard areas (Position)",
                "Watch for stun timing (Raid)",
                "Spread to avoid chain stuns (Raid)",
            ],
        },
        "eldertangleclaw": {
            "summary": "Handle flame nova and chain lightning positioning.",
            "tasks": [
                "Move out of flame nova areas (Position)",
                "Spread for chain lightning (Raid)",
                "Watch for crushing waters knockback (Tank)",
            ],
        },
        "khaliththedreadspinner": {
            "summary": "Manage ruinous blight and dread pierce.",
            "tasks": [
                "Move out of ruinous blight areas (Position)",
                "Watch for dread pierce timing (Raid)",
            ],
        },
        "wellofsorrow": {
            "summary": "Handle power overwhelming and hydraulic press.",
            "tasks": [
                "Move out of flood areas (Position)",
                "Watch for power overwhelming timing (Raid)",
            ],
        },
        "amethrax": {
            "summary": "Handle geode pulse and crystal breaker.",
            "tasks": [
                "Move out of geode pulse areas (Position)",
                "Watch for crystal breaker timing (Raid)",
            ],
        },
        "dellynarsongwood": {
            "summary": "Handle arcane orb and runic tempest.",
            "tasks": [
                "Move out of arcane orb areas (Position)",
                "Watch for runic tempest timing (Raid)",
            ],
        },
        "ravusanddarlissa": {
            "summary": "Handle passion nova and ravish.",
            "tasks": [
                "Move out of passion nova areas (Position)",
                "Watch for ravish timing (Raid)",
            ],
        },
        "sonyadarkhallow": {
            "summary": "Handle shadow damage and fear mechanics.",
            "tasks": [
                "Watch for shadow damage timing (Raid)",
                "Prepare for fear windows (Raid)",
            ],
        },
        "umbrinoth": {
            "summary": "Handle shadow damage and void mechanics.",
            "tasks": [
                "Watch for shadow damage timing (Raid)",
                "Move out of void areas (Position)",
            ],
        },
    }
    
    # Onyxia
    onyxia = {
        "summary": "Three phases: frontal and tail attacks on the ground, deep breath while airborne, then fear and whelps on landing.",
        "tasks": [
            "Keep the raid along her side (Position)",
            "Manage threat resets on knockback (Tank)",
            "Track her position and move out of deep breath path (Raid)",
            "Control whelp adds and protect the tank (Raid)",
        ],
    }
    
    # Check for Forever Hyjal bosses
    for boss_key_pattern, data in hyjal_bosses.items():
        if boss_key_pattern in boss_key:
            for task in data["tasks"]:
                suggestions.append({
                    "type": "guide_suggestion",
                    "boss": boss_name,
                    "task": task,
                    "source": "Forever Hyjal Summit guide",
                    "severity": "medium",
                })
            return suggestions
    
    # Check for Barrow Deeps bosses
    for boss_key_pattern, data in barrow_bosses.items():
        if boss_key_pattern in boss_key:
            for task in data["tasks"]:
                suggestions.append({
                    "type": "guide_suggestion",
                    "boss": boss_name,
                    "task": task,
                    "source": "Barrow Deeps guide",
                    "severity": "medium",
                })
            return suggestions
    
    # Check for Onyxia
    if "onyxia" in boss_key or encounter_id == 251084:
        for task in onyxia["tasks"]:
            suggestions.append({
                "type": "guide_suggestion",
                "boss": boss_name,
                "task": task,
                "source": "Onyxia's Lair guide",
                "severity": "medium",
            })
        return suggestions
    
    # Default: no specific suggestions
    return []


def format_homework_for_display(homework: dict[str, Any]) -> dict[str, Any]:
    """Format homework data for display in the UI.
    
    Returns a structure with categorized items and completion tracking.
    """
    return {
        "boss_name": homework.get("boss_name", "Unknown"),
        "encounter_id": homework.get("encounter_id", 0),
        "observed_findings": homework.get("observed_findings", []),
        "guide_suggestions": homework.get("guide_suggestions", []),
        "total_items": len(homework.get("observed_findings", [])) + len(homework.get("guide_suggestions", [])),
    }
