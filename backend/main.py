from contextlib import asynccontextmanager
from pathlib import Path
from io import BytesIO
from uuid import uuid4
from base64 import b64encode
import json
import numpy as np
from fastapi import FastAPI, Request, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.staticfiles import StaticFiles
from PIL import Image
from .model import network, classes, config, normalize, decode, torch

warning = "Research only. A qualified radiologist must make the clinical assessment. Scores are uncalibrated. Grad-CAM shows exploratory model attention, not tumor boundaries or clinical findings."


@asynccontextmanager
async def lifespan(app):
    app.state.net = None
    if Path("baseline.pt").exists():
        checkpoint = torch.load("baseline.pt", map_location="cpu", weights_only=True)
        if checkpoint["config"] != config:
            raise RuntimeError("Model configuration mismatch")
        net = network()
        net.load_state_dict(checkpoint["state"])
        app.state.net = net.requires_grad_(False)
    yield


app = FastAPI(lifespan=lifespan)
api = "/api/v1"


@app.get("/health")
def health():
    return dict(ready=app.state.net is not None)


@app.get(api + "/model-info")
def info():
    return dict(
        **health(),
        architecture="EfficientNet-B0",
        preprocessing=config,
        limitations=warning,
    )


@app.get(api + "/metrics")
def metrics():
    p = Path("reports/metrics.json")
    if not p.exists():
        raise HTTPException(404, "Evaluation unavailable")
    return json.loads(p.read_text())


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
    label = classes[index]
    result = dict(
        id=uuid4().hex,
        category=label,
        probabilities=dict(zip(classes, scores.detach().softmax(0).tolist())),
        status="Radiologist review pending",
        limitations=warning,
        recommendation="Review even when the model predicts notumor."
        if label == "notumor"
        else "Flagged for closer review based on model category.",
    )
    if visual:
        result.update(explain(features, scores[index], image))
    return result


@app.post(api + "/predict")
@app.post(api + "/explain")
async def upload(request: Request):
    if request.headers.get("content-type") not in ("image/jpeg", "image/png"):
        raise HTTPException(415, "Send raw JPEG or PNG bytes")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > 8 * 1024**2:
            raise HTTPException(413, "Maximum 8 MiB")
        raw.extend(chunk)
    return await run_in_threadpool(analyze, raw, request.url.path.endswith("/explain"))


if Path("dist").is_dir():
    app.mount("/", StaticFiles(directory="dist", html=True))
