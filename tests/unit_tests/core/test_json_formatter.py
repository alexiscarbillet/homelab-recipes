import json
import logging

from mealie.core.logger.json_formatter import JsonFormatter


def test_json_formatter_emits_structured_request_fields():
    record = logging.LogRecord(
        name="mealie.http",
        level=logging.INFO,
        pathname=__file__,
        lineno=12,
        msg="http_request",
        args=(),
        exc_info=None,
    )
    record.http_method = "GET"
    record.http_route = "/api/recipes/{slug}"
    record.http_status_code = 200
    record.duration_seconds = 0.125

    result = json.loads(JsonFormatter().format(record))

    assert result["message"] == "http_request"
    assert result["http_method"] == "GET"
    assert result["http_route"] == "/api/recipes/{slug}"
    assert result["http_status_code"] == 200
    assert result["duration_seconds"] == 0.125
