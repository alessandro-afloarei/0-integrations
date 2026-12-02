# `handler`

`integrations(config)` from `0-integrations/handler` gives an app one Web handler, `(request: Request) =>
Promise<Response>`, which it mounts once. The handler lists the providers, connects an account (the OAuth 2 start and
callback, or a key or token form), takes webhook deliveries, and lists and deletes a person's connections. `open` and
`disconnect` serve the app's own code. It takes a Web `Request` and runs on Node 22 or later: the vault and the
webhook check beneath it use Node's `crypto`.

## Quickstart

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

Register `https://app.example.com/api/integrations/callback/linear` as the OAuth app's redirect URI. Your page starts a
connect with a form that posts to `/api/integrations/connect/linear`, and the person comes back to
`/settings/integrations?connected=<connection id>&provider=linear`, or `?error=<code>&provider=linear`. An entry whose
sign-in needs a value the person types or chooses takes it as a field of that form ([values a person
gives](#values-a-person-gives)). A connect screen calls these routes through [`screen`](screen.md); a React app draws one
with [`react`](react.md).

A framework running on Node 22 or later whose routes take a Web `Request` mounts the handler the same way: Next.js on
its Node runtime (not its Edge runtime), Hono on Node with `c.req.raw`. These mounts are sketches: those frameworks are
not installed here, so the Next.js line is checked only as TypeScript. A plain Node server uses the
[bridge](#the-node-bridge).

## The config

`integrations()` reads the config once: a later change to the object changes nothing. `oauth`, `appKeys` and
`webhooks.secrets` are copied as plain data. A field it refuses throws a `TypeError` whose message is the code.

| Field | Type | Required | What it is for | Refused |
|---|---|---|---|---|
| `entries` | `readonly Entry[]` | yes | The providers offered. Each is used by its first sign-in; to offer an entry's key instead, pass `signInWith(entry, 'key')`. | `entry_duplicate: <id>`; `app_field_unplaced: <id>` for a field marked `app` that is secret or optional or that a key or token sign-in reads |
| `baseUrl` | `string` | yes | Where the handler is mounted, origin and path. Redirect URIs, the webhook URL a signature covers and the Origin check are built from it. | `base_url_invalid`, unless it is https (or http on `127.0.0.1`, `localhost` or `[::1]`) and exactly its own origin and path: no query, fragment, trailing `/`, credentials or default port |
| `store` | `ConnectionStore` | yes | The connections and the vault's tenant keys ([your own store](#your-own-store)). | |
| `keys` | `Keys` | yes | Keys that expire, each taken once: the connects in flight, the delivery ids seen and the refresh lock ([credentials](credentials.md)). | |
| `keySource` | `KeySource` | yes | The key-encryption keys the vault seals with ([vault](vault.md)). Connections sealed in format 1 are still read. | `key_format_unsupported`, unless it writes format 2, which binds a connect in flight to its state |
| `user` | `(request: Request) => Promise<Owner \| null>` | yes | The app's own session: `{ tenantId, ownerId }`, or null when nobody is signed in. Only those two fields are read, each once, so a session object with more passes as it is. Asked on every request that needs a person, never cached. | |
| `returnTo` | `string` | yes | The app's page a connect lands on, a path on `baseUrl`'s origin. Its own query is kept, except the four names a landing owns: `connected`, `error`, `provider` and `field`, each set or removed by every landing. | `return_to_invalid`, unless it starts with `/` and stays on that origin (`//evil.test` and `/\evil.test` are refused) |
| `onRevokeFailed` | `(error: unknown) => void` | yes | Hears a revoke that failed: the cleanup of a connect that failed after the grant, and `disconnect`'s. | |
| `oauth` | by entry id: `{ client: OAuthClient; values?: Record<string, string> }` | for each OAuth 2 entry | The app's OAuth client, and the plain values the app pins (the host or region it was registered for): a person cannot send these ([values a person gives](#values-a-person-gives)). | `oauth_client_missing: <id>`; `oauth_value_missing: <id> <field>` for a field with no default that is required and pinned empty or to spaces alone, or a host typed whole (Mattermost's, Pydio Cells') or a field only the app sets (`app`) left unset |
| `appKeys` | by entry id: `string` | where an entry names `{appKey}` | The app's own key a provider issued it, sent on every step; never read from a request. | |
| `webhooks` | `{ secrets: Record<string, string>; onDelivery: (delivery: Delivery) => Promise<void> }` | no | Each entry's webhook secret, and the app's handler of a verified delivery. An entry with no secret here has no webhook route. | |
| `fetch` | `typeof fetch` | no | Tests only. Without one, the engine's own: the address guard for a host the person types. | |

## The routes

`P` is `baseUrl`'s path. The handler reads a request's path and query, never its host. Every answer carries
`cache-control: no-store`, and an error's body is `{ "error": "<code>" }` alone. Any other path or method is 404
`route_unknown`. An id is matched exactly against the configured entries, so `__proto__` is no id.

| Method and path | Needs | Answers |
|---|---|---|
| `GET P/providers` | a person | 401 `unauthenticated`; 200 `[{ id, name, categories, kind, fields, help? }]` in config order, `kind` the sign-in's, `fields` the fields a person fills, as the entry declares them: a key or token entry's, an OAuth 2 entry's [values a person gives](#values-a-person-gives); `help` an OAuth 2 sign-in's line for a person to read before consenting, as the entry declares it, left out where it declares none and on a key or token sign-in |
| `POST P/connect/:id`, OAuth 2 | the app's Origin, a person, a form or no body | 403 `origin_refused`; 401; 404 `provider_unknown`; 413 `body_too_large` past 2 KiB, whatever its type; 415 `form_required` for a body that is not empty and not a form; a value refused (one [below](#errors), the person's or the config's) lands as the callback's do, a 303 to `returnTo` with `error=<code>&provider=<id>`, and `field=<name>` for [a field refused](#errors), nothing kept and no cookie set; any other refusal of the config thrown; 303 to the provider's consent with the state cookie |
| `POST P/connect/:id`, key or token | the app's Origin, a person, `application/json` | 403; 401; 404 `provider_unknown`; 415 `json_required`; 413 `body_too_large` past 1 MiB; 400 `invalid_json`; 400 with the library's code (`connect_field_required`), `{ error, field }` for [a field refused](#errors); a provider's refusal as [below](#errors); 201 `{ connection, account }` |
| `GET` or `POST P/callback/:id` | the state cookie | 404 `provider_unknown` when `:id` is no configured OAuth 2 entry, nothing read; otherwise every outcome of the sign-in is a 303 to `returnTo` as an absolute URL on `baseUrl`'s origin, with `connected=<id>` or `error=<code>`, then `provider=<entry id>`, the cookie cleared, a person's refusal of a value the callback carries (QuickBooks' `realmId`) included, never naming a field. The app's own store, keys, hook or config failing is thrown, not redirected. |
| `GET` or `POST P/webhooks/:id` | a signed delivery | 404 `webhook_unknown` (no such entry, no webhook, no secret, or no `webhooks`); 413 `body_too_large`; a challenge's own answer; 401 with no body; 503 `delivery_in_progress` while another request handles one of its ids; 200 with no body |
| `GET P/connections` | a person | 401; 200 `[{ id, provider, kind, account }]`, that person's, oldest first |
| `DELETE P/connections/:id` | the app's Origin, a person | 403; 401; 204; 404 `connection_unknown` |

The key connect's body is `{ secret: { <field>: string }, values?: { <field>: string } }`, as `finishConnect` takes it.
The OAuth 2 start's is a form, `application/x-www-form-urlencoded`, each name a field `GET P/providers` lists, once, or
no body: an empty body of any type, or of none, is a start with no values. Either type is one media type and its
parameters: a `content-type` holding a second (two headers, which arrive joined by a comma) is neither, a 415.
The callback's `error` is one of `state_mismatch`, `user_mismatch`, `denied`, a provider error's code, or a refusal
[below](#errors) of a value the callback carries, which the person's browser brings and can change (`realmId=..` is
`base_value_invalid`); never the provider's own text.

### Errors

`errorResponse(error)`, also exported for the app's own routes, answers a `ProviderHttpError` by its code: `rejected`
401, `rate_limited` 429 (with `retry-after` in seconds when the provider stated a wait), `not_found` 404, any other 502.
A `TypeError` whose own message is a string beginning with one of the refusals below, the ones a person's own input causes, is 400 with
that code alone, never the detail after it (`base_value_invalid`, not `base_value_invalid: gitlab {host}`):

| Code | What the person did |
|---|---|
| `connect_field_required` | Left a required field of the connect form blank. |
| `connect_field_invalid` | Sent a field that is no text, or not one of its choices; at the OAuth 2 start, also a field twice, or a value holding a C0 control character (U+0000 to U+001F), DEL (U+007F) or U+FFFD, what a byte no UTF-8 holds decodes to. |
| `value_undeclared` | Sent a value no field of the entry declares. |
| `base_value_invalid` | Typed a host or path value that is not one (a host with a port the library never dials, a `/` in a bucket). |
| `base_host_refused` | Chose or typed a host the entry does not allow. |
| `header_value_invalid` | Typed a plain value that goes in a header and cannot be carried there (a line break in Amazon S3's access key ID). A secret key or token sent in a header is refused later, as the request is built, when it holds a line break or a NUL inside it: `request_failed`, 502; one at its start or end is sent as the platform trims it. |
| `param_missing` | Left out an operation's required argument. |
| `param_invalid` | Sent an argument that does not fit its type, its values or its place. |
| `param_group_missing` | Gave none of the sets of arguments an operation needs one of. |

**A field refused.** The connect routes name the field of `connect_field_required` and `connect_field_invalid`, and of
these two codes alone, so a form can mark it: the key connect answers `{ "error": "<code>", "field": "<name>" }`, and the
OAuth 2 start's landing carries `field=<name>`, encoded and set once; a `field` in the app's own `returnTo` is replaced,
or removed from every landing that names none. The name is compared whole with the names of the fields this sign-in
declares and a person fills, those `GET P/providers` lists (never a value the app pins), and never read out of the
error's message: at most such a name is answered, never any other text of an error. At the OAuth 2 start a field given
twice, or holding a character no value may hold, is named too. When more than one field is refused, one of them is
named. Every other code stays the code alone, whatever field its detail names, and so does `errorResponse` itself: it
knows no entry.

`base_value_invalid`, `base_host_refused` and `header_value_invalid` also refuse a value of the app's own config (its
`oauth` values, a client secret), and are answered the same way; at the OAuth 2 start every one of these refusals lands
on `returnTo` instead, as the callback's do. At the start an app's bad pin can also land on every person, shown to
them and not thrown: `value_undeclared` (a pinned name the entry lets no person give, such as Clover's `webHost`)
or `connect_field_invalid` (a pinned value off its choices). Pin values you have tested. Any other error is thrown,
whatever its message: a
refusal of the app's config or code (`oauth_client_missing`, `provider_unknown`, `sign_in_unknown`, `template_missing`,
…) is the app's bug, for its log as a 500, and another error's text is never answered. It is meant for the catch around
one library call. The handler answers or lands only
the refusal of the one library call a route makes (the OAuth 2 start, the key connect's sign-in, the callback's
exchange, the revoke); an error of the app's store, its keys, the vault, `user`, `onDelivery` or `onRevokeFailed`,
whatever its message, and a bug, reach the app's error handling as the same object and are never answered as if they
were fine.

## What keeps a connect safe

- **The app's own page.** `POST P/connect/:id` and `DELETE P/connections/:id` act only when `Origin` is exactly
  `baseUrl`'s origin, checked before the session, the body or anything else is read. Then the person, then the entry:
  an id configured for nothing is 404 whatever the request carries. Only then is the body's type checked: the key
  connect takes `application/json` alone, which another site's form cannot send; the OAuth 2 start, a form or no body.
- **The connect in flight.** The OAuth 2 start draws a state of 32 random bytes. It seals the entry id, the person, the
  PKCE verifier and the plain values with the vault under the person's tenant, and keeps them in `keys` as
  `connect:<state>` for ten minutes. The verifier never reaches the browser.
- **The callback's order.** It reads the state from the query, or from the posted form for an entry whose provider
  posts its callback. It takes `connect:<state>` before anything else, so every outcome spends the state; a state not
  of the shape the start draws (43 base64url characters) is a mismatch with nothing looked up, and so is a kept value
  that is no JSON; a kept connect the vault cannot open is thrown. Then the kept entry must be the route's and the cookie must hold the state, else `state_mismatch`. A session, when there is one,
  must be the starter's, else `user_mismatch`. A provider's refusal (no `code`) is `denied`. Only then is the code
  exchanged, and the connection saved for the person who started it.
- **The state cookie.** Behind https it is `__Host-integrations-connect=<state>; Secure; HttpOnly; Path=/;
  SameSite=Lax`, with no `Domain` and no `Max-Age`. On loopback http it is `integrations-connect`, without `Secure`.
  For an entry whose provider posts its callback as a form (ShipBob), it is `SameSite=None; Secure`, on loopback too,
  since a `Lax` cookie is not sent on a cross-site POST. Every callback outcome clears it with `Max-Age=0`.
- **Addresses from config alone.** The redirect URI is `<baseUrl>/callback/<id>` and the landing is `returnTo`;
  nothing in a request names either, or a client or a secret. An OAuth host comes from the config, or from a value a
  person gives at the start, which only the fields the providers list names can carry, each held to the entry's own
  host pattern or choices; never on an entry whose host is typed whole, and never at the callback, which finishes with
  the values sealed at the start. A refused start keeps nothing and sets no cookie, so a connect in flight in another
  tab goes on.
- **Webhooks.** The body is read up to 1 MiB and verified over its raw bytes before any id is read. Each delivery id,
  or each event's id in a delivery of many, has two keys in `keys`, named from the SHA-256 of the entry id and the id
  serialized as a pair, so any id gives keys of one length: `webhook:claim:<hash>`, which holds a token of this request
  for five minutes, and `webhook:done:<hash>`, kept seven days once the id is handled. An id another request has
  claimed makes the answer 503 `delivery_in_progress`. Holding its claim, an id with a done key is a duplicate. An event
  with no id is never a duplicate, and an id listed twice in one delivery is one. When every event is a duplicate, the
  answer is 200 and the app is not called. Once `onDelivery` returns, each new id gets its done key, and only then are
  the claims freed; every other way out frees them too.

## Values a person gives

Some OAuth 2 sign-ins need a value in their URLs: Shopify's shop, Zendesk's subdomain, a Zoho data centre. A person
gives it at the start, as a field of the form that posts there:

```html
<form method="post" action="/api/integrations/connect/shopify">
  <input name="shop" required> <button>Connect Shopify</button>
</form>
```

The fields a person may send are the ones `GET P/providers` lists for the entry: its plain fields (never a secret one,
nor one only the app sets) that the app's `oauth` values do not set, even to an empty value or to spaces alone, which
leave the field to its default. The start takes them as a form, or no body. Anything
else is refused before anything is kept or sent: a name not listed (a field the config sets, a secret field, a value the
provider's answer gives, `redirect_uri`, `state`) is `value_undeclared`; a name given twice, or a value holding a C0
control character (U+0000 to U+001F), DEL (U+007F) or U+FFFD (the replacement character, what a byte no UTF-8 holds
decodes to), `connect_field_invalid`. Any other character, a C1 control (U+0080 to U+009F) or another invisible one
included, goes on to the entry's own host and path rules. Then each value is held to the entry's own rules, as a
configured one is: a typed host to its host pattern, a path value to one segment, a chosen value to its choices. A field
left blank takes its default. A typed host value may hold dots and is held to the provider's own domain, so `a.b` under
`*.example.com` is `a.b.example.com`, a name the provider's own DNS answers for.

Pin in `oauth` what is the app's, not the person's:

- **A host typed whole** (GitLab's, Mattermost's and Pydio Cells' `host`: the entry's `http.host` is `*`, which allows
  any host). The callback sends the code and the app's client secret to that host, and the OAuth client is registered
  on one server, so such a host is never the person's: none of its fields is listed, and `integrations()` refuses one
  with no default left unset, empty or of spaces alone (`oauth_value_missing`). GitLab without a pinned host is gitlab.com.
- **A field only the app sets** (`app: true`: the data centre or the production or sandbox host the app's client is
  registered for). Set it in `oauth`, or it takes its default; `GET P/providers` never lists it. FreeAgent's
  environment and Clover's region are not marked: an app whose client is registered for one value pins it.
- **A value the app's client belongs to.** An app whose OAuth client is valid for one organisation (one Okta org, one
  Zendesk account) pins it: a person who types another organisation has the app's client secret and the code posted to
  that organisation's token URL, on the provider's own host, which refuses them.

## `onDelivery`

`onDelivery({ entry, request, events })` receives a verified delivery: the entry; the request with its method, its
URL on `baseUrl`'s origin, its headers and `rawBody`, the bytes received; and each event's `{ id, duplicate }`. A
delivery of many events can hold some the app has seen: skip those marked `duplicate`.

Delivery is at least once, on these terms. A delivery's ids are claimed for five minutes while your `onDelivery`
runs; a copy that arrives meanwhile is answered 503 `delivery_in_progress`, so the provider tries it again later. Once
`onDelivery` returns, the ids are remembered as handled for seven days, and a copy within them is a duplicate. When
`onDelivery` throws, the handler frees the claims and throws your own error on: your framework answers 500, and the
provider sends the delivery again, which reaches `onDelivery` again. **An app that catches around the handler must
answer a 5xx**, or the delivery is lost. When the process stops inside `onDelivery`, the claims run out after five
minutes and the provider's next retry is delivered. A delivery slower than five minutes can be delivered twice, and so
can one whose handled mark the keys store failed to write (that error is thrown on, as a 500). Keep `onDelivery`
short: it runs inside the provider's request, whose timeout it shares.

## `open` and `disconnect`

`open(entry, connectionId, owner)` answers a client typed by `entry`, or null when the connection is missing,
another person's or another entry's: one null for all three. It throws `provider_unknown: <id>` when `entry` is not
configured. The client runs on the configured entry, narrowed to the sign-in the connection was made with, so a
connection is never used with another sign-in's rules (`sign_in_unknown` when the configured entry no longer has it). An OAuth 2 connection's token is refreshed before it expires,
under the lock built from `keys`, and saved by compare-and-swap.

A client asks for its token once and keeps it for its life, asking again only when the provider refuses it. **Open per
request or job, never once for the process**: each `open` reads the connection again, and a key connection's key
with it, so a call never reads the store for a key. A `token` entry's token source
is kept for each connection while its secret's version holds, so opening per request asks the provider for one token
(for Metabase, one session), not one per `open`; a reconnect moves the version and gets a new one, and an older read
that ends late never replaces it. That source holds
the opened secret in the process's memory while it lives, or until `disconnect` there.

`disconnect(connectionId, owner)` answers false, reading and sending nothing, when the connection is missing or another
person's. For an OAuth 2 connection whose entry declares a revoke it reads the grant, then revokes it, waiting 10 seconds
at most, counted from before the grant is read: the person is waiting on the answer, and the revoke is best effort.
The revoke is sent once: a request revoke's call carries the budget's signal, and the engine never sends a call with a
signal again (a 429 is reported as it is, never waited for). Past 10 seconds its request is aborted, a grant read late
is not revoked, and `unavailable` is reported. A grant the vault cannot open (`SecretUnavailable`) and the revoke's own
failure go to `onRevokeFailed` and never stop the delete. Any other failed read (the store, the keys) is thrown,
revoking and deleting nothing. It then deletes the connection, and only then calls `onRevokeFailed`: what the hook
throws is thrown after the delete, so a hook that throws never keeps the connection. It answers whether it deleted
one. An OAuth 2 connection whose entry, sign-in or OAuth client the app no longer configures has nothing to revoke
with: it is deleted all the same, then `onRevokeFailed` hears a `provider_unknown`, `sign_in_unknown` or
`oauth_client_missing` error (`open` of it still throws that code). A delete the store fails is thrown to the app,
nothing reported; `disconnect` again finishes it, a second revoke's failure going to `onRevokeFailed`. A provider that returns
one grant for every connect to the same account (an entry marked `reusesGrant`, HubSpot among them) ends every
connection to that account when one is disconnected: the person who disconnects expects the grant gone.

A second connect of the same account keeps its connection id and replaces its secret. The same account means the same
person, provider, sign-in, account id and plain values, so one account id on two hosts of a typed-host entry is two
connections. A connect to an entry whose identify names no account id is always a new connection.

## The Node bridge

A plain Node server needs a bridge from its request to a Web `Request`. This is the reference app's, whole:

```ts
import type { IncomingMessage, ServerResponse } from 'node:http';
import { pipeline, Readable } from 'node:stream';
import type { ReadableStream as WebStream } from 'node:stream/web';

type Listener = (req: IncomingMessage, res: ServerResponse) => void;

/** A Web handler as a Node request listener. The URL is the app's own origin with the request's path, never its `Host`,
 * and a target that would read as another authority (`//host`) is refused, 400; the body goes on as the stream it is, so
 * a webhook's bytes arrive as sent; the answer streams back, and a body left unread closes the connection, so an upload
 * past a cap stops. A thrown error goes to `onError`, the answer a bare 500. */
export function bridge(origin: string, handle: (request: Request) => Promise<Response>, onError: (error: unknown) => void): Listener {
  return (req, res) => void (async () => {
    if (/^[/\\]{2}/u.test(req.url ?? '')) { res.writeHead(400, { connection: 'close' }).end(); return; }
    const { pathname, search } = new URL(req.url ?? '/', origin); // an absolute target keeps its path alone
    const headers = Object.entries({ ...req.headers, 'content-type': req.headersDistinct['content-type']?.join(', ') }).flatMap(([name, value]) => (value === undefined ? [] : [[name, String(value)] as [string, string]]));
    const body = req.method === 'GET' || req.method === 'HEAD' ? null : Readable.toWeb(req) as ReadableStream<Uint8Array>;
    const response = await handle(new Request(origin + pathname + search, { method: req.method ?? 'GET', headers, body, duplex: 'half' }));
    res.writeHead(response.status, [...response.headers, ...req.complete ? [] : [['connection', 'close']]].flat());
    if (response.body === null) res.end();
    else pipeline(Readable.fromWeb(response.body as WebStream<Uint8Array>), res, error => { if (error) res.destroy(error); });
  })().catch((error: unknown) => {
    onError(error);
    if (res.headersSent) res.destroy();
    else res.writeHead(500, { connection: 'close' }).end();
  });
}
```

A bridge must pass a repeated `Content-Type` on, joined, since Node keeps only the first, and the handler refuses a
body sent under two.
Mount it with `createServer(bridge('https://app.example.com', app.handler, report))` from
`node:http`. The [reference app](../../examples/reference-app) adds its own call route beside the handler.

## Your own store

The handler keeps connections in a `ConnectionStore` and short-lived keys in `Keys`. On Postgres, `postgresStore(query)`
and `postgresKeys(query)` are both, through your own client ([postgres](postgres.md)); `redisKeys(command)` keeps the
keys on Redis instead ([redis](redis.md)). `testing`'s `memoryStore()` and
`memoryKeys()` live in one process's memory, for tests and a first try. On another database, implement `ConnectionStore`
([vault](vault.md)) and `Keys` ([credentials](credentials.md)), and run `checkConnectionStore(store)` and
`checkKeys(keys)` against them ([testing](testing.md)). The library contains no database driver.

## What the app still owns

- Its sign-in and tenants: `user(request)`.
- Calling operations: through `open`, in its own routes and jobs. A route of the app's that acts with a connection
  checks `Origin` as the handler does.
- What a webhook means: `onDelivery`, and the ids it skips.
- Its log of `onRevokeFailed`.

## Known limits

- One state cookie per handler: a connect started in a second tab replaces the first's, whose callback then lands on
  `state_mismatch`.
- One sign-in per entry id: an app offers either the entry's first sign-in or the one it narrows to.
- One OAuth client per entry id, so one server per entry whose host is typed whole: an app connects one self-hosted
  GitLab, not each person's own.
- A reconnect keeps the account's first name.
- The shipped stores are Postgres's and, for tests, memory's; the keys can also live on Redis ([redis](redis.md)).
