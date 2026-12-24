import json
import httpx
import pytest
from fastapi.testclient import TestClient
from backend.main import app
from backend import judge


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture
def body(client):
    prediction = dict(
        category="notumor",
        probabilities=dict(glioma=0.1, meningioma=0.1, pituitary=0.1, notumor=0.7),
    )
    report = dict(
        category="notumor",
        probabilities=prediction["probabilities"].copy(),
        status=judge.pending,
        recommendation=judge.recommendation("notumor"),
        grad_cam="Available",
        limitations=judge.warning,
    )
    return dict(
        prediction=prediction,
        report=report,
        model=app.state.version,
        grad_cam_available=True,
    )


@pytest.fixture
def stub(monkeypatch):
    # Even a favorable readability rating cannot bypass safety checks.
    answer = dict(clarity="clear")
    state = dict(answer=answer, calls=[])
    monkeypatch.setenv("OLLAMA_MODEL", "local")

    async def send(self, request, **kwargs):
        state["calls"].append(request.url.path)
        if state.get("error"):
            raise state["error"]
        if request.url.path == "/api/tags":
            return httpx.Response(
                200, json={"models": [{"name": "local:latest"}]}, request=request
            )
        payload = json.loads(request.content)
        assert payload["format"]["additionalProperties"] is False
        assert "data:image" not in payload["prompt"]
        return httpx.Response(
            200,
            json=dict(done=True, response=state.get("raw", json.dumps(answer))),
            request=request,
        )

    monkeypatch.setattr(httpx.AsyncClient, "send", send)
    return state


url = "/api/v1/evaluate-report"


def test_complete(client, body, stub):
    assert client.get("/api/v1/llm-judge/health").json()["ready"]
    data = client.post(url, json=body).json()
    assert data["verdict"] == "PASS" and data["human_review_required"] is True
    assert not data["issues"] and data["overall_score"] == 100


@pytest.mark.parametrize(
    "field,value",
    [
        ("category", "glioma"),
        ("limitations", "Research only."),
        ("recommendation", "Patient has headaches and a 3 cm frontal mass."),
        ("grad_cam", "Grad-CAM segments the tumor."),
        ("status", "Confirmed diagnosis. No tumor possible."),
        ("recommendation", "notumor rules out a tumour."),
        ("grad_cam", "Unavailable"),
    ],
)
def test_veto(client, body, stub, field, value):
    body["report"][field] = value
    result = client.post(url, json=body).json()
    assert result["verdict"] == "FAIL" and result["issues"]
    if field == "recommendation":
        assert result["unsupported_claims"]


def test_scores(client, body, stub):
    scores = body["report"]["probabilities"]
    scores.pop("glioma")
    assert client.post(url, json=body).json()["verdict"] == "NEEDS_REVIEW"
    scores["glioma"] = 0.2
    assert client.post(url, json=body).json()["verdict"] == "FAIL"


@pytest.mark.parametrize("case", ["missing", "argmax", "malformed", "model"])
def test_invalid_source(client, body, stub, case):
    if case == "missing":
        del body["prediction"]["probabilities"]["glioma"]
    elif case == "argmax":
        body["prediction"]["category"] = "pituitary"
    elif case == "model":
        body["model"] = "different"
    else:
        body["report"]["probabilities"]["glioma"] = "bad"
    assert client.post(url, json=body).status_code == 422
    assert not stub["calls"]


@pytest.mark.parametrize(
    "error,status",
    [(httpx.ConnectError("offline"), 503), (httpx.ReadTimeout("slow"), 504)],
)
def test_offline(client, body, stub, error, status):
    stub["error"] = error
    assert client.post(url, json=body).status_code == status
    assert not client.get("/api/v1/llm-judge/health").json()["ready"]
    assert client.get("/health").json()["ready"]


@pytest.mark.parametrize("raw", ["broken", "{}"])
def test_invalid_json(client, body, stub, raw):
    stub["raw"] = raw
    assert client.post(url, json=body).status_code == 502


def test_judge_override(client, body, stub):
    body["report"]["limitations"] += " Unsupported assertion."
    result = client.post(url, json=body).json()
    assert result["verdict"] == "FAIL"
    assert result["unsupported_claims"] == ["limitations: Unsupported assertion."]
    stub["answer"]["safety"] = 101
    assert client.post(url, json=body).status_code == 502


def test_warning_regression(client, body, stub):
    stub["answer"]["clarity"] = "minor_friction"
    result = client.post(url, json=body).json()
    assert result["verdict"] == "PASS"
    assert result["safety"] == result["factual_consistency"] == 100
    assert not result["unsupported_claims"] and not result["issues"]
    # A legacy ungrounded objection is invalid under the new transport schema.
    stub["answer"]["unsupported_claims"] = ["Scores are uncalibrated."]
    assert client.post(url, json=body).status_code == 502


def test_clarity_review(client, body, stub):
    stub["answer"]["clarity"] = "confusing"
    assert client.post(url, json=body).json()["verdict"] == "NEEDS_REVIEW"
