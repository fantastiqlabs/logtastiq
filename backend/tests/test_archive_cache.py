from datetime import datetime, timezone

from app.core.database import Base, create_database
from app.services.sqlite_cache import SQLiteCache


def test_archive_cache_keeps_live_and_rankings_short_and_separates_sites(monkeypatch):
    engine, sessions = create_database("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    cache = SQLiteCache(sessions, 900)
    now = datetime.now(timezone.utc).timestamp()
    monkeypatch.setattr("app.services.sqlite_cache.time.time", lambda: now)
    past = {"end_time": "2025-01-01T00:00:00Z"}
    cache.set("forever:report:v3:abc", past)
    cache.set("report:v3:abc", {"end_time": datetime.fromtimestamp(now, timezone.utc).isoformat()})
    cache.set("forever:analysis:v9:abc:1", {"fight": {"kill": True}})
    cache.set("forever:analysis:v9:abc:2", {"fight": {"kill": None}})
    cache.set("forever:benchmarks:v6:abc:1", {"status": "available"})
    now += 901
    assert cache.get("forever:report:v3:abc") == past
    assert cache.get("forever:analysis:v9:abc:1") == {"fight": {"kill": True}}
    assert cache.get("forever:analysis:v9:abc:2") is None
    assert cache.get("forever:benchmarks:v6:abc:1") is None
    assert cache.get("report:v3:abc") is None
    now += 86400
    assert cache.get("forever:analysis:v9:abc:1") is None
    engine.dispose()
