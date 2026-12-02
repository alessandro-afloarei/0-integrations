# 0-integrations

0-integrations connects a Node app to other services: sign-in, credentials and token refresh, authenticated calls,
paging and incoming webhooks. It is a library that runs inside your own app. There is no hosted service and no account
to create.

## Install

```sh
pnpm add 0-integrations
```

It needs Node 22 or later and is ESM only. Import the module you need through its subpath; there is no root barrel.
The TypeScript declarations are the API reference.

## How it works

Each provider is an entry: one file of plain data that says how to sign in, how to learn the account, how the
credential travels, how errors read and which calls the provider offers. One engine runs any entry. A provider that
needs real code, such as answers with meaning, incremental reads or parsed webhooks, also has a module built on its
entry, with a fake for tests.

An entry signs in one of three ways: a `key` the person enters, an `oauth2` grant from the provider's consent screen,
or a `token` request that turns what the person entered into a short-lived token (client credentials, or a session
sign-in). What an app keeps for each account is a connection: a secret to seal (an API key or a token entry's secret,
or an OAuth grant) and plain values to store. The [handler](docs/modules/handler.md) runs sign-in, webhooks and the
connections for an app; under it, sign-in is `startConnect` and `finishConnect`, and calls go through `client`.

## Quickstart

One handler, mounted once, connects your users' accounts and keeps their connections:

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
  store: postgresStore(query), // the tables of 0-integrations/postgres.sql, applied by your migrations
  keys: postgresKeys(query),
  keySource: keySource({ 1: process.env.INTEGRATIONS_KEK_1 }), // 32 bytes as base64: openssl rand -base64 32
  oauth: { linear: { client: { clientId: env.LINEAR_CLIENT_ID, clientSecret: env.LINEAR_CLIENT_SECRET } } },
  user: request => session(request), // your own sign-in: { tenantId, ownerId }, or null
  returnTo: '/settings/integrations',
  onRevokeFailed: error => { report(error); },
});

// Next.js, in app/api/integrations/[...all]/route.ts:
export const GET = app.handler, POST = app.handler, DELETE = app.handler;

// In your own code, for the person signed in:
const api = await app.open(linear, connectionId, owner); // a typed client, or null when it is not theirs
const issue = await api?.issues.get({ id: issueId });
```

Apply `0-integrations/postgres.sql` with your migrations ([postgres](docs/modules/postgres.md); `memoryStore()` and
`memoryKeys()` from `testing` need nothing, for a first try). Register
`https://app.example.com/api/integrations/callback/linear` as the OAuth app's redirect URI, and start a connect
with a form that posts to `/api/integrations/connect/linear`. A sign-in that needs a value the person types or chooses,
as Shopify needs the shop, takes it as a field of that form, one of those `GET /api/integrations/providers` lists:

```html
<form method="post" action="/api/integrations/connect/shopify">
  <input name="shop" required> <button>Connect Shopify</button>
</form>
```

The [handler page](docs/modules/handler.md) has its routes, its security rules, which values an app pins and a person
cannot send, a bridge for a plain Node server and how to bring your own store.

## Draw the connect screen

In a React app, the page `returnTo` names draws the whole screen, unstyled, from the handler's providers list: a form
for each provider, the person's connections, and what a connect that came back says ([react](docs/modules/react.md)).

```tsx
import { Connect } from '0-integrations/react';

export default function Integrations() {
  return <Connect base="/api/integrations" />;
}
```

Any other front end draws it from [`screen`](docs/modules/screen.md), the same calls and words with no framework.

## Connect a key provider

Without the handler, a connect is two calls ([connect](docs/modules/connect.md) has OAuth 2 too):

```ts
import { signInWith } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';
import { finishConnect, startConnect } from '0-integrations/connect';

const key = signInWith(attio, 'key'); // Attio lists OAuth 2 first; this is its API key
const { fields } = await startConnect(key); // the form to draw: one secret field, "API key"
const { secret, account } = await finishConnect(key, { secret: { apiKey }, fetch });
// secret: { apiKey }, to seal; account: { id, name } of the workspace. A bad key throws ProviderHttpError `rejected`.
```

## Call a provider

```ts
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';

const api = client(notion, { token: apiKey });
const page = await api.pages.markdown({ pageId }); // typed: { markdown: string; truncated: boolean }
const me = await api.json('/users/me'); // raw: authenticated, classified errors
```

Any entry gives the raw calls `json`, `request` and `paginate`; an entry that declares operations adds them, typed. For
an OAuth connection, `token` is a function that renews the token: [client](docs/modules/client.md) shows one. For a
`token` entry (Zoom, PayPal, Metabase) it is `tokenSource(entry, { secret, values })` from `0-integrations/oauth`.

## Providers

Every provider's entry is a file in [`src/catalogue/`](src/catalogue), published at `0-integrations/catalogue/<id>`.
[`docs/providers.md`](docs/providers.md) lists them all, with their categories, sign-ins, operations, webhooks and
tiers, and links each provider to a page of its own, under [`docs/providers/`](docs/providers): its sign-ins, operations
and webhook. Both are generated from the entries, so an entry needs no line here. The build writes the entries too, each
with its tier, to `0-integrations/catalogue.json`, the list for code to read. What providers need that the engine cannot say yet is on
the [waiting list](docs/waiting-list.md). The providers below also have a module and a fake at `<id>/fake`.

| Module | Auth | Reads | Writes | Webhooks |
|---|---|---|---|---|
| [Aircall](docs/modules/aircall.md) | Key | calls, transcripts | — | — |
| [Apollo](docs/modules/apollo.md) | Key | people and company enrichment | — | — |
| [Attio](docs/modules/attio.md) | Key | records, notes, members | — | — |
| [Breakcold](docs/modules/breakcold.md) | Key | workspaces, records, notes, meetings | — | signature, delivery id |
| [Exa](docs/modules/exa.md) | Key | web search | — | — |
| [Fathom](docs/modules/fathom.md) | Key | meetings, transcripts | — | — |
| [Firecrawl](docs/modules/firecrawl.md) | Key | site maps, page scrapes | — | — |
| [Fireflies](docs/modules/fireflies.md) | Key | transcripts, search | — | signature, event |
| [GitHub](docs/modules/github.md) | Key | repositories, issues, pull requests | — | — |
| [Google](docs/modules/google.md) | OAuth | Gmail, Google Calendar | — | Calendar push channel token |
| [Granola](docs/modules/granola.md) | Key | notes, transcripts | — | — |
| [HubSpot](docs/modules/hubspot.md) | OAuth | CRM objects, associations, stages, owners, stage history | — | — |
| [Lusha](docs/modules/lusha.md) | Key | person and company lookups, credits | — | — |
| [Microsoft](docs/modules/microsoft.md) | OAuth | Outlook mail and calendar | — | — |
| [Notion](docs/modules/notion.md) | Key | shared pages, page text | — | — |
| [Slack](docs/modules/slack.md) | OAuth | channels | post a message | signature, challenge |
| [Unipile](docs/modules/unipile.md) | Key, plus hosted sign-in | accounts, mail, calendars | delete an account | — |

## Core

| Module | What it does |
|---|---|
| [`catalogue`](docs/modules/catalogue.md) | `defineProvider` and the entry types; `catalogue/<id>` is one entry, `catalogue.json` all of them |
| [`handler`](docs/modules/handler.md) | One Web handler for sign-in, webhooks and a person's connections, with `open` and `disconnect` |
| [`screen`](docs/modules/screen.md) | A connect screen's calls to the handler and the words for its codes, with no dependency and no DOM |
| [`react`](docs/modules/react.md) | The connect screen for React, unstyled, drawn from the handler's providers list (React is an optional peer) |
| [`connect`](docs/modules/connect.md) | `startConnect` and `finishConnect`: one flow for OAuth and key forms, run from an entry |
| [`client`](docs/modules/client.md) | `client(entry, { token })`: the entry's operations, and `json`, `request` and `paginate` |
| [`oauth`](docs/modules/oauth.md) | Consent URLs, code exchange, refresh and revoke, with PKCE |
| [`credentials`](docs/modules/credentials.md) | Reads API keys and refreshes OAuth tokens under a lock |
| [`vault`](docs/modules/vault.md) | Seals JSON secrets under per-tenant data keys |
| [`webhooks`](docs/modules/webhooks.md) | HMAC (SHA-256 or SHA-1, Stripe-style `t=…,v1=…` headers), Ed25519, RSA (SHA-256 or SHA-512, the provider's public key), shared-token, HTTP Basic and Standard Webhooks checks over the raw body bytes, delivery ids, and challenge answers (Slack, Discord, Nylas) |
| [`paginate`](docs/modules/paginate.md) | Walks a module's pages and refuses a repeated cursor |
| [`sync`](docs/modules/sync.md) | Reads a paged operation inside your own job, from the value you stored, under a lease, until a deadline |
| [`errors`](docs/modules/errors.md) | Coded errors such as `ProviderHttpError` and `GrantRevoked`, never carrying provider bodies or secrets |
| [`postgres`](docs/modules/postgres.md) | The handler's store and keys on Postgres, through your own client, with the tables as a `.sql` file |
| [`redis`](docs/modules/redis.md) | The handler's keys on Redis, through your own client, beside the store on Postgres |
| [`testing`](docs/modules/testing.md) | Scripted fetch, fakes derived from entries, in-memory stores, keys and locks, and a contract test for your own stores |
| [`mailbox`](docs/modules/mailbox.md) | One shape for a member's mail and calendar, whatever the transport |

The handler takes three seams; the library contains no database driver:

```text
ConnectionStore: the connections (insert, get, list, remove; read and replace the sealed secret at a version) and the vault's tenant keys.
Keys: keys that expire, each taken once: connects in flight, webhook ids seen, and the refresh lock (lockFrom(keys)).
KeySource: the key-encryption keys by version; keySource({ 1: kek }) builds one.
```

`postgres` has `postgresStore(query)` and `postgresKeys(query)` on your own Postgres client; `redis` has
`redisKeys(command)`, the keys on your own Redis client. `testing` has
`memoryStore()` and `memoryKeys()`, in one process's memory, and a contract test for your own of each,
`checkConnectionStore(store)` and `checkKeys(keys)`. Without the handler, `credentials` and `vault` take the same parts:
`store.connections` is a `SecretStore`, `store.tenantKeys` a `TenantKeyStore`, and `lockFrom(keys)` the lock.

## Roadmap and contributing

- [ROADMAP.md](ROADMAP.md): where the library is going.
- [CONTRIBUTING.md](CONTRIBUTING.md): setup, the checks, and how to add a provider in five steps, the
  first `pnpm new <id>`.
- [examples/reference-app](examples/reference-app): the smallest HTTP app wired as this page says, which the
  end-to-end suite drives.
- [SECURITY.md](SECURITY.md): how to report a vulnerability privately.
- [CHANGELOG.md](CHANGELOG.md): every release, with the migration for each breaking change.

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
