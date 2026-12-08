#!/bin/bash

PORT="${API_PORT:-9000}"

if [ -n "$TLS_CERTIFICATE_PATH" ] && [ -n "$TLS_PRIVATE_KEY_PATH" ]; then
  PROTO="https"
else
  PROTO="http"
fi

# Python's standard library instead of curl, which the image no longer ships (only this
# Docker HEALTHCHECK used it; Kubernetes probes over HTTP). The TLS certificate is likely
# not issued for 127.0.0.1, so it is not verified (curl -k before). urlopen raises, and
# the script exits non-zero, on a connection error or an HTTP status >= 400.
exec python - "${PROTO}://127.0.0.1:${PORT}/api/app/about" <<'EOF'
import ssl
import sys
import urllib.request

urllib.request.urlopen(sys.argv[1], timeout=5, context=ssl._create_unverified_context())
EOF
