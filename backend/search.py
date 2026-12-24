import json, time, hashlib, os
from io import BytesIO
from functools import lru_cache
import numpy as np
from pydantic import BaseModel
from fastapi import APIRouter, Request, Response, HTTPException, Query
from fastapi.concurrency import run_in_threadpool
from .paths import ROOT, REPORTS, MANIFEST, BACKEND, CHECKPOINT
from .model import config, network, torch, normalize, decode, classes

router = APIRouter(prefix="/api/v1/search")
INDEX = BACKEND / "reference.npz"
SPLIT = REPORTS / "split.json"


def signature(version):
    h = hashlib.sha256((str(version) + json.dumps(config, sort_keys=True)).encode())
    for p in [MANIFEST, SPLIT, BACKEND / "model.py"]:
        h.update(p.read_bytes())
    return h.hexdigest()


def data():
    rows = json.loads(MANIFEST.read_text())
    parts = json.loads(SPLIT.read_text())
    if sorted(sum(parts.values(), [])) != list(range(len(rows))):
        raise ValueError("Split mismatch")
    if sum(len({rows[i][2] for i in ids}) for ids in parts.values()) != len(
        {x[2] for x in rows}
    ):
        raise ValueError("Group leakage")
    return rows, parts


@torch.inference_mode()
def embed(net, images):
    features = net.features(torch.stack([normalize(im) for im in images]))
    return torch.nn.functional.normalize(net.avgpool(features).flatten(1)).numpy()


def digest(im):
    return hashlib.sha256(im.tobytes()).hexdigest()


def construct(net, rows, ids):
    vectors = []
    hashes = []
    for i in range(0, len(ids), 16):
        images = [decode(ROOT / rows[j][0]) for j in ids[i : i + 16]]
        vectors.append(embed(net, images))
        hashes.extend(map(digest, images))
    return dict(
        ids=np.array(ids),
        labels=np.array([rows[i][1] for i in ids]),
        vectors=np.concatenate(vectors),
        hashes=np.array(hashes),
    )


def rank(index, vector, h, label=""):
    mask = index["hashes"] != h
    if label:
        mask &= index["labels"] == label
    scores = np.einsum("ij,j->i", index["vectors"], vector).clip(-1, 1)
    order = np.argsort(-scores, kind="stable")
    return order[mask[order]], scores


def build():
    start = time.perf_counter()
    rows, parts = data()
    version = "EfficientNet-B0@" + hashlib.sha256(CHECKPOINT.read_bytes()).hexdigest()
    stamp = signature(version)
    net = network()
    checkpoint = torch.load(CHECKPOINT, map_location="cpu", weights_only=True)
    if checkpoint["config"] != config:
        raise ValueError("Preprocessing mismatch")
    net.load_state_dict(checkpoint["state"])
    idx = construct(net, rows, parts["train"])
    tmp = INDEX.with_name("reference.tmp.npz")
    np.savez(tmp, **idx, stamp=stamp, version=version)
    os.replace(tmp, INDEX)
    elapsed = time.perf_counter() - start
    print("Indexed", idx["vectors"].shape, elapsed, flush=True)
    measures = []
    for i in parts["test"]:
        start = time.perf_counter()
        im = decode(ROOT / rows[i][0])
        order, _ = rank(idx, embed(net, [im])[0], digest(im))
        ms = (time.perf_counter() - start) * 1000
        relevant = idx["labels"][order] == rows[i][1]
        precision = relevant.cumsum() / np.arange(1, len(order) + 1)
        measures.append(
            [
                precision[4],
                relevant[:5].sum() / relevant.sum(),
                precision[relevant].mean(),
                ms,
            ]
        )
    result = dict(
        count=len(idx["ids"]),
        dimension=idx["vectors"].shape[1],
        queries=len(measures),
        build_s=elapsed,
        version=version,
        signature=stamp,
    )
    result.update(
        zip(
            ["precision5", "recall5", "map", "latency_ms"],
            np.mean(measures, axis=0).tolist(),
        )
    )
    (REPORTS / "retrieval.json").write_text(json.dumps(result, indent=2))
    print(result)


@lru_cache(1)
def load(stamp, mtime):
    with np.load(INDEX, allow_pickle=False) as z:
        if str(z["stamp"]) != stamp:
            raise ValueError()
        idx = {key: z[key] for key in z.files}
    rows, parts = data()
    if idx["ids"].tolist() != parts["train"]:
        raise ValueError()
    return idx, rows


def current(version):
    try:
        return load(signature(version), INDEX.stat().st_mtime_ns)
    except (OSError, KeyError, ValueError):
        raise HTTPException(503, "Missing or stale index. Run python -m backend.search")


@router.get("/index-status")
def status(request: Request):
    try:
        idx, _ = current(request.app.state.version)
        return dict(
            ready=True, count=len(idx["ids"]), dimension=idx["vectors"].shape[1]
        )
    except HTTPException as e:
        return dict(ready=False, detail=e.detail)


@router.get("/reference/{image_id}")
def reference(image_id: int, request: Request):
    idx, rows = current(request.app.state.version)
    if image_id not in idx["ids"]:
        raise HTTPException(404)
    buf = BytesIO()
    decode(ROOT / rows[image_id][0]).save(buf, "PNG")
    return Response(
        buf.getvalue(), media_type="image/png", headers={"Cache-Control": "no-store"}
    )


def find(net, version, raw, k, label):
    idx, _ = current(version)
    try:
        im = decode(BytesIO(raw))
    except Exception:
        raise HTTPException(422, "Invalid image")
    vec = embed(net, [im])[0]
    order, scores = rank(idx, vec, digest(im), label)
    return [
        dict(
            id=int(idx["ids"][j]),
            label=str(idx["labels"][j]),
            similarity=float(scores[j]),
        )
        for j in order[:k]
    ]


class Hit(BaseModel):
    id: int
    label: str
    similarity: float


@router.post("/similar", response_model=list[Hit])
async def similar(
    request: Request,
    k: int = Query(6, ge=1, le=24),
    label: str = "",
    analysis_id: str = "",
):
    if label and label not in classes:
        raise HTTPException(422, "Invalid class")
    from .history import get, update

    if analysis_id:
        get(analysis_id)
    from .uploads import read_image

    raw = await read_image(request)
    hits = await run_in_threadpool(
        find, request.app.state.net, request.app.state.version, raw, k, label
    )
    if analysis_id:
        if get(analysis_id).get("digest") != hashlib.sha256(raw).hexdigest():
            raise HTTPException(422, "Different query image")
        update(analysis_id, references=hits)
    return hits


if __name__ == "__main__":
    build()
