import json
from backend.paths import MANIFEST, REPORTS, ROOT
import pytest
from fastapi.testclient import TestClient
from backend.main import app, decode, normalize, classes


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_flow(client):
    assert client.get("/health").json()["ready"]
    assert (
        client.get("/api/v1/model-info").json()["preprocessing"]["classes"] == classes
    )
    assert client.get("/api/v1/metrics").json()["classes"] == classes
    rows = json.loads(MANIFEST.read_text())
    split = json.loads((REPORTS / "split.json").read_text())
    sets = [set(rows[i][2] for i in ids) for ids in split.values()]
    assert len(set.union(*sets)) == sum(map(len, sets))
    for label in classes:
        path = ROOT / next(rows[i][0] for i in split["test"] if rows[i][1] == label)
        assert normalize(decode(path)).shape == (3, 224, 224)
        a, b = [
            client.post(
                "/api/v1/" + route,
                content=path.read_bytes(),
                headers={"content-type": "image/jpeg"},
            ).json()
            for route in ("predict", "explain")
        ]
        assert a["probabilities"] == b["probabilities"]
        assert sum(a["probabilities"].values()) == pytest.approx(1)
        assert b["category"] == max(a["probabilities"], key=a["probabilities"].get)
        assert "radiologist" in b["limitations"] and "pending" in b["status"]
        assert len(set(b[k] for k in ("original", "overlay", "heatmap"))) == 3


def test_invalid(client):
    for body, mime, status in [
        (b"bad", "image/png", 422),
        (b"", "text/plain", 415),
        (bytes(8388609), "image/jpeg", 413),
    ]:
        assert (
            client.post(
                "/api/v1/predict", content=body, headers={"content-type": mime}
            ).status_code
            == status
        )
