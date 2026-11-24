from fastapi.testclient import TestClient


def test_metrics_endpoint_exposes_request_metrics_without_counting_itself(api_client: TestClient):
    assert api_client.get("/does-not-exist").status_code == 404

    response = api_client.get("/metrics")

    assert response.status_code == 200
    assert "text/plain" in response.headers["content-type"]
    assert b"homelab_recipes_info" in response.content
    assert b"homelab_recipes_http_requests_total" in response.content
    assert b'route="/metrics"' not in response.content
