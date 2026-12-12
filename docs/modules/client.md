# `client`

`client(entry, options)` builds an authenticated HTTP client for any [catalogue entry](catalogue.md). It exposes every typed operation the entry declares, `walk` for resumable pagination, and raw `json`, `request`, and `paginate` methods.

```ts
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';

const api = client(notion, { token: apiKey });
const page = await api.pages.markdown({ pageId }); // { markdown: string; truncated: boolean }
const me = await api.json('/users/me');
```

For OAuth 2 connections, pass a token function that refreshes under a lock:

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
| `token` | String or `(rejected?: string) => Promise<string>`. A custom callback runs on first use and receives the refused token on a 401 unless a rate limit or `retry.unless` applies. Concurrent renewals share one request. A later refusal can renew again even when the previous renewal returned the same token. [`tokenSource`](oauth.md#a-token-entry-tokensource) and [`app.open`](handler.md) also track expiry. Blank throws `TypeError('token_missing')`. |
| `values` | Plain connection values returned by `finishConnect` (used in URL/header templates). Not defaulted by `client`. Missing required values throw `TypeError('template_missing')`. |
| `fetch` | Custom `fetch`. Defaults to global `fetch`, or `guardedFetch` for user-typed hosts (`http.host: '*'`). |
| `baseUrl` | Overrides the entry's HTTPS base URL (must come from trusted app config: fixed-host entries skip `http.host` checks; templated hosts must keep the filled origin; named `http.bases` operations stay on their declared base). |
| `clientId` | Required when an OAuth 2 entry's `http.headers` reference `{clientId}` (for example Deel). |
| `appKey` | Required when an entry's headers or token request reference `{appKey}` (for example e-conomic). Redacted from errors and stripped on cross-origin download hops. |
| `timeoutMs` | Per-attempt timeout in ms (`1` to `2,147,483,647`), overriding the entry default (30s). Invalid values throw `timeout_invalid`. |
| `minIntervalMs` | Overrides per-client request pacing. |
| `headers` | Extra headers merged over entry defaults (under operation headers and credentials). |
| `beforeRequest` | Hook `(url) => void` called once per logical call before sending (not per retry, redirect hop, or 401 resend). Never contains query credentials. |

## Request lifecycle & retries

- **Origin safety:** Credentials never leave the base origin (`TypeError('url_outside_origin')`). General redirects follow same-origin only (max 5 hops). Downloads (`result: 'bytes'`) may follow cross-origin redirects within that 5-hop limit; once a chain leaves the original origin or follows a `link`, every remaining hop is credential-free and unsigned (even if redirected back to the original origin). SigV4 requests re-sign on every authenticated attempt and same-origin redirect.
- **Retries (idempotent calls only):** Active only when the entry declares `http.retry`, the call is idempotent (`GET`/`HEAD` by default, an operation's `DELETE` declaring `notFound: 'null'`, or `idempotent: true`), and no caller `signal` is passed. Retries `429`/rate-limit rules, `408`/`500`/`502`/`503`/`504`, and network errors up to `retry.limit`, honoring `Retry-After` or declared wait headers/body paths. With `retry.onlyStated` (for example Jira), network failures and responses without a stated wait are not retried. A stated wait longer than `retry.maxWaitMs` is **not** retried (methods that throw on HTTP errors raise their classified error, carrying `retryAfterMs` when `ProviderHttpError`; `request()` returns the response as-is). Never retries non-idempotent writes, timeouts (`unavailable`), `501`, `retry.unless`, or `address_blocked`.
- **Errors:** Provider errors throw `ProviderHttpError` or `GrantRevoked` ([`errors`](errors.md)). Unexpected `fetch` rejections become `unavailable` without leaking request headers or URLs.

## The address guard

`guardedFetch` (`import { guardedFetch } from '0-integrations/client'`) blocks SSRF for user-typed hosts (`http.host: '*'`, such as GitLab or Metabase):

```ts
import { gitlab } from '0-integrations/catalogue/gitlab';
import { client } from '0-integrations/client';

const api = client(gitlab, { token: accessToken, values: { host } }); // `host` as the person typed it
const user = await api.json('/user');
```

- Requires HTTPS and blocks private, loopback, link-local, unique-local, and metadata IPs (see [design](../design/entries-and-engine.md#the-address-guard)) as `ProviderHttpError('request_failed', null, 'address_blocked')`.
- Re-checks the connected IP before writing bytes (defends against DNS rebinding), disables redirects, and forces `accept-encoding: identity`.
- Supports custom ports (excluding `443` and Fetch bad ports) and path prefixes (`gitlab.example.com:2443`, `example.com/gitlab`).
- **Caveats:** Passing a custom `fetch` other than `guardedFetch` disables DNS inspection (only IP literals are blocked); passing `guardedFetch` explicitly keeps DNS checks active. Does not use `HTTPS_PROXY` and blocks NAT64 (`64:ff9b::/96`).

## Raw calls

All raw methods take a path starting with `/`, `?`, or `''` plus optional `RequestOptions` (`method`, `query`, `headers`, `json` or `form`, `idempotent`, `signal`):

- **`api.json(path, options?)`** — Parses JSON response; throws on error status.
- **`api.request(path, options?)`** — Returns `{ status, headers, data }` for any status.
- **`api.paginate(shapeName, path, options?)`** — Async generator yielding each page's raw parsed response using a declared paging shape. Refuses repeated cursors (`cursor_repeated`), repeated pages (`page_repeated`), and foreign next links (`next_link_foreign`).

## Operations

Dotted operation IDs become nested methods (`'pages.markdown'` → `api.pages.markdown(args, { signal })`). See [`docs/providers.md`](../providers.md) for every entry's operations.

- **Validation:** Arguments are validated before sending (`param_missing`, `param_invalid`, `param_group_missing`). Undeclared or `undefined` keys are ignored. A single `in: 'body'` array parameter marked `whole: true` sends that array directly as the JSON request body instead of wrapping it in an object (for example Encharge `people.create`).
- A declared `result` keeps only listed fields and rejects an invalid shape with `invalid_response`. Without a declaration the answer is `unknown`, with `null` for an empty success. A declared `noContent: 'null'` allows an empty 204 for a typed result. A declared `notFound: 'null'` maps a 404 to `null`.
- **Uploads (`'bytes'` / `multipart`):** Pass a `Blob` or `File` (`fs.openAsBlob(path)` streams from disk). Uploads are never retried on 429/5xx/network errors; bump `timeoutMs` for large files.
- **Downloads (`result: 'bytes'`):** Returns the unread platform `Response` (buffer with `arrayBuffer()` or stream `response.body`). Cross-origin redirects or `link` hops strip credentials/headers and use `guardedFetch` by default (or the caller's custom `fetch` when supplied).
- **Paged operations:** Iterate with `for await`. Malformed records are skipped and reported via `{ onSkipped }`.

You can define custom entries with typed clients too:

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

Invalid entries (clashing method names like `json`/`request`/`paginate`/`walk`/`then`, misplaced params, unknown paging shapes) throw a `TypeError` when `client()` is built.

## A walk that resumes

`api.walk(id, args, { from })` yields `{ records, skipped, next, done }` one page at a time so you can pause and resume across jobs or restarts.

```ts
const api = client(tasks, { token });
for await (const { records, next } of api.walk('issues.list', { teamId }, { from: await stored() })) {
  await save(records, next); // save records + checkpoint in one atomic write
  if (Date.now() > deadline) break;
}
```

- **`next`** is an opaque JSON checkpoint bound to the entry, operation, args, and base/headers. Store it atomically with each page's records (at-least-once delivery). Pass `from: null` to start from page 1.
- **`from_invalid`** is thrown before sending if the call, paging rules or operation definition changed, including the result schema. Reset to `null` and restart. New checkpoints tolerate changes to operation documentation URLs and parameter descriptions. Checkpoints from 0.17.0 still require the original definition, including that text, until resumed.
- A repeated cursor stops the walk before it delivers the offending page. The check covers cursors seen during this walk, including the cursor it resumed from.
- Upgrade all readers of a shared checkpoint together. Older workers cannot read the new format. Restart Zoho CRM list walks with `from: null` to switch from page numbers to provider page tokens. Those tokens belong to the authorizing user and [expire after 24 hours](https://www.zoho.com/crm/developer/docs/api/v8/get-records.html).
- Inside background jobs, prefer [`sync`](sync.md), which wraps `walk` with a deadline and a lease.

### A list that reads only what changed

Operations declaring [`since`](../design/entries-and-engine.md#since-a-list-bounded-by-modification-time) end a completed pass (`done: true`) with a non-null `next` checkpoint (`{ page: null, since, call }`) when a bound is available (a first pass whose first response lacks a valid HTTP `Date` header still ends with `next: null`).

- Passing that checkpoint to the next run queries records modified since the stored bound. When the pass's first response includes a valid HTTP `Date` header, the next bound is updated to 1 second before the earlier of (`Date` minus request duration) and local send time, floored to whole seconds; if `Date` is missing or invalid, the previous bound is kept (a full pass stays full).
- You can start with a manual date, such as Help Scout’s `modifiedSince` or 7shifts’ `modified_since`. Keep that date and all other filters unchanged when resuming an interrupted first pass. Once the pass completes with a stored bound, omit the date and keep the other filters. Passing a date alongside the stored bound raises `param_invalid`.
- If a completed checkpoint from a manually dated 0.17.0 pass fails with `from_invalid`, restart with `from: null` and the original date.
- Run a periodic full pass (`from: null`) to catch deletions or back-dated provider writes.
