<div align="center">

# 0-integrations

**Connect to 360+ services from your own Node app.**

[Providers](docs/providers.md) · [Docs](docs/README.md) · [Quickstart](#quickstart) · [Roadmap](ROADMAP.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

[![npm](https://img.shields.io/npm/v/0-integrations)](https://www.npmjs.com/package/0-integrations)
[![License](https://img.shields.io/badge/license-Apache_2.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen.svg)](package.json)

</div>

`0-integrations` handles sign-in, token refresh, paginated API calls, and webhooks inside your own Node 22+ app. You use your own provider accounts and store credentials in your own database.

## Install

```sh
pnpm add 0-integrations
```

Requires **Node 22+** and **ESM**. Import each module by subpath (no root barrel); TypeScript types are the API reference.

## How it works

Each provider is a plain-data **entry** (`src/catalogue/<id>.ts`) describing sign-in, account lookup, errors, pagination, webhooks, and typed operations. One generic engine runs every entry:

1. **Mount the handler** (`0-integrations/handler`) for OAuth 2, API key, and token sign-ins, encrypted storage, webhooks, and connection lifecycle.
2. **Render the connect UI** (`0-integrations/react` or `0-integrations/screen`) from your configured providers.
3. **Call APIs** (`0-integrations/client`) with automatic token refresh, retries, pagination, and resumable `sync`.

Providers needing custom parsing, incremental sync, or hosted sign-in also ship a **deep module** and test fake (`0-integrations/<id>/fake`).

## Quickstart

Connect Linear and list a team's issues in one Node process. Register `http://localhost:3000/api/integrations/callback/linear` in your [Linear OAuth app](https://linear.app/developers/oauth-2-0-authentication).

```ts
import { randomBytes } from 'node:crypto';
import { linear } from '0-integrations/catalogue/linear';
import { integrations, type Integrations, type IntegrationsConfig, type Owner } from '0-integrations/handler';
import type { OAuthClient } from '0-integrations/oauth';
import { memoryKeys, memoryStore } from '0-integrations/testing';
import { keySource } from '0-integrations/vault';

export function linearApp(user: IntegrationsConfig['user'], client: OAuthClient<typeof linear>) {
  return integrations({
    entries: [linear],
    baseUrl: 'http://localhost:3000/api/integrations',
    store: memoryStore(),
    keys: memoryKeys(),
    keySource: keySource({ 1: randomBytes(32) }),
    oauth: { linear: { client } },
    user,
    returnTo: '/settings/integrations',
    onRevokeFailed: () => { console.error('Linear could not revoke the grant'); },
  });
}

export async function* teamIssues(app: Integrations, owner: Owner, connectionId: string, teamId: string) {
  const api = await app.open(linear, connectionId, owner);
  if (!api) throw new Error('Connection unavailable');
  yield* api.issues.list({ teamId });
}
```

Create `const app = linearApp(session, { clientId, clientSecret })` once at startup, where `session(request)` returns `{ tenantId, ownerId }` or `null`. Mount `app.handler` for `GET`, `POST`, and `DELETE` under `/api/integrations/*` ([Node example](examples/reference-app/app.ts)).

Serve this form on the same origin:

```html
<form method="post" action="/api/integrations/connect/linear">
  <button>Connect Linear</button>
</form>
```

After consent, read `connected` from `/settings/integrations` with [`readLanding`](docs/modules/screen.md), then pass that ID and owner to `teamIssues` (get a team ID from [`api.teams.list()`](docs/providers/linear.md)).

**Before deploying**, replace the in-memory stores and temporary key with [Postgres](docs/modules/postgres.md) (or [Redis](docs/modules/redis.md) for keys) and a persistent 32-byte key. See [`handler`](docs/modules/handler.md) for production setup and providers with extra fields (such as [Shopify](docs/providers/shopify.md)).

## Connect UI

Drop in the unstyled React connect screen at your `returnTo` route ([`react`](docs/modules/react.md)):

```tsx
import { Connect } from '0-integrations/react';

export default function Integrations() {
  return <Connect base="/api/integrations" />;
}
```

Not using React? Build any UI with zero dependencies on [`screen`](docs/modules/screen.md).

## Using primitives directly

You can call `connect` and `client` standalone without the handler:

```ts
import { signInWith } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';
import { finishConnect, startConnect } from '0-integrations/connect';

// Connect an API-key provider (narrow Attio from OAuth 2 to API key):
const key = signInWith(attio, 'key');
const { fields } = await startConnect(key);
const { secret, account } = await finishConnect(key, { secret: { apiKey: attioKey }, fetch });

// Call typed operations or raw HTTP:
const api = client(notion, { token: notionKey });
const page = await api.pages.markdown({ pageId });
const me = await api.json('/users/me');
```

See [`client`](docs/modules/client.md), [`connect`](docs/modules/connect.md), and [`oauth`](docs/modules/oauth.md) for OAuth 2 refresh and `token` providers.

## Providers

Browse the [provider catalogue](docs/providers.md) (exported as `0-integrations/catalogue/<id>` and `0-integrations/catalogue.json`). Entries are declared from official provider documentation — see [tiers](ROADMAP.md#tiers).

These providers also ship a dedicated module and test fake (`0-integrations/<id>/fake`).

| Module | Auth | Highlights |
|---|---|---|
| [Aircall](docs/modules/aircall.md) | Key | Calls, transcripts |
| [Apollo](docs/modules/apollo.md) | Key | People and company enrichment |
| [Attio](docs/modules/attio.md) | Key | Records, notes, tasks, emails, meetings, members. Sync source for people, companies, deals, notes, tasks, activities, members and stages |
| [Breakcold](docs/modules/breakcold.md) | Key | Workspaces, records, notes, tasks, conversations, meetings, webhooks |
| [Close](docs/modules/close.md) | OAuth, key | Sync source for contacts, leads, opportunities, notes, tasks, activities, users and statuses |
| [Exa](docs/modules/exa.md) | Key | Web search |
| [Fathom](docs/modules/fathom.md) | Key | Meetings, transcripts |
| [Firecrawl](docs/modules/firecrawl.md) | Key | Site maps, page scrapes |
| [Fireflies](docs/modules/fireflies.md) | Key | Transcripts, search, webhooks |
| [GitHub](docs/modules/github.md) | Key | Repositories, issues, pull requests |
| [Google](docs/modules/google.md) | OAuth | Gmail, Google Calendar, push webhook |
| [Granola](docs/modules/granola.md) | Key | Notes, transcripts |
| [HubSpot](docs/modules/hubspot.md) | OAuth | CRM objects, activities, associations, email headers, stages, owners |
| [Lusha](docs/modules/lusha.md) | Key | Person and company lookups, credits |
| [Microsoft](docs/modules/microsoft.md) | OAuth | Outlook mail and calendar |
| [Notion](docs/modules/notion.md) | Key | Shared pages, page text |
| [Pipedrive](docs/modules/pipedrive.md) | OAuth, key | Sync source for persons, organizations, deals, notes, tasks, activities, users and stages, read within seconds of a webhook |
| [Salesforce](docs/modules/salesforce.md) | OAuth | Sync source for contacts, accounts, opportunities, notes, tasks, activities, users and stages |
| [Slack](docs/modules/slack.md) | OAuth | Channels, post message, webhooks |
| [Unipile](docs/modules/unipile.md) | Key + hosted | Accounts, chats, LinkedIn activity, mail, calendars, signed account events |

## Modules

| Module | Purpose |
|---|---|
| [`handler`](docs/modules/handler.md) | Web handler for sign-in, webhooks, and connections (`open`, `disconnect`) |
| [`client`](docs/modules/client.md) | Typed operations, raw `json`/`request`/`paginate`, and resumable `walk` |
| [`connect`](docs/modules/connect.md) | `startConnect` and `finishConnect` for OAuth 2, API key, and token flows |
| [`oauth`](docs/modules/oauth.md) | Consent URLs, code exchange, refresh, revoke, PKCE, and `tokenSource` |
| [`credentials`](docs/modules/credentials.md) | Secret reading and locked OAuth token refresh (`lockFrom`) |
| [`vault`](docs/modules/vault.md) | Envelope encryption of JSON secrets with per-tenant data keys |
| [`webhooks`](docs/modules/webhooks.md) | Signature verification (HMAC, Ed25519, RSA, JWT, Standard Webhooks, Basic, token), dedupe IDs, challenges |
| [`sync`](docs/modules/sync.md) | `syncWorker`, which keeps a copy of a connection's records in your Postgres, and `sync`, a resumable, lease-guarded paged read for background jobs ([Linear example](examples/linear-sync/store.ts)) |
| [`events`](docs/modules/events.md) | `eventOutbox`, which sends the handler's and the worker's events to your own addresses as Standard Webhooks, retried for a day |
| [`problems`](docs/modules/problems.md) | `problemList`, what is broken right now for every customer: one problem per cause and connection, who has to act, closed once it is over |
| [`audit`](docs/modules/audit.md) | `auditTrail`, who connected an account and who read, changed or deleted what in it |
| [`personal-data`](docs/modules/personal-data.md) | `personalData`, which exports or erases all the library has of a person or a customer |
| [`aws-kms`](docs/modules/vault.md#keep-the-key-in-a-kms) | `awsKms`, which keeps the key that protects every secret in AWS KMS, so that your app never has it |
| [`opentelemetry`](docs/modules/opentelemetry.md) | `callSpans`, which shows each call to a provider in your OpenTelemetry traces, with every try (optional peer dependency) |
| [`paginate`](docs/modules/paginate.md) | Page walker with cursor-repeat protection |
| [`catalogue`](docs/modules/catalogue.md) | `defineProvider`, `signInWith`, `withScopes`, and entry types |
| [`screen`](docs/modules/screen.md) | Zero-dependency connect UI client and localized messages |
| [`react`](docs/modules/react.md) | Unstyled React connect screen (optional peer dependency) |
| [`operations`, `react-operations`](docs/modules/operations.md) | Unstyled React screens for your own team: what is broken, every customer's connections, who did what |
| [`postgres`](docs/modules/postgres.md) | Postgres `ConnectionStore` and `Keys` over your own SQL client |
| [`redis`](docs/modules/redis.md) | Redis `Keys` over `ioredis` or `redis` |
| [`errors`](docs/modules/errors.md) | Coded errors (`ProviderHttpError`, `GrantRevoked`) that never leak secrets |
| [`testing`](docs/modules/testing.md) | Derived fakes (`fakeProvider`, `fakeDelivery`), memory stores, store contract tests |
| [`mailbox`](docs/modules/mailbox.md) | Shared mail and calendar interface across Google, Microsoft, and Unipile |
| [`tools`](docs/modules/tools.md) | `agentTools`, which gives an AI agent a connection's operations as tools, reads only unless you allow more, `allowedTools`, which keeps to the lists a customer, a person or an assistant has, and `searchTools`, two tools in place of many |
| [`mcp`](docs/modules/mcp.md) | `mcpHandler`, an MCP endpoint in your own app that serves those tools to MCP clients (optional peer dependency) |
| [`mcp-auth`](docs/modules/mcp-auth.md) | `mcpAuth`, which lets assistants sign a person in to that endpoint with OAuth, against your own authorization server |
| [`mcp-auth-server`](docs/modules/mcp-auth-server.md) | `mcpAuthServer`, a sign-in server for that endpoint inside your app, on the login your app already has |
| [`approvals`](docs/modules/approvals.md) | `toolApprovals`, which asks a person before an assistant's risky call runs, and lets exactly that call through once |
| [`hidden-values`](docs/modules/hidden-values.md) | `hideValues`, which keeps the fields and values you name, such as a card number, out of what an assistant reads and sends |
| [`crm`](docs/modules/crm.md) | One shape for a synced contact, company, deal, owner, deal stage, note, task and activity across HubSpot, Pipedrive, Salesforce, Attio and Close, with the provider's record beside it and the reason for each field that has no value. Creates and changes a contact, a company or a deal from the same fields, and lists the ones each account requires |

Plug in your own storage via three small seams — `ConnectionStore`, `Keys`, and `KeySource` — and verify custom adapters with `checkConnectionStore` and `checkKeys` ([`testing`](docs/modules/testing.md)).

## Security & License

Report vulnerabilities privately via [SECURITY.md](SECURITY.md). Licensed under Apache 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)).
