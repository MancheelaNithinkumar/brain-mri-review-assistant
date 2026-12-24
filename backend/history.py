import json, sqlite3, time, os
from threading import RLock
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from .paths import BACKEND

router = APIRouter(prefix="/api/v1")
lock = RLock()
db = sqlite3.connect(
    os.getenv(
        "NEURO_DB",
        ":memory:"
        if "pytest" in __import__("sys").modules
        else str(BACKEND / "local.sqlite"),
    ),
    check_same_thread=False,
)
db.execute(
    "CREATE TABLE IF NOT EXISTS summaries(id TEXT PRIMARY KEY,created INTEGER,body TEXT)"
)
db.execute("PRAGMA secure_delete=ON")
volatile = {}


class Summary(BaseModel, extra="allow"):
    id: str
    created: float
    category: str
    probabilities: dict[str, float]
    model: str


def prune():
    cutoff = time.time() - 86400
    db.execute("DELETE FROM summaries WHERE created<?", (cutoff,))
    for k in list(volatile):
        if volatile[k]["created"] < cutoff:
            volatile.pop(k)


def save(record, persist=False):
    item = {
        k: v for k, v in record.items() if k not in ("original", "overlay", "heatmap")
    }
    item.setdefault("created", time.time())
    with lock, db:
        prune()
        if persist:
            db.execute(
                "INSERT OR REPLACE INTO summaries VALUES(?,?,?)",
                (item["id"], item["created"], json.dumps(item)),
            )
            db.execute(
                "DELETE FROM summaries WHERE id IN (SELECT id FROM summaries ORDER BY created DESC LIMIT -1 OFFSET 500)"
            )
        else:
            volatile[item["id"]] = item
            if len(volatile) > 500:
                volatile.pop(next(iter(volatile)))
    return item


@router.get("/history")
def history() -> list[Summary]:
    with lock, db:
        prune()
        return sorted(
            [json.loads(r[0]) for r in db.execute("SELECT body FROM summaries")]
            + list(volatile.values()),
            key=lambda x: -x["created"],
        )


@router.get("/history/{key}")
def get(key: str) -> Summary:
    with lock, db:
        prune()
        if key in volatile:
            return volatile[key]
        row = db.execute("SELECT body FROM summaries WHERE id=?", (key,)).fetchone()
        if row:
            return json.loads(row[0])
    raise HTTPException(404, "Analysis expired or removed")


def update(key, **fields):
    with lock:
        return save(dict(get(key), **fields), key not in volatile)


@router.delete("/history/{key}")
def remove(key: str):
    from .batch import jobs

    for job in list(jobs.values()):
        if key == "all":
            job.cancelled = True
            jobs.pop(job.id, None)
        else:
            for row in job.rows:
                if row.result and row.result["id"] == key:
                    row.result = None
    with lock, db:
        if key == "all":
            volatile.clear()
            db.execute("DELETE FROM summaries")
        else:
            volatile.pop(key, None)
            db.execute("DELETE FROM summaries WHERE id=?", (key,))
    return {"deleted": True}
