# `client`

`client(entry, options)` builds an authenticated HTTP client for any [catalogue entry](catalogue.md). It exposes every typed operation the entry declares, `walk` for resumable pagination, and raw `json`, `request`, and `paginate` methods.

```ts
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';

const api = client(notion, { token: apiKey });
const page = await api.pages.markdown({ pageId }); // { markdown: string; truncated: boolean }
const me = await api.json('/users/me');
```

For OAuth 2 connections, pass a token function that refreshes under a lock (or use [`app.open`](handler.md)):

```ts
import { google } from '0-integrations/catalogue/google';
import { client } from '0-integrations/client';
import { accessToken } from '0-integrations/credentials';
import { refreshGrant } from '0-integrations/oauth';

const refresh = (refreshToken: string) => refreshGrant(google, oauthClient, refreshToken, { fetch });
const gmail = client(google, {
  token: rejected => accessToken({ connectionId, secrets, vault, withLock, provider: google, refresh, rejected }),
});
```

## Options

| Option | Purpose |
|---|---|
| `token` | String or `(rejected?: string) => Promise<string>`. Runs on first use and receives the refused token on a 401 (unless rate-limited or `retry.unless` applies). Concurrent renewals share one request. Blank throws `TypeError('token_missing')`. |
| `values` | Plain connection values from `finishConnect` (used in URL/header templates; defaults are not applied). Missing values throw `TypeError('template_missing')`. |
| `fetch` | Custom `fetch`. Defaults to global `fetch`, or `guardedFetch` for user-typed hosts (`http.host: '*'`). |
| `baseUrl` | Trusted app override for the entry's HTTPS base URL (templated hosts must keep their filled origin; named `http.bases` operations stay on their declared base). |
| `clientId` / `appKey` | Required when entry headers or token requests reference `{clientId}` or `{appKey}` (`appKey` is redacted from errors and stripped on cross-origin download hops). |
| `timeoutMs` | Per-attempt timeout in ms (`1` to `2,147,483,647`, default 30s). Invalid values throw `timeout_invalid`. |
| `minIntervalMs` | Overrides per-client request pacing. |
| `pace` | `(ask: { maxWaitMs: number } \| { holdMs: number }) => Promise<number>` shared by every process calling the provider for one connection. Before every attempt the client asks with `{ maxWaitMs }` and waits the milliseconds it answers, instead of using its own `minIntervalMs` clock. `maxWaitMs` is the entry's `retry.maxWaitMs`, or 60 seconds when it declares none or 0, and never more than a day. A longer answer fails the call at once with `rate_limited`, detail `paced` and that wait as `retryAfterMs`; nothing is sent. After a rate limit, retried or not, the client asks once with `{ holdMs }`, which pauses new calls from every client of the connection for the wait the provider states, at most `retry.maxWaitMs` (60 seconds when the entry declares none, nothing when it declares 0). When the provider states no wait, the hold is the entry's `rateLimit.defaultWaitMs` if it declares one; otherwise `retry.defaultWaitMs` (1 second by default) for an entry that retries, and nothing for one that does not. An aborted call stops waiting for `pace`. A rejection from `pace` fails the call, except after a rate limit that is not retried: that call still throws `rate_limited`, with the rejection as its `cause`. |
| `headers` | Extra headers merged over entry defaults (under operation headers and credentials). |
| `beforeRequest` | Hook `(url) => void` called once per logical call before sending (never includes query credentials). |
| `onCall` | Told of each call once it has ended: what it asked, each try, how each was answered and how long it took ([`opentelemetry`](opentelemetry.md#without-opentelemetry-oncall)). |

## Request lifecycle, retries, and errors

- **Origin safety:** Credentials never leave the base origin (`TypeError('url_outside_origin')`). General redirects follow same-origin only (max 5 hops). Downloads (`result: 'bytes'`) may follow cross-origin redirects within 5 hops, stripping credentials and headers on every hop after leaving the original origin or following a `link`. SigV4 requests re-sign on every authenticated attempt and same-origin redirect.
- **Retries:** Active when `http.retry` is declared, or for a [limit of your own](#retries-of-your-own). What is sent again depends on whether the call may be repeated:
  - **A read** (`GET`/`HEAD`, unless the entry says `kind: 'write'`, as for a lookup you pay for; a call with `kind: 'read'`), an operation's `DELETE` with `notFound: 'null'`, a call with `idempotent: true` and a write with an [`idempotencyKey`](#a-write-that-is-made-once): after a `429` or a declared rate limit, a `408`/`500`/`502`/`503`/`504` and a network error.
  - **Any other write:** only after a `429`, or a declared rate limit on another `4xx`, which say that it was not done. Never after anything that may come once it was: a timeout, a lost connection, a redirect, a `5xx`.
  - **An upload, any other `multipart` call and a call with `idempotent: false`:** never.
  - A caller's `signal` ends the wait before a retry as well as the request. Only a **positive** `Retry-After` or `retry.wait` counts as a stated wait (zero or past dates state no wait); `retry.onlyStated` skips a retry without one, and waits longer than `retry.maxWaitMs` are not retried. Timeouts, `501`, `retry.unless` and `address_blocked` are never retried.
- **Error classification order:** (1) `errors.revoked` → `GrantRevoked`, (2) `errors.rules` in declared order, (3) `http.rateLimit.when` → `rate_limited`, (4) HTTP status mapping (failed 2xx → `request_failed`). Unexpected `fetch` rejections become `unavailable` without leaking headers or URLs ([`errors`](errors.md)).

### Calls a person waits on

The default suits background work: a rate-limited call can wait up to 60 seconds before its retry. Where a person is waiting, choose one:

- **One call:** pass `signal: AbortSignal.timeout(5_000)`. It ends the request and any wait for a retry, and the call fails with `unavailable`. Reading the stored token, and renewing one that has expired, are not bounded by it.
- **Every call of a client:** pass `retry: { maxWaitMs: 2_000 }` to `client` or [`app.open`](handler.md#open-disconnect--lifecycle-helpers), or to one call. When the provider asks for a longer wait, the call fails at once with `rate_limited`, and `retryAfterMs` says when to try again.

### Retries of your own

`retry: { limit, maxWaitMs }` sets how often a call is sent again and the longest wait before each. Give it to a client, to `app.open`, or to one call, which wins:

```ts
const api = await app.open(linear, connectionId, owner, { retry: { maxWaitMs: 2_000 } });
await api.issues.create({ title }, { retry: { limit: 5 } }); // a nightly job can wait out a burst
await api.issues.list({}, { retry: { limit: 0 } }).next();   // sent once
```

- What you leave out is as the entry has it. An entry that declares no retry sends again only for a `limit` of yours.
- `limit` is from 0 to 10 and `maxWaitMs` from 0 to a day. Anything else throws `retry_invalid`.
- `maxWaitMs` is also the longest a call waits for its turn on a [shared pace](handler.md#open-disconnect--lifecycle-helpers). One that would wait longer fails at once with `rate_limited`, and was not sent. A short one does not let the other clients send sooner.
- It changes how often a call is sent, never which ones may be: a write is still not repeated when it may have been done.

## The address guard

`guardedFetch` (`import { guardedFetch } from '0-integrations/client'`) blocks SSRF for user-typed hosts (`http.host: '*'`, such as GitLab or Metabase):

```ts
import { gitlab } from '0-integrations/catalogue/gitlab';
import { client } from '0-integrations/client';

const api = client(gitlab, { token: accessToken, values: { host } });
const user = await api.json('/user');
```

- Requires HTTPS and blocks private, loopback, link-local, unique-local, NAT64 (`64:ff9b::/96`), and metadata IPv4/IPv6 ranges as `ProviderHttpError('request_failed', null, 'address_blocked')`.
- Re-checks the connected IP before writing bytes (defends against DNS rebinding), streams request bodies with an exact `content-length` byte check, disables redirects, and forces `accept-encoding: identity`.
- Supports custom ports (excluding `443` and Fetch bad ports) and path prefixes (`gitlab.example.com:2443`, `example.com/gitlab`).
- Uses its own `https.Agent` (ignores `HTTPS_PROXY`). Passing a custom `fetch` other than `guardedFetch` disables DNS inspection (only IP literals are blocked).

## Raw calls

Raw methods take a path starting with `/`, `?`, or `''` plus optional `RequestOptions` (`method`, `query`, `headers`, `json` or `form`, `idempotent`, `signal`):

- **`api.json(path, options?)`** — Parses JSON response; throws on error status.
- **`api.request(path, options?)`** — Returns `{ status, headers, data }` for any status.
- **`api.paginate(shapeName, path, options?)`** — Async generator yielding each page's raw parsed response. Refuses repeated cursors (`cursor_repeated`), repeated pages (`page_repeated`), and foreign next links (`next_link_foreign`).

## Operations

Dotted operation IDs become nested methods (`'pages.markdown'` → `api.pages.markdown(args, { signal })`). See [`docs/providers.md`](../providers.md) for every entry's operations.

- **Validation:** Arguments are validated before sending (`param_missing`, `param_invalid`, `param_group_missing`). One the operation does not declare throws `param_unknown: <name>`, so a misspelt filter never reads everything; a field the entry leaves out goes in [`extra`](#custom-fields), and a filter it leaves out in a [raw call](#raw-calls). An `undefined` one is left out. A single `in: 'body'` array marked `whole: true` sends that array directly as the JSON body.
- **Results:** Declared `result` keeps only listed fields ([`rawOf`](#custom-fields) has the rest) and rejects invalid shapes: `invalid_response`, whose `detail` [names the field](#records-that-are-not-as-declared). Without a declaration, the answer is `unknown` (`null` on empty success). `noContent: 'null'` allows `204` for typed results; `notFound: 'null'` maps `404` to `null`.
- **Uploads & downloads:** Pass `Blob` or `File` (`fs.openAsBlob(path)` streams from disk) for `'bytes'`/`multipart` uploads (never retried; raise `timeoutMs` for large files). Downloads (`result: 'bytes'`) return the unread `Response`.
- **Paged operations:** Iterate with `for await`. A record that is not as declared is skipped and [reported](#records-that-are-not-as-declared).

### A write that is made once

Some providers know a write again by a key you send with it. Give one, and the write is made once, however often it is sent:

```ts
await api.invoices.create(draft, { idempotencyKey: `order-${order.id}` });
```

- **Choose the key from what the write is for,** such as the id of the order, and keep it: after a crash, the same call with the same key gives the first answer again. A random key per attempt protects nothing.
- **It is sent the provider's own way:** the `Idempotency-Key` header of Stripe, Xero, Zendesk, Mollie, Orb or Recurly, `PayPal-Request-Id`, LINE's `X-Line-Retry-Key`, a field of the body for Square. The [provider's page](../providers.md) says which writes take one, and how long it may be.
- **The client then sends a lost write again by itself,** where the entry declares [retries](#request-lifecycle-retries-and-errors), as it does a read.
- **Where the provider takes none,** the option is no part of the type, and throws `idempotency_key_unsupported`. Look at the error's [`outcome`](errors.md#was-it-done) there.
- **A key does not last:** Xero keeps it for 6 minutes, Mollie for an hour, Zendesk for two, most others for a day. A repeat after that is a new write.
- **The same key with other arguments** is refused by most providers. A changed write needs a key of its own.
- **A repeat that is refused:** LINE and Ayrshare answer a repeat of a write that was made with an error, and any provider may answer `409` while the first is still running. When the first answer was lost, the `outcome` is then `unknown`.
- A key too long or in a form the provider does not take throws `idempotency_key_invalid`, before anything is sent. Entries that have the key as an argument, as Brex, take it there or here, and `idempotency_key_twice` says that you gave both.

### Records that are not as declared

A provider now and then sends a record with a field missing, or of another kind than its reference says. One such record does not stop a list: it is left out, and you are told which field it was.

```ts
for await (const deal of api.deals.list({}, { onMisread: found => { log.warn(found); } })) await save(deal);
// [{ id: '81', field: 'amount', expected: 'number', got: 'text', skipped: true }]
```

- **`field`** is the path in the record, such as `lines.1.price`, or `''` when the record itself is no object. `got` is the kind of what came: `text`, `number`, `boolean`, `list`, `object`, `null` or `missing`. The value is never in it, so it can go to a log.
- **`lenient: true`** keeps a record whose trouble is only in optional fields. It comes without them, and each is reported with `skipped: false`. A field the record must have still leaves it out. Inside an optional object or list, that takes the whole object or list.
- **`onSkipped`** gets the ids of the records that were left out, as before, and `null` for one with no id.
- **[`walk`](#a-walk-that-resumes)** takes `lenient` too and has `misread` on each page, and so has [`sync`](sync.md).
- **A call that answers with one object** throws `invalid_response`, with the field in `detail`: `deal.amount: expected number, got text`.
- **[`syncWorker`](sync.md#syncworker)** stores what the provider sent and leaves nothing out for its shape. The provider modules with methods of their own, such as [`notion`](notion.md), report the ids in `skipped` and no field.

### Custom fields

An entry declares the fields most apps read. The fields a customer added to their own account, and any other the entry leaves out, are one step away in both directions:

```ts
import { close } from '0-integrations/catalogue/close';
import { client, rawOf } from '0-integrations/client';

const api = client(close, { token });
const contact = await api.contacts.create({ name: 'Ana Lima' }, { extra: { 'custom.cf_tier': 'gold' } });
rawOf(contact); // { id, name, 'custom.cf_tier': 'gold', … }: all that Close sent
```

- **`rawOf(record)`** gives the whole object the provider sent for a typed record, one of a list, or an object nested in it. It belongs to that very object: for a copy, or a record read back from JSON, it is `undefined`, so take it before you store the record. The record itself is unchanged, and so is what [`agentTools`](tools.md) gives a model.
- It holds whatever the provider sends, personal data the entry leaves out on purpose included. Store or log it with that in mind.
- For a CRM record it is also what [`crmRecord`](crm.md) takes: `crmRecord('close', 'contacts', rawOf(contact))`.
- **`extra`** sends undeclared fields with a create, an update or any other unpaged call that has a JSON body, a form or GraphQL variables. They are not checked: name and write them as the provider's reference does. An object goes inside a declared one of the same name, which must be among the arguments if any of its fields is required; in a form every value is text, a number or a boolean (`'metadata[tier]'` for Stripe).
- A declared field stays an argument: one in `extra` throws `extra_declared`, so a value the entry fixes cannot be changed. A call with nowhere to put them throws `extra_unplaced`.

Custom entries get typed clients too:

```ts
import { defineProvider } from '0-integrations/catalogue';
import { client } from '0-integrations/client';

const tasks = defineProvider({
  id: 'tasks', name: 'Tasks', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.tasks.example/v1' },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: {
    'issues.list': { path: '/teams/{teamId}/issues', paging: 'cursor', records: 'items',
      params: { teamId: { in: 'path', type: 'string', required: true } },
      result: { items: [{ id: 'string', title: 'string' }], 'next?': 'string' } },
  },
});

for await (const issue of client(tasks, { token }).issues.list({ teamId }, { onSkipped: ids => { skipped.push(...ids); } })) {
  titles.push(issue.title);
}
```

Invalid entries (clashing method names like `json`/`request`/`paginate`/`walk`/`then`, misplaced params, unknown paging shapes) throw `TypeError` when `client()` is built.

## A walk that resumes

`api.walk(id, args, { from })` yields `{ records, raw, skipped, misread, next, done }` one page at a time so you can pause and resume across jobs:

```ts
const api = client(tasks, { token });
for await (const { records, next } of api.walk('issues.list', { teamId }, { from: await stored() })) {
  await save(records, next); // save records + checkpoint in one atomic write
  if (Date.now() > deadline) break;
}
```

- **`next`** is an opaque JSON checkpoint bound to the entry, operation, args, and base/headers. Pass `from: null` to start from page 1.
- **`from_invalid`** is thrown before sending if the call, paging rules, or operation schema changed (doc URLs and param descriptions may change safely). Reset to `null` and restart.
- A repeated cursor stops the walk before delivering the offending page.
- **`raw`** holds every item the provider returned for the page, before it is trimmed to the declared shape. An item that fails its shape is in `raw`, with its id in `skipped` and [the field](#records-that-are-not-as-declared) in `misread`.
- Inside background jobs, prefer [`sync`](sync.md), which wraps `walk` with a deadline and a lease.

### A list that reads only what changed

Operations declaring `since` end a completed pass (`done: true`) with a non-null `next` checkpoint when a time bound is available (from the pass's first response HTTP `Date` header, set to 1 second before the earlier of `Date - duration` and local send time; if `Date` is absent or invalid, the previous bound is kept).

- Starting with a manual date (such as `modifiedSince`): keep that date and all other filters while resuming an interrupted first pass, then omit the date once the pass completes with a stored bound (passing both raises `param_invalid`).
- A provider can index a change late. `walk(id, args, { from, lookbackMs: 300_000 })` asks from that much before the stored bound, so records are read again rather than missed; the checkpoints keep the unshifted time. Pass the same `lookbackMs` each time you resume one pass. `lookbackMs` is a whole number from 0 (the default) to 86,400,000; anything else throws `lookback_invalid`.
- The provider gets the bound in the form its filter takes: an ISO 8601 instant in UTC (`2026-01-01T10:00:00Z`), or where the operation declares a `unit`, Unix seconds, Unix milliseconds or a day (`2026-01-01`). A day is the one 12 hours before the bound, since a provider may read it in the account's time zone: such a list reads again what changed in up to 50 hours before the bound, depending on that zone, and more with a `lookbackMs`. The stored `since` is an instant in every case.
- Some providers take the time inside a larger filter, such as Shopify's `query` or Zuora's `filter[]`. The walk writes that filter for you. Where the filter is an object, such as Plain's `filters`, other conditions you give are sent beside it. Where you give a text filter yourself, or a condition in the same place, the two cannot be joined: the walk sends yours, reads the whole filtered list each time, and ends with `next: null`.
- Run a periodic full pass (`from: null`) to catch deletions or back-dated provider writes.
