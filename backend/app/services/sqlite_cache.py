import json
import time
from datetime import datetime
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import sessionmaker

from app.models.cache_entry import CacheEntry


class SQLiteCache:
    def __init__(self, sessions: sessionmaker, ttl_seconds: int, archive_seconds: int = 86400):
        self.sessions = sessions
        self.ttl_seconds = ttl_seconds
        self.archive_seconds = archive_seconds
        self._next_cleanup = 0.0

    def get(self, key: str) -> Any | None:
        with self.sessions() as session:
            entry = session.get(CacheEntry, key)
            if entry is None or entry.expires_at <= time.time():
                return None
            return json.loads(entry.payload)

    def _ttl(self, key: str, value: Any) -> int:
        # Keep live, unfinished and rankings data on the short timer.
        fields = key.removeprefix("forever:").split(":")
        if self.ttl_seconds <= 0 or len(fields) < 3:
            return self.ttl_seconds
        kind, _, code = fields[:3]
        if kind not in {"report", "analysis", "class", "practice", "planner", "incoming",
                        "fights", "progression", "raid-deaths", "replay"}:
            return self.ttl_seconds
        prefix = "forever:" if key.startswith("forever:") else ""
        report = value if kind == "report" else self.get(f"{prefix}report:v3:{code}")
        if not isinstance(report, dict) or not report.get("end_time"):
            return self.ttl_seconds
        try:
            end = datetime.fromisoformat(report["end_time"]).timestamp()
        except (TypeError, ValueError):
            return self.ttl_seconds
        if time.time() - end < 12 * 3600:
            return self.ttl_seconds
        if kind == "analysis" and value.get("fight", {}).get("kill") is None:
            return self.ttl_seconds
        return max(self.ttl_seconds, self.archive_seconds)

    def set(self, key: str, value: Any) -> None:
        now = time.time()
        expires = now + self._ttl(key, value)
        payload = json.dumps(value, separators=(",", ":"))
        with self.sessions.begin() as session:
            if now >= self._next_cleanup:
                expired = select(CacheEntry.key).where(CacheEntry.expires_at <= now).limit(25)
                session.execute(delete(CacheEntry).where(CacheEntry.key.in_(expired))
                                .execution_options(synchronize_session=False))
                self._next_cleanup = now + 60
            statement = insert(CacheEntry).values(key=key, payload=payload, expires_at=expires)
            session.execute(statement.on_conflict_do_update(
                index_elements=[CacheEntry.key], set_={"payload": payload, "expires_at": expires}))

    def delete(self, key: str) -> None:
        with self.sessions.begin() as session:
            session.execute(delete(CacheEntry).where(CacheEntry.key == key))
