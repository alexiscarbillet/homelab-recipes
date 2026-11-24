import json
import logging
from datetime import UTC, datetime


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry = {
            "timestamp": datetime.fromtimestamp(record.created, tz=UTC).isoformat(timespec="milliseconds"),
            "level": record.levelname.lower(),
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "line": record.lineno,
        }

        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)

        for key in (
            "http_method",
            "http_route",
            "http_status_code",
            "http_exception_type",
            "duration_seconds",
        ):
            if hasattr(record, key):
                entry[key] = getattr(record, key)

        return json.dumps(entry, ensure_ascii=True, default=str)
