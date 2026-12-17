"""Cache only public, plain text Forever spell data, never report content."""
import asyncio
import time
from html.parser import HTMLParser

import httpx

from app.services.sqlite_cache import SQLiteCache

ORIGIN = "https://forever.warcraftdb.com"
_locks = [asyncio.Lock() for _ in range(32)]


class TooltipText(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.lines: list[str] = []

    def handle_data(self, data: str) -> None:
        value = " ".join(data.split())
        if value:
            self.lines.append(value)


async def spell_tooltip(spell: int, cache: SQLiteCache) -> dict | None:
    key = f"forever:tooltip:v1:{spell}"
    async with _locks[spell % len(_locks)]:
        cached = cache.get(key)
        if cached is not None and time.time() - cached["checked"] < 900:
            return cached
        async with httpx.AsyncClient(timeout=6) as client:
            response = await client.get(f"{ORIGIN}/api/v1/tooltip/spell/{spell}")
            if response.status_code == 404:
                return None
            response.raise_for_status()
            data = response.json()
        if not isinstance(data, dict) or not isinstance(data.get("name"), str) or not isinstance(data.get("html"), str):
            return None
        text = TooltipText()
        text.feed(data["html"])
        text.close()
        if not text.lines or text.lines[0] != data["name"] or len(text.lines) < 2:
            return None
        result = {"id": spell, "name": data["name"], "text": "\n".join(text.lines[1:]),
                  "checked": int(time.time()), "source": f"{ORIGIN}/data/spell/{spell}"}
        cache.set(key, result)
        return result
