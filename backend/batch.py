import os, time, asyncio, threading
from uuid import uuid4
from io import BytesIO
from fastapi import APIRouter, Request, HTTPException
from pydantic import BaseModel, Field
from . import history
from .model import classes, torch, decode, normalize
from .judge import pending, recommendation, warning

router = APIRouter(prefix="/api/v1/batches")
LIMIT = min(100, max(1, int(os.getenv("BATCH_LIMIT", "48"))))
CHUNK = min(8, max(1, int(os.getenv("BATCH_CHUNK", "4"))))
guard = threading.Lock()
jobs = {}


class Start(BaseModel):
    count: int = Field(ge=1, le=LIMIT)
    retain: bool = False


class Row(BaseModel):
    state: str = "pending"
    result: dict | None = None
    ms: float | None = None
    error: str | None = None


class Job(BaseModel):
    id: str
    rows: list[Row]
    retain: bool
    started: float
    elapsed: float = 0
    cancelled: bool = False


def summary(scores, version):
    label = classes[int(scores.argmax())]
    return dict(
        id=uuid4().hex,
        category=label,
        probabilities=dict(zip(classes, scores.softmax(0).tolist())),
        model=version,
        status=pending,
        limitations=warning,
        recommendation=recommendation(label),
        grad_cam_available=False,
    )


@router.get("/limits")
async def limits():
    return dict(limit=LIMIT, chunk=CHUNK)


@router.post("")
async def start(data: Start) -> Job:
    for key, j in list(jobs.items()):
        if time.time() - j.started > 3600:
            jobs.pop(key)
    if len(jobs) >= 32:
        raise HTTPException(429, "Clear completed batches first")
    job = Job(
        id=uuid4().hex,
        started=time.time(),
        retain=data.retain,
        rows=[Row() for _ in range(data.count)],
    )
    jobs[job.id] = job
    return job


@router.get("/{key}")
async def read(key: str) -> Job:
    if key in jobs and time.time() - jobs[key].started > 3600:
        jobs.pop(key)
    if key not in jobs:
        raise HTTPException(404, "Batch unavailable")
    return jobs[key]


@router.post("/{key}/cancel")
async def cancel(key: str) -> Job:
    job = await read(key)
    job.cancelled = True
    job.elapsed = time.time() - job.started
    for r in job.rows:
        if r.state in ("pending", "processing"):
            r.state = "cancelled"
    return job


@router.delete("/{key}")
async def clear(key: str):
    await cancel(key)
    del jobs[key]
    return {"deleted": True}


@torch.no_grad()
def process(job, rows, parts, net, version):
    with guard:
        valid = []
        for r, raw in zip(rows, parts):
            if job.cancelled:
                return
            try:
                valid.append((r, normalize(decode(BytesIO(raw)))))
            except Exception:
                r.state, r.error = "failed", "Invalid JPEG/PNG or dimensions"
        if not valid:
            return
        begin = time.perf_counter()
        scores = net(torch.stack([v for _, v in valid]))
        ms = (time.perf_counter() - begin) * 1000 / len(valid)
        for (r, _), score in zip(valid, scores):
            if job.cancelled:
                return
            r.result = history.save(summary(score, version), job.retain)
            r.ms = ms
            r.state = "completed"


tasks = set()


async def run(job, rows, parts, net, version):
    try:
        await asyncio.to_thread(process, job, rows, parts, net, version)
    except Exception:
        for r in rows:
            if r.state == "processing":
                r.state, r.error = "failed", "Inference failed"
    finally:
        job.elapsed = time.time() - job.started


@router.post("/{key}/chunks")
async def submit(key: str, offset: int, request: Request):
    job = await read(key)
    if request.app.state.net is None:
        raise HTTPException(503, "Model unavailable")
    try:
        sizes = [int(x) for x in request.headers.get("x-sizes", "").split(",")]
    except ValueError:
        raise HTTPException(422, "Missing sizes")
    if (
        offset < 0
        or not 1 <= len(sizes) <= CHUNK
        or offset + len(sizes) > len(job.rows)
        or any(n < 0 or n > 8388608 for n in sizes)
    ):
        raise HTTPException(413, "Invalid chunk")
    rows = job.rows[offset : offset + len(sizes)]
    raw = bytearray()
    async for block in request.stream():
        if len(raw) + len(block) > sum(sizes):
            raise HTTPException(413, "Too large")
        raw.extend(block)
    if len(raw) != sum(sizes):
        raise HTTPException(422, "Invalid length")
    if len(tasks) >= 2:
        raise HTTPException(429, "Batch queue full")
    if job.cancelled or any(r.state != "pending" for r in rows):
        raise HTTPException(409, "Chunk no longer pending")
    parts = []
    pos = 0
    for n, r in zip(sizes, rows):
        parts.append(memoryview(raw)[pos : pos + n])
        pos += n
        r.state = "processing"
    task = asyncio.create_task(
        run(job, rows, parts, request.app.state.net, request.app.state.version)
    )
    tasks.add(task)
    task.add_done_callback(tasks.discard)
    return {"accepted": len(rows)}
