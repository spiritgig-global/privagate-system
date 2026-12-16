from fastapi.testclient import TestClient

from privagate_processing.app import app


def test_health_endpoint() -> None:
    response = TestClient(app).get("/healthz")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "python-processing",
    }
