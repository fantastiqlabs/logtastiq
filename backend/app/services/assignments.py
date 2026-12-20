"""Correlate pull-local indexes. Player and target names stay in the planner."""
from typing import Literal

from pydantic import BaseModel, Field, NonNegativeInt


class Duty(BaseModel):
    job: Literal["Interrupt", "Dispel", "Debuff"]
    primary: NonNegativeInt | None
    backup: NonNegativeInt | None
    unresolved_backup: bool = False
    target: NonNegativeInt | None
    spells: set[NonNegativeInt] = Field(min_length=1, max_length=64)
    start: NonNegativeInt
    end: NonNegativeInt


# Elapsed ms, event kind, source roster index, target name index, spell index.
Event = tuple[NonNegativeInt, str, NonNegativeInt | None, NonNegativeInt, NonNegativeInt]


class Tracker(BaseModel):
    duties: list[Duty] = Field(max_length=100)
    events: list[Event] = Field(max_length=10000)


SUCCESS = {"Interrupt": {"interrupt"}, "Dispel": {"dispel"}, "Debuff": {"apply", "refresh"}}


def correlate(duty: Duty, events: list[Event]) -> dict[str, list[int]]:
    evidence: dict[str, list[int]] = {key: [] for key in (
        "primary", "backup", "conflict", "immune", "death", "opportunity"
    )}
    for index, (at, kind, actor, target, spell) in enumerate(events):
        if not duty.start <= at < duty.end:
            continue
        # The client resolves the deceased player into the actor slot for deaths.
        assigned = actor is not None and actor in (duty.primary, duty.backup)
        if kind == "death" and assigned:
            evidence["death"].append(index)
            continue
        if spell not in duty.spells or (duty.target is not None and target != duty.target):
            continue
        if kind == "immune" and assigned:
            evidence["immune"].append(index)
        elif duty.job == "Interrupt" and kind in ("started", "completed"):
            evidence["opportunity"].append(index)
        elif kind in SUCCESS[duty.job] and actor is not None:
            if assigned:
                evidence["primary" if actor == duty.primary else "backup"].append(index)
            elif duty.primary is not None and not duty.unresolved_backup:
                evidence["conflict"].append(index)
    return evidence
