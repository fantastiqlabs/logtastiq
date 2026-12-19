"""Format a filtered Recap snapshot without fetching another report or receiving roster data."""
import re

from pydantic import BaseModel, Field

from app.services.report_parser import REPORT_HOSTS, ReportSite


class Priority(BaseModel):
    ability: str = Field(max_length=256)
    count: int = Field(gt=0, le=10**9)
    fight: int = Field(gt=0, le=2147483647)
    seconds: int = Field(default=0, ge=0, le=10**9)


class Debrief(BaseModel):
    site: ReportSite
    code: str = Field(pattern=r"^[A-Za-z0-9]{1,32}$")
    pulls: int = Field(ge=0, le=10**9)
    kills: int = Field(ge=0, le=10**9)
    wipes: int = Field(ge=0, le=10**9)
    bosses: list[str] = Field(max_length=5)
    priorities: list[Priority] = Field(max_length=3)


def label(value: str) -> str:
    return re.sub(r"[^\w '’-]", " ", value[:32]).replace("_", " ").strip() or "Unknown"


def generate_debrief(data: Debrief) -> str:
    if not data.pulls:
        return "No comparable boss attempts in this selection."
    report = f"https://{REPORT_HOSTS[data.site]}/reports/{data.code}"

    def count(number: int, noun: str) -> str:
        return f"{number} {noun}" + ("" if number == 1 else "s")

    lines = [
        "**Raid debrief · Recap selection**",
        f"{count(data.pulls, 'pull')} · {count(data.kills, 'kill')} · {count(data.wipes, 'wipe')}"
        f" · {data.pulls - data.kills - data.wipes} unknown",
        "Recent pulls · " + " → ".join(map(label, data.bosses)),
        "",
        "**Next raid · matching deaths**",
    ]
    for index, item in enumerate(data.priorities, 1):
        lines.append(
            f"{index}. Review {label(item.ability)} × {item.count} · #{item.fight} at {item.seconds}s"
            f" <{report}#fight={item.fight}&type=deaths>"
        )
    if not data.priorities:
        lines.append(f"No matching deaths. Verify log coverage. <{report}>")
    lines.append("Check wipe calls before changing assignments.")
    return "\n".join(lines)
