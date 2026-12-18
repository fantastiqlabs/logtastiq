"""API endpoint for raid timing comparison."""
import logging
from typing import Any

from fastapi import APIRouter, Depends, Query, Request

from app.services.report_service import ReportService
from app.services.raid_comparison import find_matched_raids

router = APIRouter(prefix="/reports", tags=["raid-comparison"])
logger = logging.getLogger(__name__)


def get_report_service(request: Request) -> ReportService:
    """Get the report service for the current request."""
    return request.app.state.report_services["fresh"]


@router.get("/{report_code}/raid-comparison")
async def get_raid_comparison(
    report_code: str,
    exclude_incomplete: bool = Query(default=False, description="Exclude incomplete logs (trash with zero duration)"),
    service: ReportService = Depends(get_report_service),
) -> dict[str, Any]:
    """Get raid timing comparison data for matched confirmed clears."""
    try:
        report = await service.get_report(report_code)
        result = find_matched_raids(report, exclude_incomplete)
        return result
    except Exception as exc:
        logger.exception("Raid comparison request failed for %s", report_code)
        raise
