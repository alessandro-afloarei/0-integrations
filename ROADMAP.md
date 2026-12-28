# Roadmap

`0-integrations` is an open-source integrations library for Node 22+ that runs inside your own app with no hosted service.

## Goals

- **Breadth** — Grow the plain-data catalogue across major SaaS APIs and auth schemes.
- **Honest quality** — Keep declared specs clearly separated from live-tested replays.
- **Depth where it pays** — Add deep modules only where custom parsing, batching, or sync logic earns its keep.
- **Open seams** — Keep the handler, storage adapters, and React UI optional and replaceable.
- **One file per provider** — Provider facts live in `src/catalogue/<id>.ts`, never in a central `switch`.

## Next, in order

Each step ends with something an adopter can use. A system counts as done only once it ran against a real account.

1. **CRM, finished** — Salesforce, then Attio, Close and Zoho behind [`crmRecord`](docs/modules/crm.md); owners, stages, notes, tasks and activities; an empty field that says why it is empty.
2. **Fresh data, shaped per customer** — provider webhooks registered and renewed by the library and merged with polling; signed events to your own receivers; field mapping, custom fields and custom objects.
3. **Safe writes** — an error that says whether the write left; a key against duplicates on every write; writes in the common shape.
4. **Assistants** — approval for one risky call, rules that keep values away from the model, allow lists per customer and person.
5. **Operating it** — an event for every request with an OpenTelemetry adapter, open problems as a list, an audit trail, vault keys in a KMS, operator screens as React components.
6. **More categories** — ticketing, accounting, HR and recruiting, then files, chat and mail, each built the way CRM was.
7. **Enterprise systems** — sign-in with a signed JWT, Microsoft's business systems, ServiceNow, Workday and NetSuite, intake by SFTP and CSV.
8. **1.0** — the `verified` tier below, a threat model, a compatibility promise and an external security audit.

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
