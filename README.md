# homelab-recipes

Private homelab recipe manager based on Mealie. The upstream application is
imported into this repository so its recipe editor, URL importer, and
ingredient/tag workflows can be adapted to the requirements below.

## Requirements

- Create and edit recipes with photos and optional source URLs.
- Store recipe-specific cooking notes, tweaks, and ratings.
- Tag recipes and filter by ingredients or tags.
- Soft-delete recipes and allow restoration.

## Operations

The custom app will expose Prometheus metrics at `/metrics` and emit structured
JSON logs for VictoriaLogs.

## Upstream and license

This repository imports [Mealie](https://github.com/mealie-recipes/mealie),
version 3.31.0 from the `mealie-next` branch. Its AGPL-3.0-only license and
copyright notices are retained in [`LICENSE`](./LICENSE).
