# homelab-recipes

Private homelab recipe manager based on Mealie. The upstream application is
imported into this repository so its editor, URL importer, and ingredient/tag
workflows can be adapted without publishing or mirroring upstream-derived code.

## Features

- Create and edit recipes with photos and optional source URLs.
- Keep recipe-specific notes, comments, cooking tweaks, and ratings.
- Organize recipes with tags and filter by ingredients or tags.
- Move recipes to Trash and restore them without removing their images or notes.

## Observability

Prometheus can scrape `/metrics`. Production logs are JSON on stdout and in the
rotating application log, suitable for VictoriaLogs. HTTP request metrics and
logs use route templates rather than request URLs, so query values are not
included in those telemetry records.

## Upstream and license

This repository imports [Mealie](https://github.com/mealie-recipes/mealie),
version 3.31.0 from the `mealie-next` branch. Its AGPL-3.0-only license and
copyright notices are retained in [`LICENSE`](./LICENSE). Keep the upstream
copyright notices and comply with the AGPL when distributing this application.
