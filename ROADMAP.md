# Roadmap

`0-integrations` aims to be the most comprehensive open-source integrations library for Node 22+: running inside your own app, with no hosted service and no account to create.

For each service, it covers:
- **Sign-in** (OAuth 2, API keys, Basic, token/session flows, SigV4)
- **Credential storage & token refresh** (envelope encryption, locked refresh)
- **Authenticated reads & writes** (typed operations, raw HTTP, pagination, resumable sync)
- **Incoming webhooks** (signature verification, deduplication, challenge handshakes)

## Where it is today

- **Core engine & adapters:** `catalogue`, `connect`, `client`, `oauth`, `credentials`, `vault`, `webhooks`, `paginate`, `sync`, `errors`, `testing`, plus the Web `handler`, `postgres`, `redis`, framework-free `screen`, and unstyled `react` UI.
- **Catalogue:** 362 declared entries in [`docs/providers.md`](docs/providers.md), each with generated docs, derived fakes, and automatic e2e sweep coverage.
- **Deep modules:** 17 hand-written provider modules with test fakes. The provider guide links each module and lists any test-account replays separately.
- **Tooling:** `pnpm new <id>` scaffolder and live test-account recorder. Missing mechanisms live on the [waiting list](docs/waiting-list.md).

## Goals

1. **Breadth** — 300+ entries at first public release, growing to 1,000+ across all major auth schemes.
2. **Honest quality** — Every entry carries a visible tier; nothing claims more than it proves.
3. **Depth where it pays** — 20–30 deep modules for CRM, tasks, mail/calendar, meeting recorders, and chat.
4. **Batteries included, seams open** — Ready-made handler, Postgres/Redis adapters, and React UI, all optional and replaceable.
5. **One place per provider** — All provider facts live in or beside the entry, never in a central `switch`.

## Not planned

- Hosted service, dashboard, managed scheduler, or record store.
- Running user-written integration scripts.
- Unified CRM/data models that hide provider field names.
- MCP servers or agent tool hosting (apps can build those on top).
- Other runtimes or languages (Node 22+ TypeScript only; `catalogue.json` is exported for other tools).

## Architecture layers

```text
adapters        handler · screen · react · postgres · redis
deep modules    <provider> (typed reads/writes, parsed webhooks, fake, recordings)
catalogue       catalogue/<provider> (one plain-data entry each, tiered)
core            connect · client · oauth · credentials · vault · paginate · webhooks · sync · errors · testing
```

Each layer depends only on layers below it, and every piece can be used standalone.

## Tiers

| Tier | What it proves |
|---|---|
| `declared` | Passes the entry schema, table tests, and derived-fake e2e sweep |
| `recorded` | A real sign-in and first business call replay for the named credential and operation. An OAuth claim requires an actual code exchange. |
| `verified` (planned) | A live check for that path passes in nightly CI (drops a tier after two consecutive failures). |

The catalogue reports `declared` for every entry. The [provider guide](docs/providers.md) lists individual replays. A supplied access token proves only the API calls it makes. An identity-only capture leaves business reads untested. The initial workflow checks for Linear, Slack, Stripe, Google Drive, Zoom and Help Scout use controlled responses. Live test-account captures are still needed.

Hand-written synthetic recordings test code paths but leave an entry at `declared`.

## Phases

| # | Phase | Status / Done when |
|---|---|---|
| 0 | Open-source readiness | **Done** — Apache 2.0 license, contributor docs, security policy, issue templates |
| 1 | Entry format & generic engine | **Done (0.14.0)** — Declarative entries, inferred typed client, table tests, paging, webhooks, retries, derived fakes, recorder, scaffolder |
| 2 | Breadth | **In progress** — 362 declared entries shipped. Work toward 100+ providers with at least one recorded sign-in and business read. |
| 3 | Adapters | **Done** — Web `handler`, `postgres`, and `redis` subpaths |
| 4 | Connect screen | **Done** — Framework-free `screen` and unstyled `react` UI with DOM interaction tests |
| 5 | Sync & deep modules | **In progress** — Resumable `sync` and `since` incremental reads done; expanding `since` entries and growing deep modules to 20–30 |
| 6 | Public release | **Done (0.14.0+)** — Generated per-provider docs and npm releases; docs site and announcement next |

## Licensing

Licensed under **Apache License 2.0**. Only Apache 2.0 or MIT code may be copied (credited in `NOTICE` and file headers). Provider facts come from each provider's own documentation.
