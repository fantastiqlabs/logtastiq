"""Pull-relative evidence for healing and dispel review."""
from collections import defaultdict

# Classic spell IDs. Only timed aura pairs are evidence of coverage.
DEFENSIVES = {
    22812: "Barkskin", 871: "Shield Wall", 12975: "Last Stand",
    498: "Divine Protection", 5573: "Divine Protection", 642: "Divine Shield",
    1020: "Divine Shield", 45438: "Ice Block",
    **dict.fromkeys((1022, 5599, 10278), "Blessing of Protection"),
    **dict.fromkeys((17, 592, 600, 3747, 6065, 6066, 10898, 10899, 10900, 10901), "Power Word: Shield"),
    **dict.fromkeys((11426, 13031, 13032, 13033), "Ice Barrier"),
}


def support_evidence(fight, raw, pages):
    names = {a["gameID"]: a["name"] for a in raw["masterData"].get("abilities", [])}
    players = set(fight["friendly_players"])
    duration = fight["duration_ms"]

    def records(stream):
        for e in pages.get(stream, []):
            at = e.get("timestamp", -1) - fight["start_time_ms"]
            if 0 <= at <= duration and e.get("targetID") in players:
                yield at, e

    # WCL may emit removedebuff before dispel at the same timestamp.
    timeline = []
    for at, e in records("afflictions"):
        if e.get("type") in ("applydebuff", "refreshdebuff", "removedebuff"):
            timeline.append((at, e["type"], e.get("abilityGameID"), e))
    for at, e in records("dispels"):
        if e.get("type") == "dispel" and not e.get("isBuff"):
            timeline.append((at, "dispel", e.get("extraAbilityGameID"), e))
    active, outcomes = {}, []
    order = {"applydebuff": 0, "refreshdebuff": 1, "dispel": 2, "removedebuff": 3}
    for at, kind, spell, e in sorted(timeline, key=lambda row: (row[0], order[row[1]])):
        if not spell:
            continue
        target = e["targetID"]
        key = target, spell
        if kind in ("applydebuff", "refreshdebuff"):
            if key in active:
                active[key]["refreshes"] += 1
                continue
            row = dict(target=str(target), spell=spell, name=names.get(spell, f"Spell {spell}"),
                       start=at if kind == "applydebuff" else None, end=None, refreshes=0, outcome="unknown")
            active[key] = row
            outcomes.append(row)
        elif key in active:
            row = active.pop(key)
            row["end"] = at
            row["outcome"] = "dispel" if kind == "dispel" else "removed"
            if kind == "dispel":
                row["by"] = str(e.get("sourceID") or "")
        elif kind == "dispel":
            outcomes.append(dict(target=str(target), spell=spell, name=names.get(spell, f"Spell {spell}"),
                                 start=None, end=at, refreshes=0, outcome="dispel", by=str(e.get("sourceID") or "")))

    opened, buffs = {}, []
    incomplete = "buffs" not in pages
    for at, e in sorted(records("buffs"), key=lambda pair: pair[0]):
        spell, target = e.get("abilityGameID"), e["targetID"]
        if spell not in DEFENSIVES:
            continue
        if names.get(spell) != DEFENSIVES[spell]:
            incomplete = True
            continue
        key = target, spell
        kind = e.get("type")
        source = str(e.get("sourceID") or "")
        if kind == "applybuff":
            if key in opened:
                incomplete = True
            opened[key] = (at, source)
        elif kind in ("refreshbuff", "removebuff"):
            if key not in opened:
                incomplete = True
                continue
            start, caster = opened[key]
            if source and caster and source != caster:
                incomplete = True
                del opened[key]
                continue
            if kind == "removebuff":
                del opened[key]
                if at <= start:
                    incomplete = True
                    continue
                buffs.append(dict(target=str(target), source=caster, name=names[spell], spell=spell,
                                  start=start, end=at))
    # Only return exact hit times for the highest damage windows.
    actors = {a["id"]: a["name"] for a in raw["masterData"].get("actors", [])}
    hits = defaultdict(list)
    for at, e in records("hits"):
        if e.get("type") == "damage" and (e.get("amount") or 0) > 0:
            spell = e.get("abilityGameID")
            hits[int(at // 3000) * 3000].append(dict(
                at=at, target=str(e["targetID"]), damage=e["amount"], spell=spell,
                name=names.get(spell) or "Unknown spell",
                caster=actors.get(e.get("sourceID")) or "Unknown caster"))
    spikes = []
    for start, rows in sorted(hits.items(), key=lambda pair: -sum(r["damage"] for r in pair[1]))[:5]:
        recipients = {r["target"] for r in rows}
        matches = [b for b in buffs if any(b["target"] == r["target"] and b["start"] <= r["at"] < b["end"]
                                            for r in rows)]
        spikes.append(dict(at=start, damage=sum(r["damage"] for r in rows), targets=len(recipients),
                           protected=len({b["target"] for b in matches}), buffs=matches, hits=rows))
    return dict(outcomes=outcomes, spikes=spikes, intervals=buffs, incompleteBuffs=incomplete or bool(opened))
