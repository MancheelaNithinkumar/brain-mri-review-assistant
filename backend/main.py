from contextlib import asynccontextmanager
from .paths import CHECKPOINT, REPORTS, DIST
from io import BytesIO
from starlette.middleware.trustedhost import TrustedHostMiddleware
from base64 import b64encode
import json
import numpy as np
from fastapi import FastAPI, Request, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from PIL import Image
from .model import network, classes, config, normalize, decode, torch

from hashlib import sha256
from . import history, batch, search, chat
from .uploads import read_image
from fastapi.responses import FileResponse
from .judge import router, warning


@asynccontextmanager
async def lifespan(app):
    app.state.net = None
    app.state.version = None
    if CHECKPOINT.exists():
        checkpoint = torch.load(CHECKPOINT, map_location="cpu", weights_only=True)
        if checkpoint["config"] != config:
            raise RuntimeError("Model configuration mismatch")
        net = network()
        net.load_state_dict(checkpoint["state"])
        app.state.net = net.requires_grad_(False)
        app.state.version = (
            "EfficientNet-B0@" + sha256(CHECKPOINT.read_bytes()).hexdigest()
        )
    yield


app = FastAPI(lifespan=lifespan)
app.add_middleware(
    TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"]
)


@app.middleware("http")
async def privacy(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    response.headers["Referrer-Policy"] = "no-referrer"
    return response


app.include_router(router)
app.include_router(history.router)
app.include_router(batch.router)
app.include_router(search.router)
app.include_router(chat.router)
api = "/api/v1"


@app.get("/health")
def health():
    return dict(ready=app.state.net is not None)


@app.get(api + "/model-info")
def info():
    return dict(
        **health(),
        architecture="EfficientNet-B0",
        model=app.state.version,
        preprocessing=config,
        limitations=warning,
    )


@app.get(api + "/metrics")
def metrics():
    p = REPORTS / "metrics.json"
    if not p.exists():
        raise HTTPException(404, "Evaluation unavailable")
    return dict(
        **json.loads(p.read_text()),
        split={
            k: len(v)
            for k, v in json.loads((REPORTS / "split.json").read_text()).items()
        },
    )


def png(im):
    buffer = BytesIO()
    im.save(buffer, "PNG")
    return "data:image/png;base64," + b64encode(buffer.getvalue()).decode()


def explain(features, score, image):
    (gradient,) = torch.autograd.grad(score, features)
    cam = (gradient.mean((2, 3), keepdim=True) * features.detach()).sum(1).relu()
    cam = torch.nn.functional.interpolate(
        cam[:, None], image.size, mode="bilinear", align_corners=False
    )[0, 0]
    level = (cam / cam.max().clamp_min(1e-10)).numpy()
    heat = Image.fromarray(
        (
            255
            * np.stack(
                [
                    np.minimum(2 * level, 1),
                    np.maximum(2 * level - 1, 0),
                    0.35 * (1 - level),
                ],
                2,
            )
        ).astype("uint8")
    )
    return dict(
        original=png(image),
        heatmap=png(heat),
        overlay=png(Image.blend(image, heat, 0.45)),
    )


def analyze(raw, visual):
    try:
        image = decode(BytesIO(raw))
    except (
        ValueError,
        OSError,
        SyntaxError,
        Image.DecompressionBombError,
        OverflowError,
    ) as exc:
        raise HTTPException(
            422, "Use a single JPEG or PNG, 32 to 4096 pixels per side"
        ) from exc
    net = app.state.net
    if net is None:
        raise HTTPException(503, "Model unavailable")
    features = net.features(normalize(image)[None]).requires_grad_(visual)
    scores = net.classifier(net.avgpool(features).flatten(1))[0]
    index = int(scores.argmax())
    result = batch.summary(scores.detach(), app.state.version)
    if visual:
        result.update(explain(features, scores[index], image))
    result["grad_cam_available"] = bool(result.get("heatmap") and result.get("overlay"))
    return result


@app.post(api + "/predict")
@app.post(api + "/explain")
async def upload(request: Request, retain: bool = False):
    raw = await read_image(request)
    result = await run_in_threadpool(
        analyze, raw, request.url.path.endswith("/explain")
    )
    if result["grad_cam_available"]:
        result.update(
            history.save(dict(result, digest=sha256(raw).hexdigest()), retain)
        )
    return result


if DIST.is_dir():

    def spa():
        return FileResponse(DIST / "index.html")

    for path in "analysis analysis/{id} dashboard history batch batch/{id} chat search settings about evaluation llm-judge".split():
        app.add_api_route("/" + path, spa, methods=["GET"], include_in_schema=False)
    app.mount("/", StaticFiles(directory=DIST, html=True))
