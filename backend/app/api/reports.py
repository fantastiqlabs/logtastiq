import logging
from typing import Annotated, Any

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Path, Query, Request, UploadFile
from pydantic import BaseModel, Field

from app.services.boss_homework import generate_homework
from app.services.debrief import Debrief, generate_debrief
from app.services.guild_progress import metrics
from app.services.rotation import ranked_peers
from app.services.report_normalizer import ReportNormalizationError
from app.services.report_parser import InvalidReportURL, ReportSite, parse_report_link
from app.services.report_service import ReportNotFoundError, ReportService
from app.services.combat_log import MAX_LOG_BYTES, analyze_combat_log, decompress_combat_log
from app.services.what_if_simulator import simulate
from app.services.wcl_client import WCLAPIError, WCLConfigurationError, WCLRateLimit
from app.services.wrapped import summarize_wrapped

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


@router.get("/{report_code}/fights/{fight_id}/guild-progress")
async def guild_progress(
    analysis: dict[str, Any] = Depends(get_fight_analysis),
) -> dict[str, Any]:
    return metrics(analysis)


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
    planner: bool = False, replay: bool = False, mana: bool = False,
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.class_review(report_code, fight_id, planner, replay, mana)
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


@router.get("/{report_code}/mana-sponsor")
async def mana_sponsor(
    report_code: str = REPORT_CODE_PATH, service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        return await service.mana_sponsor(report_code)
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


@router.post("/debrief")
async def preview_debrief(payload: Debrief) -> dict[str, str]:
    return {"debrief": generate_debrief(payload)}


class WhatIfScenario(BaseModel):
    baseline_dps: float = Field(ge=0, le=1e12)
    duration_seconds: float = Field(ge=0, le=86400)
    references: dict[str, Annotated[float, Field(ge=0, le=1e12)]] = Field(max_length=100)
    percentile: float = Field(ge=0, le=100)
    reset_seconds: float | None = Field(default=None, ge=0, le=86400)
    reset_target: float | None = Field(default=None, ge=0, le=86400)


@router.post("/what-if")
def what_if(scenario: WhatIfScenario) -> dict[str, Any]:
    """Use the already loaded comparison sample without fetching another report."""
    return simulate(**scenario.model_dump())


@router.get("/{report_code}/wrapped")
async def get_wrapped_summary(
    report_code: str = REPORT_CODE_PATH,
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    try:
        report = await service.get_report(report_code)
        return summarize_wrapped(report["fights"])
    except Exception as exc:
        _raise_api_error(exc)


@router.get("/{report_code}/fights/{fight_id}/boss-homework")
async def get_boss_homework(
    report_code: str = REPORT_CODE_PATH,
    fight_id: int = Path(gt=0),
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    """Generate boss homework checklist items from fight analysis data."""
    try:
        analysis = await service.get_fight_analysis(report_code, fight_id)
        fight = analysis.get("fight", {})
        homework = generate_homework(fight, analysis)
        return homework
    except Exception as exc:
        logger.exception("Boss homework request failed for report %s fight %s", report_code, fight_id)
        _raise_api_error(exc)
