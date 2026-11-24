from prometheus_client import CollectorRegistry, Counter, Histogram, Info

REGISTRY = CollectorRegistry()

APP_INFO = Info(
    "homelab_recipes",
    "Homelab Recipes application information.",
    registry=REGISTRY,
)
APP_INFO.info({"app": "homelab-recipes"})

HTTP_REQUESTS = Counter(
    "homelab_recipes_http_requests",
    "HTTP requests served by Homelab Recipes.",
    labelnames=("method", "status", "route"),
    registry=REGISTRY,
)

HTTP_REQUEST_DURATION = Histogram(
    "homelab_recipes_http_request_duration_seconds",
    "HTTP request duration in seconds.",
    labelnames=("method", "route"),
    registry=REGISTRY,
)
