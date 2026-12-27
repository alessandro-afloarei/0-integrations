# Roadmap

`0-integrations` is an open-source integrations library for Node 22+ that runs inside your own app with no hosted service.

## Goals

- **Breadth** — Grow the plain-data catalogue across major SaaS APIs and auth schemes.
- **Honest quality** — Keep declared specs clearly separated from live-tested replays.
- **Depth where it pays** — Add deep modules only where custom parsing, batching, or sync logic earns its keep.
- **Open seams** — Keep the handler, storage adapters, and React UI optional and replaceable.
- **One file per provider** — Provider facts live in `src/catalogue/<id>.ts`, never in a central `switch`.

## Not planned

- Hosted service or dashboard.
- Running user-written integration scripts or unified CRM data models that hide provider fields.
- Hosting an MCP server or agent tools for you: [`mcp`](docs/modules/mcp.md) and [`tools`](docs/modules/tools.md) run inside your app.
- Non-Node runtimes (`catalogue.json` is exported for other tools).

## Tiers

| Tier | What it proves |
|---|---|
| `declared` | Based on provider docs. Passes schema and table tests and an end-to-end sweep using fakes derived from the entry. |
| `recorded` | A real test-account sign-in and first business call replay cleanly (OAuth requires a real code exchange). |
| `verified` (planned) | Nightly live check passes in CI (drops a tier after two consecutive failures). |

Every catalogue entry currently reports `declared`. All bundled `src/catalogue/*.recording.json` fixtures are synthetic until replaced with live test-account captures; real replays are listed per sign-in and operation on each provider's page in [`docs/providers.md`](docs/providers.md).
