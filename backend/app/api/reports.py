import logging
from typing import Any

import httpx
from fastapi import APIRouter, Body, Depends, File, HTTPException, Path, Query, Request, UploadFile
from pydantic import BaseModel, Field

from app.services.rotation import ranked_peers
from app.services.report_normalizer import ReportNormalizationError
from app.services.report_parser import InvalidReportURL, ReportSite, parse_report_link
from app.services.report_service import ReportNotFoundError, ReportService
from app.services.combat_log import MAX_LOG_BYTES, analyze_combat_log, decompress_combat_log
from app.services.wcl_client import WCLAPIError, WCLConfigurationError, WCLRateLimit
from app.services.debrief import generate_debrief, generate_debrief_with_priorities

router = APIRouter(prefix="/reports", tags=["reports"])
logger = logging.getLogger(__name__)
REPORT_CODE_PATH = Path(pattern=r"^[A-Za-z0-9]+$")


class ParseReportRequest(BaseModel):
    report_url: str = Field(min_length=1, max_length=2048)


class ParseReportResponse(BaseModel):
    report_code: str
    site: ReportSite = "fresh"


def get_report_service(request: Request, site: ReportSite | None = Query(default=None)) -> ReportService:
    return request.app.state.report_services[site or request.app.state.default_site]


def _raise_api_error(exc: Exception) -> None:
    if isinstance(exc, WCLRateLimit):
        raise HTTPException(status_code=429, detail=str(exc), headers={"Retry-After": str(exc.seconds)}) from exc
    if isinstance(exc, WCLConfigurationError):
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if isinstance(exc, ReportNotFoundError):
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if isinstance(exc, InvalidReportURL):
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    if isinstance(exc, (WCLAPIError, ReportNormalizationError, httpx.HTTPError, ValueError)):
        raise HTTPException(status_code=502, detail="Warcraft Logs could not provide a valid report response.") from exc
    raise exc


@router.post("/parse", response_model=ParseReportResponse, response_model_exclude_defaults=True)
async def parse_report_url(payload: ParseReportRequest) -> dict[str, str]:
    try:
        code, site = parse_report_link(payload.report_url)
        return {"report_code": code, "site": site}
    except InvalidReportURL as exc:
        _raise_api_error(exc)


@router.post("/local/analyze")
async def analyze_local_log(file: UploadFile = File(...)) -> dict[str, Any]:
    if not file.filename or not file.filename.lower().endswith((".txt", ".log", ".txt.gz", ".log.gz")):
        raise HTTPException(status_code=422, detail="Choose a WoW combat log .txt or .log file.")
    is_gzip = file.filename.lower().endswith(".gz")
    content = await file.read(MAX_LOG_BYTES + 1)
    await file.close()
    try:
        if is_gzip:
            content = decompress_combat_log(content)
        result = analyze_combat_log(content)
        result["file_name"] = file.filename
        return result
    except ValueError as exc:
        raise HTTPException(status_code=413 if len(content) > MAX_LOG_BYTES else 422, detail=str(exc)) from exc


@router.get("/{report_code}")
async def get_report(
    report_code: str = REPORT_CODE_PATH,
    refresh: bool = Query(default=False),
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.get_report(report_code, refresh=refresh)
    except Exception as exc:
        logger.exception("Report request failed for %s", report_code)
        _raise_api_error(exc)


@router.get("/{report_code}/fights")
async def get_report_fights(
    report_code: str = REPORT_CODE_PATH,
    service: ReportService = Depends(get_report_service),
) -> list[dict[str, Any]]:
    try:
        return await service.get_fights(report_code)
    except Exception as exc:
        logger.exception("Fight request failed for report %s", report_code)
        _raise_api_error(exc)


@router.get("/{report_code}/fights/{fight_id}/analysis")
async def get_fight_analysis(
    report_code: str = REPORT_CODE_PATH,
    fight_id: int = Path(gt=0),
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.get_fight_analysis(report_code, fight_id)
    except Exception as exc:
        logger.exception("Fight analysis request failed for report %s fight %s", report_code, fight_id)
        _raise_api_error(exc)


@router.get("/{report_code}/fights/{fight_id}/benchmarks")
async def get_fight_benchmarks(
    report_code: str = REPORT_CODE_PATH,
    fight_id: int = Path(gt=0),
    strictness: str = Query(default="balanced", pattern="^(strict|balanced|broad|close|open|flexible)$"),
    source: str = Query(default="recent", pattern="^(recent|execution|progression|nearby|fastest)$"),
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.get_benchmarks(report_code, fight_id, strictness, source)
    except Exception as exc:
        logger.exception("Benchmark request failed for report %s fight %s", report_code, fight_id)
        _raise_api_error(exc)


@router.get("/{report_code}/deaths")
async def raid_deaths(
    report_code: str = REPORT_CODE_PATH, service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.get_raid_deaths(report_code)
    except Exception as exc:
        _raise_api_error(exc)


@router.get("/{report_code}/deaths/{target}/{timestamp}")
async def death_replay(
    target: int, timestamp: int, report_code: str = REPORT_CODE_PATH,
    service: ReportService = Depends(get_report_service),
) -> list[dict[str, Any]]:
    try:
        return await service.death_replay(report_code, target, timestamp)
    except Exception as exc:
        _raise_api_error(exc)


@router.get("/{report_code}/fights/{fight_id}/incoming")
async def incoming_damage(
    fight_id: int, report_code: str = REPORT_CODE_PATH,
    service: ReportService = Depends(get_report_service),
) -> list[dict[str, Any]]:
    try:
        return await service.incoming_damage(report_code, fight_id)
    except Exception as exc:
        _raise_api_error(exc)


@router.get("/{report_code}/fights/{fight_id}/class-review")
async def class_review(
    fight_id: int, report_code: str = REPORT_CODE_PATH,
    planner: bool = False, replay: bool = False,
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.class_review(report_code, fight_id, planner, replay)
    except Exception as exc:
        _raise_api_error(exc)


@router.get("/comparisons/ranked/rotations")
async def ranked_rotations(
    boss: int = Query(gt=0, le=999999), difficulty: int = Query(ge=0, le=100),
    size: int = Query(gt=0, le=40), player_class: str = Query(pattern="^(Warlock|Warrior|Hunter|Mage|Paladin|Druid|Priest|Rogue|Shaman)$"),
    metric: str = Query(pattern="^(dps|hps)$"), service: ReportService = Depends(get_report_service),
) -> list[dict[str, Any]]:
    try:
        return await ranked_peers(service, boss, difficulty, size, player_class, metric)
    except Exception as exc:
        _raise_api_error(exc)


@router.get("/{report_code}/progression")
async def progression(
    report_code: str = REPORT_CODE_PATH, service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.progression(report_code)
    except Exception as exc:
        _raise_api_error(exc)


@router.get("/forever/spells/{spell}/tooltip")
async def forever_tooltip(request: Request, spell: int = Path(gt=0, le=2147483647)) -> dict:
    from app.services.tooltips import spell_tooltip

    try:
        result = await spell_tooltip(spell, request.app.state.report_services["forever"].cache)
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(status_code=502, detail="Spell source unavailable") from exc
    if result is None:
        raise HTTPException(status_code=404, detail="No verified spell text")
    return result


class GenerateDebriefRequest(BaseModel):
    show_player_names: bool = Field(default=False, description="Include player names in the debrief")


class GenerateDebriefResponse(BaseModel):
    debrief: str
    character_count: int
    truncated: bool


@router.post("/{report_code}/debrief", response_model=GenerateDebriefResponse)
async def generate_debrief_endpoint(
    report_code: str = REPORT_CODE_PATH,
    payload: GenerateDebriefRequest = Body(default=GenerateDebriefRequest()),
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    """Generate a Discord-ready raid debrief summary."""
    try:
        report_data = await service.get_report(report_code)
    except Exception as exc:
        logger.exception("Report request failed for %s", report_code)
        _raise_api_error(exc)

    debrief = generate_debrief(report_data, show_player_names=payload.show_player_names)

    # Check if truncated
    truncated = len(debrief) > 2000

    return {
        "debrief": debrief,
        "character_count": len(debrief),
        "truncated": truncated,
    }


@router.post("/{report_code}/debrief/priorities", response_model=GenerateDebriefResponse)
async def generate_debrief_with_priorities_endpoint(
    report_code: str = REPORT_CODE_PATH,
    payload: GenerateDebriefRequest = Body(default=GenerateDebriefRequest()),
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    """Generate a Discord-ready raid debrief with priorities from Recap data."""
    try:
        report_data = await service.get_report(report_code)
        # Get progression data for priorities
        progression_data = await service.progression(report_code)
        attempts = progression_data.get("attempts", [])

        # Extract priorities from attempts
        priorities = []
        for attempt in attempts:
            if not isinstance(attempt, dict):
                continue
            events = attempt.get("events", [])
            if not isinstance(events, list):
                continue

            # Group events by ability
            ability_counts: dict[str, dict[str, Any]] = {}
            for event in events:
                if not isinstance(event, dict):
                    continue
                if event.get("kind") != "death":
                    continue
                ability = event.get("ability", "Unknown ability")
                if not isinstance(ability, str) or not ability:
                    continue

                if ability not in ability_counts:
                    ability_counts[ability] = {"count": 0, "pulls": set(), "fight_id": None}
                ability_counts[ability]["count"] += 1
                ability_counts[ability]["pulls"].add(attempt.get("id"))
                if ability_counts[ability]["fight_id"] is None:
                    ability_counts[ability]["fight_id"] = attempt.get("id")

            # Convert to priority format
            for ability, data in ability_counts.items():
                priorities.append({
                    "ability": ability,
                    "count": data["count"],
                    "pulls": len(data["pulls"]),
                    "fight_id": data["fight_id"],
                })

        # Sort by count descending
        priorities.sort(key=lambda x: x.get("count", 0), reverse=True)

    except Exception as exc:
        logger.exception("Report request failed for %s", report_code)
        _raise_api_error(exc)

    debrief = generate_debrief_with_priorities(
        report_data,
        priorities,
        show_player_names=payload.show_player_names,
    )

    # Check if truncated
    truncated = len(debrief) > 2000

    return {
        "debrief": debrief,
        "character_count": len(debrief),
        "truncated": truncated,
    }
