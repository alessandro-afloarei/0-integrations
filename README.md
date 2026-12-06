<div align="center">

# 0-integrations

**Sign-in, token refresh, typed API calls, pagination, and webhooks for 360+ services — inside your own Node app.**

[Providers](docs/providers.md) · [Docs](docs/README.md) · [Quickstart](#quickstart) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

[![npm](https://img.shields.io/npm/v/0-integrations)](https://www.npmjs.com/package/0-integrations)
[![License](https://img.shields.io/badge/license-Apache_2.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](package.json)

</div>

`0-integrations` is an open-source TypeScript library that runs in-process inside your app. There is no hosted service, no proxy server, and no external account to create.

## Install

```sh
pnpm add 0-integrations
```

Requires **Node 22+** and **ESM**. Import each module by subpath (no root barrel); TypeScript declarations are the API reference.

## How it works

Every provider is a plain-data **entry** (`src/catalogue/<id>.ts`) describing sign-in, account lookup, error handling, pagination, webhooks, and typed operations. One generic engine runs every entry:

1. **Mount the handler** (`0-integrations/handler`) for OAuth 2, API key, and token sign-ins, encrypted storage, webhooks, and connection management.
2. **Render the connect screen** (`0-integrations/react` or `0-integrations/screen`) automatically from your configured providers.
3. **Call APIs with typed clients** (`0-integrations/client`) with automatic token refresh, retries, pagination, and resumable `sync`.

Providers that need custom logic (rich parsing, incremental reads, or hosted sign-in) also ship a **deep module** and a test fake at `<id>/fake`.

## Quickstart

Mount one Web handler once to connect accounts, seal secrets, refresh tokens, and open typed clients:

```ts
import postgres from 'postgres'; // or pg: one line either way
import { linear } from '0-integrations/catalogue/linear';
import { integrations } from '0-integrations/handler';
import { postgresKeys, postgresStore, type Query } from '0-integrations/postgres';
import { keySource } from '0-integrations/vault';

const sql = postgres(env.DATABASE_URL);
const query: Query = (text, params) => sql.unsafe(text, params);

export const app = integrations({
  entries: [linear],
  baseUrl: 'https://app.example.com/api/integrations', // where the handler is mounted
  store: postgresStore(query), // tables from 0-integrations/postgres.sql + postgres-002.sql
  keys: postgresKeys(query),
  keySource: keySource({ 1: process.env.INTEGRATIONS_KEK_1 }), // openssl rand -base64 32
  oauth: { linear: { client: { clientId: env.LINEAR_CLIENT_ID, clientSecret: env.LINEAR_CLIENT_SECRET } } },
  user: request => session(request), // your session: { tenantId, ownerId }, or null
  returnTo: '/settings/integrations',
  onRevokeFailed: error => { report(error); },
});

// Next.js (app/api/integrations/[...all]/route.ts):
export const GET = app.handler, POST = app.handler, DELETE = app.handler;

// Open a typed client for the signed-in user:
const api = await app.open(linear, connectionId, owner); // null if not theirs
const issue = await api?.issues.get({ id: issueId });
```

**Setup steps:**
1. Apply `0-integrations/postgres.sql` and `0-integrations/postgres-002.sql` with your migration tool ([postgres](docs/modules/postgres.md)), or use `memoryStore()` and `memoryKeys()` from [`testing`](docs/modules/testing.md) to try locally.
2. Register `https://app.example.com/api/integrations/callback/linear` as your OAuth redirect URI.
3. Start an OAuth connect with a `POST` form to `/api/integrations/connect/<id>` (include any extra fields from `GET /api/integrations/providers`, such as Shopify's `shop`):

```html
<form method="post" action="/api/integrations/connect/shopify">
  <input name="shop" required> <button>Connect Shopify</button>
</form>
```

See [`handler`](docs/modules/handler.md) for routes, security rules, pinned values, and the plain Node HTTP bridge.

## Connect UI

Drop in the unstyled React connect screen at your `returnTo` route ([`react`](docs/modules/react.md)):

```tsx
import { Connect } from '0-integrations/react';

export default function Integrations() {
  return <Connect base="/api/integrations" />;
}
```

Not using React? Build any UI on [`screen`](docs/modules/screen.md) with zero dependencies.

## Using primitives directly

You can also use `connect` and `client` standalone without the handler:

```ts
// 1. Connect an API-key provider (see docs/modules/connect.md for OAuth 2 & token flows)
import { signInWith } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';
import { finishConnect, startConnect } from '0-integrations/connect';

const key = signInWith(attio, 'key'); // Attio defaults to OAuth 2; narrow to API key
const { fields } = await startConnect(key); // form fields to render
const { secret, account } = await finishConnect(key, { secret: { apiKey }, fetch });
// secret: { apiKey } to seal; account: { id, name }. Invalid keys throw ProviderHttpError('rejected').
```

```ts
// 2. Call typed operations or raw HTTP
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';

const api = client(notion, { token: apiKey });
const page = await api.pages.markdown({ pageId }); // typed: { markdown: string; truncated: boolean }
const me = await api.json('/users/me'); // raw authenticated call with classified errors
```

For OAuth 2 token refresh, pass a `token` function ([`client`](docs/modules/client.md)). For `token` providers (Zoom, PayPal, Metabase), pass `tokenSource(entry, { secret, values })` from [`oauth`](docs/modules/oauth.md).

## Providers

Browse all **362 providers** in [`docs/providers.md`](docs/providers.md) (generated from [`src/catalogue/`](src/catalogue) and exported as `0-integrations/catalogue/<id>` and `0-integrations/catalogue.json`). Missing engine mechanisms are tracked in the [waiting list](docs/waiting-list.md).

These 17 providers also ship a dedicated **deep module** and test fake (`0-integrations/<id>/fake`):

| Module | Auth | Reads | Writes | Webhooks |
|---|---|---|---|---|
| [Aircall](docs/modules/aircall.md) | Key | Calls, transcripts | — | — |
| [Apollo](docs/modules/apollo.md) | Key | People and company enrichment | — | — |
| [Attio](docs/modules/attio.md) | Key | Records, notes, members | — | — |
| [Breakcold](docs/modules/breakcold.md) | Key | Workspaces, records, notes, meetings | — | Signature, delivery ID |
| [Exa](docs/modules/exa.md) | Key | Web search | — | — |
| [Fathom](docs/modules/fathom.md) | Key | Meetings, transcripts | — | — |
| [Firecrawl](docs/modules/firecrawl.md) | Key | Site maps, page scrapes | — | — |
| [Fireflies](docs/modules/fireflies.md) | Key | Transcripts, search | — | Signature, event |
| [GitHub](docs/modules/github.md) | Key | Repositories, issues, pull requests | — | — |
| [Google](docs/modules/google.md) | OAuth | Gmail, Google Calendar | — | Calendar push token |
| [Granola](docs/modules/granola.md) | Key | Notes, transcripts | — | — |
| [HubSpot](docs/modules/hubspot.md) | OAuth | CRM objects, associations, stages, owners, stage history | — | — |
| [Lusha](docs/modules/lusha.md) | Key | Person and company lookups, credits | — | — |
| [Microsoft](docs/modules/microsoft.md) | OAuth | Outlook mail and calendar | — | — |
| [Notion](docs/modules/notion.md) | Key | Shared pages, page text | — | — |
| [Slack](docs/modules/slack.md) | OAuth | Channels | Post message | Signature, challenge |
| [Unipile](docs/modules/unipile.md) | Key + hosted sign-in | Accounts, mail, calendars | Delete account | — |

## Core modules

| Module | Purpose |
|---|---|
| [`handler`](docs/modules/handler.md) | Web handler for sign-in, webhooks, and connections (`open`, `disconnect`) |
| [`client`](docs/modules/client.md) | Typed entry operations, raw `json`/`request`/`paginate`, and resumable `walk` |
| [`connect`](docs/modules/connect.md) | `startConnect` and `finishConnect` for OAuth 2, API key, and token flows |
| [`oauth`](docs/modules/oauth.md) | Consent URLs, code exchange, refresh, revoke, PKCE, and `tokenSource` |
| [`credentials`](docs/modules/credentials.md) | Secret reading and locked OAuth token refresh (`lockFrom`) |
| [`vault`](docs/modules/vault.md) | Envelope encryption of JSON secrets with per-tenant data keys |
| [`webhooks`](docs/modules/webhooks.md) | Signature verification (HMAC, Ed25519, RSA, Standard Webhooks, Basic, token), delivery IDs, and challenges |
| [`sync`](docs/modules/sync.md) | Resumable, lease-guarded paged sync for cron, queues, and serverless jobs |
| [`paginate`](docs/modules/paginate.md) | Page walker with cursor-repeat protection for deep modules |
| [`catalogue`](docs/modules/catalogue.md) | `defineProvider`, `signInWith`, and entry types |
| [`screen`](docs/modules/screen.md) | Framework-free connect UI client and localized status messages |
| [`react`](docs/modules/react.md) | Unstyled React connect screen (optional peer dependency) |
| [`postgres`](docs/modules/postgres.md) | Postgres `ConnectionStore` and `Keys` adapter over your own SQL client |
| [`redis`](docs/modules/redis.md) | Redis `Keys` adapter over `ioredis` or `redis` |
| [`errors`](docs/modules/errors.md) | Coded errors (`ProviderHttpError`, `GrantRevoked`) that never leak secrets or bodies |
| [`testing`](docs/modules/testing.md) | Derived fakes (`fakeProvider`, `fakeDelivery`), in-memory stores, and store contract tests |
| [`mailbox`](docs/modules/mailbox.md) | Shared mail and calendar interface across Google, Microsoft, and Unipile |

### Storage seams

The library bundles no database driver. You plug in three small seams:

- **`ConnectionStore`** — stores connections and wrapped tenant keys (`postgresStore` or `memoryStore`).
- **`Keys`** — expiring single-use keys for OAuth states, webhook dedupe, and refresh locks (`postgresKeys`, `redisKeys`, or `memoryKeys`).
- **`KeySource`** — versioned 32-byte key-encryption keys (`keySource({ 1: kek })`).

Verify any custom implementation with `checkConnectionStore` and `checkKeys` from [`testing`](docs/modules/testing.md).

## Repository layout

```text
src/
  catalogue/          362 plain-data provider entries (0-integrations/catalogue/<id>)
  <provider>/         17 deep provider modules and fakes
  *.ts                Core engine, handler, vault, sync, adapters, and tests
docs/                 Guides, module docs, provider pages, and LLM/design specs
examples/
  reference-app/      Minimal Node HTTP app exercised by the e2e suite
e2e/                  End-to-end sweep, wire mechanism tests, and emulator cross-checks
```

## Links

- [docs/README.md](docs/README.md) — Documentation map (human guides vs. long LLM specs)
- [ROADMAP.md](ROADMAP.md) — Goals, layers, tiers, and release phases
- [CONTRIBUTING.md](CONTRIBUTING.md) — Setup, checks, and adding a provider in 5 steps
- [examples/reference-app](examples/reference-app) — Working Node HTTP reference wiring
- [SECURITY.md](SECURITY.md) — Private vulnerability reporting
- [CHANGELOG.md](CHANGELOG.md) — Release history and breaking-change migrations

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
