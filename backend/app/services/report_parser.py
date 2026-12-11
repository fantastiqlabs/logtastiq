import re
from typing import Literal
from urllib.parse import urlparse

ReportSite = Literal["fresh", "forever"]
REPORT_HOSTS: dict[ReportSite, str] = {
    "fresh": "fresh.warcraftlogs.com",
    "forever": "forever.warcraftlogs.com",
}


class InvalidReportURL(ValueError):
    pass


def parse_report_link(report_url: str) -> tuple[str, ReportSite]:
    try:
        parsed = urlparse(report_url.strip())
        hostname = parsed.hostname
    except ValueError as exc:
        raise InvalidReportURL("Use a Warcraft Logs Fresh or Forever report URL.") from exc
    if parsed.scheme not in {"http", "https"} or hostname not in REPORT_HOSTS.values():
        raise InvalidReportURL("Use a Warcraft Logs Fresh or Forever report URL.")
    match = re.fullmatch(r"/reports/([A-Za-z0-9]+)/?", parsed.path)
    if not match:
        raise InvalidReportURL("URL must contain a report path like /reports/REPORTCODE.")
    return match.group(1), "forever" if hostname == REPORT_HOSTS["forever"] else "fresh"


def extract_report_code(report_url: str) -> str:
    return parse_report_link(report_url)[0]
