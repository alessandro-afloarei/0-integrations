# Documentation

## Human-readable guides

Start here to use or contribute to `0-integrations`:

- [README](../README.md) — Install, quickstart, and module overview
- [Providers](providers.md) — Generated index of all 362 providers (each links to `docs/providers/<id>.md`)
- [Roadmap](../ROADMAP.md) — Goals, architecture layers, tiers, and phases
- [Contributing](../CONTRIBUTING.md) — Setup, checks, and adding a provider in 5 steps
- [Reference app](../examples/reference-app/README.md) — Minimal Node HTTP wiring
- [Security](../SECURITY.md) — Private vulnerability reporting

### Module docs (`docs/modules/`)

- **Getting started:** [`handler`](modules/handler.md), [`react`](modules/react.md), [`screen`](modules/screen.md), [`postgres`](modules/postgres.md), [`redis`](modules/redis.md)
- **Core primitives:** [`client`](modules/client.md), [`connect`](modules/connect.md), [`oauth`](modules/oauth.md), [`credentials`](modules/credentials.md), [`vault`](modules/vault.md), [`webhooks`](modules/webhooks.md), [`sync`](modules/sync.md), [`paginate`](modules/paginate.md), [`catalogue`](modules/catalogue.md), [`errors`](modules/errors.md), [`testing`](modules/testing.md), [`mailbox`](modules/mailbox.md)
- **Deep provider modules:** See the [provider modules table](../README.md#providers)

## Long reference docs (for LLMs & maintainers)

These files are exhaustive specifications and ledgers meant primarily for coding agents and maintainers:

- [Catalogue entry rules](entry-rules.md) — Complete entry authoring checklist, table-test rules, and recording spec
- [Entries and engine design](design/entries-and-engine.md) — Full internal architecture spec and category templates (~2,100 lines)
- [Waiting list](waiting-list.md) — Unsupported provider mechanisms and partial entries with doc citations (~1,280 lines)
- [Changelog](../CHANGELOG.md) — Full release history and breaking-change migrations
