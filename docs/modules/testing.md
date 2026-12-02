# `testing`

`testing` provides scripted `fakeFetch` routes, repeating `sequence` responses, `memoryStore`, `memoryKeys`,
`memoryLock` and `openLock`. `memoryStore()` is a `ConnectionStore` (`{ connections, tenantKeys }`) in the process's
memory, every row read or written a copy. `memoryKeys()` is `Keys` in the process's memory, its time read from `Date.now()`, so fake
timers move it. As a test double it keeps an expired key until that key is read again, and an add whose `ttlSeconds` is
not a whole number of seconds, 1 or more, rejects with a `TypeError` (`ttl_invalid`). `memoryLock()` is
`lockFrom(memoryKeys())`, the code path a shared store runs, its lease ending after its `ttlSeconds`. For a database,
[postgres](postgres.md) has `postgresStore(query)` and `postgresKeys(query)`. Each provider
module has a fake beside it at `<id>/fake` (`fakeHubSpot` from `hubspot/fake`, `fakeNotion`
from `notion/fake`), whose routes answer the calls its client makes, from data the app passes. Each client's own tests
pin its exact requests. `respondFrom(routes)` answers a request from routes or returns null, for an app's fixture mode.
`fakeFetch`'s `calls` are `RecordedCall`s: each request's method, URL, headers, its body as UTF-8 text (`body`) and as
its raw bytes (`bytes`, a file's).

## A fake derived from an entry

Any entry, with no module, gives an app a fake: `fakeProvider(entry, { key, values?, account?, client?, code?,
expiresIn?, operations? })` returns routes for `fakeFetch`. They answer for one credential, `key`, sent as the entry sends it (a
header, Basic or the query, the base filled from `values` with the engine's own rules): a request without it is 401
`{ "error": "unauthorized" }`, and so is one whose templated `http.headers` differ from those the engine fills from
`values`, compared as `Headers` sends them, outer spaces trimmed (one naming a saved value is checked on operations
alone: identify makes the value). A `content-type` filled from a value is not compared: its label is the engine's or
the app's to set. For a `token` entry, `key` is the value of its secret field (a client secret, a
password); for an OAuth 2 entry, the access token its token URL gives.

A signed entry's (`send: { sigv4 }`) `key` is its secret access key: every request, before any route, is 403
`<Error><Code>SignatureDoesNotMatch</Code></Error>` unless its `authorization` names the kit's access key id, the
region filled from `values`, `s3` and the day of `x-amz-date`, that time is within five minutes of now,
`x-amz-content-sha256` is the received body's SHA-256, `host`, `content-type` when received and every `x-amz-*`
received are signed, and the signature, recomputed from the request as received (its path and query read as the
provider reads them, decoded and encoded again; `host` from its URL), matches; a path holding `%2F` is refused too,
since a provider reading an object key decoded signs it as `/`, and so is a `host` header other than the URL's
authority, since a provider signs the host it received. An `xml` entry's answers are written as XML from the
same values: each key an element, a list's items its element repeated, a leaf its text escaped, the cursor absent on
the last page, an error `<Error><Code>…</Code></Error>`.

- Identify's request answers `account`, or by default `kit-account` at the answer paths of `identify.id` and
  `kit-name` at those of `name`: every path a template reads (`'{org.id}/{user.id}'`), else the first of a list.
- A `token` entry's token request answers `kit-token` (at its `token` path), `expires_in` and, at every
  `tokenAnswer.<path>` the entry reads, `kit-<path>` or the value `values` gives the `save` key that reads it (never
  over the token or `expires_in`). One whose Basic, content type, the entry's own `http.headers` or body differs
  from the request the engine sends for `key`, that lacks a plain templated header the engine sends there or carries
  one naming a saved value, is 400 `{ "error": "invalid_client" }`. Its calls then carry `kit-token`.
- An OAuth 2 entry's token, refresh and RFC 7009 revoke URLs, filled from `values`, take a form body, or a JSON one
  with `json`, and check the client authentication `clientAuth` declares (a Basic header and no `client_secret` in the
  body, `client_id` alone and no Basic header for a public client, `'none'`, else `client_id` and `client_secret` in the
  body and no Basic header) against `client`, by default
  `{ clientId: 'kit-client', clientSecret: 'kit-secret' }`: another is 401 `{ "error": "invalid_client" }`.
- Where an entry names `{appKey}`, the fake fills it with `kit-app-key`: a call or identify without that header value
  is 401, and a token request whose body or headers differ is 400 `{ "error": "invalid_client" }`.
  - A grant whose `content-type` is not the entry's encoding (`application/x-www-form-urlencoded`, or
    `application/json` with `json`) is 400 `{ "error": "invalid_request" }`, before its client is checked. A code
    exchange lacking a value the entry's `exchangeParams` declares, or carrying another, is 400 `{ "error":
    "invalid_request" }` too.
  - An OAuth 2 entry's authorize URL answers a 302 to the `redirect_uri` with the `code` and the `state` sent, for the
    client's `client_id`, a `redirect_uri` that is a URL, the entry's default scopes as its `scope` (joined as it
    declares; none asked where it declares none) and, unless the entry turns PKCE off, an S256 `code_challenge`; any
    other is 400 `{ "error": "invalid_request" }`. A value the entry keeps from the callback (`callback.realmId`) rides
    beside the code, `kit-realmId`, and anything else on the base's origin answers 403: a company the grant was not
    given. Each authorize request issues its own code, `code` (by default `kit-code`) first, then `<code>-2`, `<code>-3`
    and on: the token URL grants each once, to the `redirect_uri` its request named and a `code_verifier` whose S256 is
    its challenge (RFC 7636 §4.6); a code never authorized, or spent, is `invalid_grant`. The refresh URL (the token URL
    unless the entry names one) answers a `refresh_token` grant of `kit-refresh`, or of a later exchange's own refresh
    token (`kit-refresh-2` and on); where the entry repeats `redirect_uri`, only with the one that grant's code was
    bound to. Where it repeats `scope`, an exchange or a refresh whose `scope` is not the default scopes joined is 400
    `{ "error": "invalid_scope" }`. Any other grant is 400 `{ "error": "invalid_grant" }`.
  - Both answer `{ access_token: key, token_type: 'bearer', refresh_token, expires_in }` (`kit-refresh` on the first
    exchange, the refresh token sent on a refresh), with
    every `tokenAnswer.<path>` the entry reads, as a `token` entry's answer holds them, and, with `requireGranted`, the
    default scopes as `scope`.
  - The revoke URL answers 200 to a request naming a `token`, and 400 `{ "error": "invalid_request" }` to one naming
    none; on a revoke URL that is also the token or refresh URL, a request with a `grant_type` is that grant. A revoke
    the entry sends as a request (Slack's) carries the credential, as identify does, and is answered `{}`. A revoke the
    app's client signs (GitHub's) answers 204 at its method and URL to the request the engine sends for one of the kit's
    grants (each refresh token it issued) and `client`, compared as a `token` entry's request is (Basic, content type, the entry's own headers, body); another
    is 401 `{ "error": "invalid_client" }`.
- Each operation is routed by its base (its named one of `http.bases`, else the entry's), its method and path (each
  `{name}` one segment, or a `segments` parameter's one or more, decoded into `call.path`), or for GraphQL by its query. When two paths match a request, the one whose first differing segment is
  literal answers: `/items/recent` before `/items/{id}`, and `/a/b/{y}` before `/a/{x}/c`. Of two operations on the
  same method and path (folk's `people.list` and `people.search`), one whose required path, query, body, form and
  header parameters the request all carries (and, inside an object parameter, each of its required keys), and whose
  literals in those places all hold in it (in each list element; a `null` is no literal's value, nor a list's or an
  object's, but is carried for a `nullable` parameter), answers: the one with the most literals held first, a list's
  counted once for each of its elements (Missive's `messages.create`, `drafts.send: true`, before its `drafts.create`),
  then the most such parameters, the first declared on a tie. The derived fake answers a request that breaks every
  candidate's literals, or leaves out a required parameter (a `null` for one not `nullable` leaves it out), with 400
  `invalid_request`, as a provider refuses it; a body parameter, or a GraphQL variable, is carried only in a body that
  parses as JSON, and a form parameter only in a form (a body that does not parse as JSON, under a type that starts
  `application/x-www-form-urlencoded`) or as a multipart body's part (an object or a list as its JSON text); a body
  parameter of type `'bytes'` is carried by a request that carries a body, of any size (a zero-byte body is a file;
  a request with no body left the file out, whatever its headers say). The type is never checked beyond that and a
  multipart body's boundary: an entry's `content-type` template and an app's headers may name another. Identify's own
  request, at its base, by its method, on the route it shares at its own query, carrying exactly the bytes identify
  sends (none, or `{}` with `json`, compared byte for byte), is still answered, whatever its headers: where no
  operation on the route fits it, with identify's own answer (never a download's redirect).
  GraphQL operations are told apart by their query alone: of two with the same query, the first declared answers, and
  its variables are held to its required parameters and literals as above, except on identify's own request.
  An app's function for an operation gets `{ url, path, query, body, headers }`
  (the request's URL without the credential's query, a form body as its fields, each a string; the request's headers,
  lowercase) and returns the JSON answered with 200, `undefined` for a 404, or a `Response` answered as it is.
- Each operation the app does not answer is answered from its `result`: each type name a kit value, a literal itself,
  a list one element (enough elements for a `records` path through a later one, `boards.1.items`), an operation with
  no `result` `{}`. A download (`result: 'bytes'`) answers a 302 to its path on a second origin,
  `https://download.kit.test`, as a provider's signed storage host does (one with `link`, a JSON 200 naming that
  address in the nested objects its `link` names, or as the whole answer); there a GET with no credential, none of the
  entry's headers and no `authorization` or `cookie` header (on a `sigv4` entry, no `x-amz-*` header either) is answered
  the bytes the last upload of its object put there, else those of the last upload that named no object, else
  `kit-bytes` (`application/octet-stream`, its length), and one with any of them 400 `{ "error": "credential_sent" }`;
  the bytes are served only at the exact address the fake issued for that download, any other 404. An upload's bytes are kept for the object its request names: its path values, then
  the query values its operation does not fix. An upload that names no object (its answer names it) is what a download
  reads when no upload named the download's object. A `segments` value's `/` is matched as itself, never encoded. A multipart operation is answered only when every required part is there, each in
  the order the entry declares, a file part a `File` of any size and any other part a string (a fixed text compared as
  the engine sends it, each line break CRLF), else 400
  `{ "error": "invalid_request" }`, and a raw upload (a body parameter of type `'bytes'`) when it carries its file, of
  any size, or leaves out an optional one; each keeps a file it carries for its object. An app's function gets a multipart body's parts by
  name as `call.body`, and every body's raw bytes as `call.bytes`. A paged operation answers two pages by its shape and then
  ends: a cursor, a page number, an offset, the last record's value, a `Link` header or a next link, each where its
  shape reads it. With `noContent`, page two names a third and the third answers an empty 204, unless the shape reads
  a `total`: that walk ends at the two pages the fake states, before a third request. With a `key?` records list on a
  cursor, a `Link` header or a next link, page two names a third that leaves the list out and names none. An unpaged
  one answers its sample; a `HEAD` one its sample as headers (an integer as its digits, a boolean as `true`) with no
  body, and every answer to a HEAD has no body, its status and headers as answered (an `xml` entry's never written as XML). Without `noContent`, a next link's page two with `more` keeps its link and sets the flag false, so only
  the flag ends the walk. A request declared `json` (an operation, identify, a request revoke) is answered only when its
  body is a JSON object, whatever its content type names, else 400 `{ "error": "invalid_request" }`. An answer on
  identify's method and path, the app's or the derived one, also holds identify's answer,
  since one request answers both: `account`, when given, wins at its own keys; else the default kit values fill only
  the paths the answer leaves empty. A `save` key read from
  identify's answer that `values` leaves out is the value the fake answers there. `expiresIn` sets the token answers'
  `expires_in` (3600 by default). Each call is handed its request's `url`. `kitValues(entry)` gives the plain values the
  kit fills: a field's default, else its first choice, else the first host its `http.host` allows for a field that is
  the base's whole host, else `kit-<name>`, each host the token answer names, and `kit-<name>` for each value the
  callback carries.
  On a route two operations share, every request is routed afresh: a next page whose request drops the filter is
  answered by the other operation.
- The fake owns a GraphQL URL: a query it has no answer for throws
  `fakeProvider: no answer for this GraphQL query at POST <url>`. An app's own route for another query on that URL goes
  before the fake's routes, or into `operations`.
- `values` must be complete: the fake applies no `default`, as a client applies none. A key entry's fake missing a
  value its base or credential takes throws `template_missing` when it is made; a `token` entry's answers its token
  request with an error, so the sign-in fails as `unavailable`.
- `operations` is typed from the entry's own: an entry read as a wide `Entry` (from `catalogue.json`) takes none.
- A request no route matches is `fakeFetch`'s own "no route" error; a client, as for anything an app's own `fetch`
  throws, answers it `unavailable`.

```ts
// An app's test, for an entry with no module:
const key = signInWith(trello, 'key'); // Trello lists OAuth 2 first; this is its API key and token
const { fetch } = fakeFetch(fakeProvider(key, { key: 'kit-token', values: { apiKey: 'kit-key' } }));
const { account } = await finishConnect(key, { secret: { apiToken: 'kit-token' }, values: { apiKey: 'kit-key' }, fetch });
```

```ts
// An operation the app answers:
const { fetch } = fakeFetch(fakeProvider(notion, { key: 'kit-token', operations: {
  'pages.markdown': call => ({ markdown: `# Page ${call.path.pageId ?? ''}`, truncated: false }) } }));
const page = await client(notion, { token: 'kit-token', fetch }).pages.markdown({ pageId: 'p1' });
```

```ts
// A token entry: `key` is its secret field's value, and its calls carry `kit-token`.
const values = { accountId: 'kit-account', clientId: 'kit-client' };
const { fetch } = fakeFetch(fakeProvider(zoom, { key: 'kit-secret', values }));
const { account } = await finishConnect(zoom, { secret: { clientSecret: 'kit-secret' }, values, fetch });
```

```ts
// An OAuth 2 entry: the kit's client, and the code its authorize URL sends back, connect; the grant holds `key`.
const redirectUri = 'https://app.example.test/callback';
const start = await startConnect(linear, { clientId: 'kit-client', redirectUri, state: 'kit-state' });
const { fetch } = fakeFetch(fakeProvider(linear, { key: 'kit-token' }));
const code = new URL((await fetch(start.url)).headers.get('location') ?? '').searchParams.get('code') ?? '';
const { account } = await finishConnect(linear, { client: { clientId: 'kit-client', clientSecret: 'kit-secret' },
  code, redirectUri, codeVerifier: start.codeVerifier, fetch, onRevokeFailed: () => undefined });
```

Run `checkConnectionStore(store)` against each real store in the app's database test tier. It needs no seeded row:
under random ids, tenants and owners, so a shared database will do, it checks that `insert` stores a new connection and
answers its own id, and for a kept account (the same tenant, owner, provider and account key) answers that row's id and
its current version, changing nothing, while a null account key never matches and eight inserts of one account at once
answer one connection; that a tenant, an owner or an account key differing in case alone is another, in `insert`,
`list` and `remove`; that each sign-in kind and a null account round trip; that `get` and `list` never answer the
sealed secret, the version or the account key; that `list` answers that owner's connections alone, oldest first; that
`remove` deletes only the owner's row; that `replace` succeeds only at the current version and moves it, and of two
replaces at one version at once exactly one wins, its secret kept and the version moved past the one both expected; that every row read or
listed is a copy; and that two tenant-key inserts at once keep one key and a tenant-key `replace` is a
compare-and-swap. It removes every connection it inserted (a tenant key it made stays,
as the seam has no delete). A failure throws `checkConnectionStore: <what broke>`.

Run `checkKeys(keys)` against an app's own `Keys` (a database's or Redis's) the same way. Under keys of a random prefix,
so a shared database will do, it checks that `add` keeps a new key and refuses a live one, the first value staying; that
`take` returns the value once, with `value` only when it is the kept one (an empty `value` included); that keys are independent and that keys and
values holding `:`, `/`, Unicode text, or an empty value round trip, an add over a live empty value being refused; that
a 512-character key and an 8 KiB value round trip, and two keys differing only in case are two keys; that of eight adds,
of eight takes and of eight takes with the kept value of one key at once exactly one succeeds; and, through
`lockFrom(keys)`, that a second holder is `'busy'`, that the work's result is returned and its error rethrown with the
lease released both times, and that a lease of one second its work outlives lets a second holder in, whose lease the
first holder's release leaves in place. Keys of one second must be absent after just over a second, one of sixty still
live, and an add refused over a live key must not have lengthened its life: it waits once on the real clock, so it runs
without fake timers. A one-second key is asserted live only by the call right after its add, so the contract holds for a
store answering each call well under a second. A failure throws `checkKeys: <what broke>`.

## A delivery for a webhook route

`fakeDelivery(webhook, { url, body?, at?, challenge? })` returns a secret and a delivery signed as the webhook declares,
for an app's own webhook route: the kit chooses the secret, an Ed25519 pair's public key where the scheme verifies with
one. For `publicKey` it is the public key of an RSA 2048 pair made once per process, as SPKI PEM, or with `keyId` a key
set holding it under `kit-key` beside an Ed25519 decoy under `kit-decoy`, the key id header naming `kit-key`. The body
holds `kit-delivery` at each body path `deliveryId` names; with `deliveryId.each`, it holds a list of two
events instead, at the `each` path or as the whole body (which replaces the `body` given), with `kit-delivery-1` and
`kit-delivery-2` at those paths. With `challenge`, it is the handshake the webhook declares instead, never a list of
events, each condition of its `when` met at its body path or in its header, by one value that holds all of them, kept
where that field also carries the echo, and there one the engine echoes. `at` is the delivery's time in epoch
milliseconds (now by default), written in the unit the webhook declares; the secret is the same on every call for one
webhook. With `between`, the header's pieces are joined by it, a wrong signature before the right one, so a route that
reads only the first piece is refused.

## End to end

`pnpm e2e` runs the end-to-end suite in `e2e/` against the built package, imported by its own name
(`0-integrations/client`) as an app imports it, never from `src/`, with no network. The sweep runs every sign-in through the
[handler](handler.md), mounted in the reference app through its Node bridge, on memory, or with `INTEGRATIONS_TEST_DATABASE_URL` naming a
Postgres server (as CI's does) on `postgresStore` and `postgresKeys` in a database the run makes there, applies
`postgres.sql` to and drops at its end; `e2e/postgres.e2e.ts` then also runs the store's races across connections, and
is skipped, saying why, without it. With `INTEGRATIONS_TEST_REDIS_URL` naming a Redis server, `e2e/redis.e2e.ts` runs
`redisKeys` there (the contract and the races across connections) and `e2e/app.e2e.ts` keeps its apps' keys there;
without it the first is skipped, saying why. `pnpm consumer` packs the package,
installs the tarball as a consumer would (from the local store first, fetching only what it lacks from the registry) in a scratch folder outside the checkout, so nothing resolves from the checkout's own
`node_modules`, imports every subpath and type-checks a consumer file that names
every subpath's types, so a declaration naming a package the tarball does not install fails it.

The end-to-end world is one `node:http` server on 127.0.0.1, on a port the system picks, answering as the derived fakes
of the entries under test. The app under test passes the world's `fetch`: it keeps every URL the library built and
sends it to the world with the asked origin in `x-world-origin`, so TLS, DNS and the address guard are outside what the
suite proves; their own tests prove them.

Beside the sweep, `e2e/mechanisms/` holds one file per engine concern that only a real exchange shows:

- `redirects`: a same-origin 307 followed with its body and credential, another origin never but for a download's bare
  hop (no query credential on it, a `Location` holding the token, the Basic value or a credential's form as sent
  refused, the other host's error
  never the provider's, nor a reset there, a POST download's 307 refused), five hops at most;
- `bodies`: chunks, compression, a body cut midway, a reset retried on a read alone, error bodies past 10 MiB, a
  multipart body and a 64 MiB file sent with their lengths and sent again whole;
- `downloads`: a file's bytes read whole by the caller however slowly they arrive, 64 MiB read through without the
  memory growing by its size, and a body cut short an error; a linked download's link fetched on its own server as a
  bare GET, its bytes streamed to the app, and a link holding the token refused before any second request;
- `time`: a timeout and an abort that close the socket, a stated wait, a wait past the cap, pacing;
- `webhook-bytes`: a delivery verified over the bytes sent, a body time a minute old refused (the sweep sends only
  fresh deliveries, so this case is what refuses a stale one), and a body past the app's cap left unread;
- `guard`: with no fetch of the app's, a typed host on the loopback refused before anything is sent;
- `signature`: a signed request recomputed from the request line, headers and body a loopback server received, its
  path and query in the encoded form signed, a non-default port in its host, a retry signed again with its own date,
  another origin never sent;
- `xml`: S3's own pages read as lists of one, three and none to the absent token, a DOCTYPE refused, `SlowDown` retried;
  a HEAD read from its headers alone, whether answered a length and no body or a stray answer after its headers (the
  next request then reading its own answer), or handed by an app's fetch a body held open (its socket closed, on a JSON
  entry and a signed one); a size `01` skipped and reported.

For every operation, every literal at any path of a parameter's type (through list elements and optional keys alike),
the sweep calls through the app with the parameter filled whole and that literal changed, and expects 400
`param_invalid: <name>` with no request at the world.

The 429 step plays the first operation the engine reads as a read: its `kind`, else a GET or a HEAD; a POST or a
GraphQL read included. A sign-in with no operation is not refreshed through the app, and one with no read (every operation a write,
such as a call that spends credits) is not sent a 429: the sweep names each such step as skipped, with its reason.
The write step answers the first write the engine reads as a write with a 429 that states a short wait, and expects it
reported with one request: only a call marked idempotent is retried.
The revoke step finds the token in the request: as a Basic credential's user or password, compared whole, or anywhere
else in the request (a Basic header is read only decoded, so a pair sent unencoded is not found).

The bytes step uploads a file's bytes and downloads the same bytes back: the digests match; the upload reached the
world once, its file whole (by its digest), with its content type and every fixed value; an upload answered 429 or 5xx
is reported, never sent again, played on the entry given a retry policy so that the engine's rule is what holds; no
request to a host other than the base's origin (or one of `http.bases`) carries a credential; a body the world cuts short is an error, never a short file. It plays for every sign-in
whose entry declares an upload (an operation with a `'bytes'` argument) and a download. The file is 96 KiB that are no
UTF-8; the reference app takes it as its base64 text and sends it on as a `Blob`, and streams a download's bytes back. A
`segments` path value is sent as two segments, and the fake refuses its `/` encoded. The bytes step plants one key the
entry does not declare in the upload's answer and expects the caller never to see it.

The signature step changes one signed part after signing (a path byte or a body byte, through a fetch wrapper the app is
given for one call) and expects `rejected` with no retry; the 429 step's retried call is signed again with a fresh date;
the kit's stand-in secret appears in no recorded request, raw, base64 or hex. A path value the URL parser leaves raw
(`'`, `(`, `*`) is sent first, and answered: it goes in the form signed. Beside the catalogue's signed entries the sweep
always plays one of S3's shape declared in the sweep itself (`kitsigned`), with a path value, a fixed query value and a
write, so the signature step's path value, the fixed-value step and the write's 429 step run on a signed entry whatever
the catalogue's signed entries declare; the bytes step never does, since a signed request carries no file's bytes. The
fake recomputes a signature with the engine's own canonical request and signing key, so a defect inside those functions
passes the step: the unit tests that pin each step of the algorithm from AWS's page, and the `signature` file's own
verifier, are what catch it.

The sweep cannot catch a wrong fact. It runs each entry against a fake derived from that same entry, so where an entry
is wrong but agrees with itself (a path, a method, a host, a header name, where the credential goes, a parameter's name
or whether it is required, a paging key, a result key or type, a token, refresh or revoke URL, a webhook's header or
delivery id path), the fake agrees with it and the sweep passes. Only the provider's page, a recording from a real
account or a live check settles a fact. What the sweep finds is an entry whose facts contradict each other (a records
path outside its result, a paging shape the engine cannot read, a placeholder with no value), an engine defect in code
the fake does not share, and a defect of the reference app's wiring. The fake fills the base, the credential and a
token request with the engine's own functions, so a defect in those is for their unit tests to find.

### Against an independent emulator

`e2e/emulate.e2e.ts` cross-checks the entries the `emulate` dev dependency has a stand-in for (GitHub, Linear, Stripe,
Slack, Okta, Vercel, Resend, Google's, Microsoft's and S3) against that emulator on loopback, started on a port the
system picks for each entry and seeded with the row's data: a cross-check against an independently written emulator,
never a provider. An entry that passes keeps the tier it has. A pass is the emulator's reading, and each row names what
the emulator does not check for that entry (a key it takes whatever it is, an S3 request's SigV4 signature, the scopes
its sign-in page grants) and each sign-in or operation not played, each a skipped case with its reason. Each row maps
the entry's provider URLs to paths on the emulator, and the same cases read every row, each asserting what reached the
emulator and what came back: the sign-in played on the emulator's own sign-in page and token URL (its user picked by
posting the form its page draws) or with a key (the seed's own where the emulator checks one); identify's request and
the account it stores; each operation called through the reference app and its result read against the seed or the
records its setup makes (a paged one's records in order across two pages at least, a download's bytes, the headers a
HEAD answers); a delivery the emulator signs after a write, verified by the handler with the entry's declared scheme;
and the revoke, whose token is the one issued, after which the access token is refused unless the row says why the
emulator keeps it, and a refresh token the grant holds no longer exchanges. The revoke case signs in on an app of its
own, for a connection no other case calls on, so the cases hold in any order. Where the emulator serves no identify or
revoke, the case asserts the request the row names, method and path exactly, reached it and was answered as a path it
does not serve, and the calls go through the client.
A disagreement is a case that names the emulator's own answer (each request's status, and the text or the repeated
cursor it answers), its row naming what the entry sends, what the emulator does and what the provider's page says, so it
detects a change to the answers it asserts; where the two disagree, one of them is wrong, or the provider's page leaves
it open. A case that needs a connection or a record makes it itself, so it holds when run alone. The emulator needs
nothing outside the package: it runs wherever `pnpm e2e` runs, skips with the reason only where the host refuses it a
loopback port, and refuses to run while `EMULATE_BASE_URL` or `PORTLESS_URL` is set, since either sends its requests
elsewhere. `emulate` is pinned to one version, and an upgrade is reviewed explicitly, with the layer's run.

## The provider kit

The tests of a provider module with pages run `providerKit(scenario, { recording, fake })` (`src/kit.test-support.ts`):
sign in, a bad key, the first page, paging to the end, an incremental read and a 429, once on the provider's recording
and once on its fake, so the fake an app tests with answers as the provider does. A recording is the scenario's requests
and the provider's answers. One marked `synthetic` is built from the provider's documented samples; replace it from a
test account with `RECORD_PROVIDER=<recording>` and `RECORD_KEY` read at a prompt, as below, then read the file before
committing it: the recorder keeps every answer whole, so a live recording holds the test account's own mail. A
recording sits beside its entry as `src/catalogue/<id>.recording.json`, or `<id>.<part>.recording.json` for a provider
with more than one scenario, and `<recording>` is that name without `.recording.json` (the scenario's `provider`). A
scenario that names a `standIn` also needs a test account, given as `RECORD_ACCOUNT`: Microsoft's and Google's
(`microsoft.mail`, `microsoft.calendar`, `google.mail`, `google.calendar`) take a test mailbox's access token and its
address. The recording names the kit's stand-in in its place, so it replays without it. The scenarios read a whole
mailbox, or a primary calendar, two at a time: record from an account with a few of each. Microsoft's and Google's
synthetic recordings are played from the fakes until a test mailbox replaces them.

A lookup provider has no pages, so its tests run `lookupKit(scenario, { recording, fake })` instead: the key proof, a bad
key, a person found, one not found (null, with the credits the provider reports for it), a company and a 429. Its
recording stays synthetic: a real lookup spends a customer's credits, and the recorder refuses a provider with a module
but no list scenario of that name, so a sign-in alone never replaces a module's recording.

## Recording an entry with no module

An entry with no module, which sends a request when it signs in, becomes `recorded` from a test account with one
command. Read the key at a prompt (this works in bash and zsh), so it never lands in your shell's history:

```sh
printf 'Key: ' && read -rs RECORD_KEY && RECORD_KEY=$RECORD_KEY RECORD_PROVIDER=<id> RECORD_VALUES='{"<plain field>":"…"}' pnpm vitest run src/record.test.ts
```

- `RECORD_KEY` is the entry's secret field (a `token` entry's too). For an OAuth entry it is an access token: sign in
  to a test account with your app's own OAuth client (`startConnect` and `finishConnect`), and pass the grant's
  `accessToken`. An OAuth entry that reads its account only from the token answer, with no `identify.request`, sends
  nothing to record, and the recorder refuses it.
- `RECORD_VALUES` holds the test account's plain values, which are not secret. A field left out takes its kit value
  (its `default`, else its first choice, else, for a field that is the base's whole host, the first host its
  `http.host` allows, such as `kit.myfreshworks.com`, else `kit-<name>`). Every value in the base's host must be given:
  a field's, even one with a default or choices (Intercom's `apiHost`: the account may live in another region), and a
  host the token answer names (Pipedrive's `apiDomain`), each as the host alone (`company.pipedrive.com`, never the
  `https://` origin a token answer holds). Without it, or given as an origin, the recorder refuses before anything is
  sent, so a real key never goes to a host the kit chose. Each value given is written as its kit value, so a recording
  made on a sandbox or another region is written with the default host.
- A module's scenario of that name is recorded first. A provider with a module but no such scenario is refused before
  anything is sent. Otherwise the recorder signs in to the entry (a `token` entry's token request, then identify) with
  the key, then with a bad key, which must be refused as `rejected`. It writes `src/catalogue/<id>.recording.json`
  with `synthetic: false`, replacing any recording of that name, so the table test replays it with the kit's key and
  values and the entry's tier is `recorded`.

**What is written.** Each exchange is its method, its URL, its request body, its status, its `retry-after` header and
the wait headers the entry declares, each only when it holds a decimal number or an ISO 8601 instant the engine reads
(no other header), and
from the answer only the paths the entry reads:

- identify's `id` and `name` paths and every `save` path (a `tokenAnswer.` path is read in the token answer), a token
  answer's token and `expires_in`, and a body wait's path;
- the `path` of each condition in `identify.rejectWhen`, `errors.failed`, `errors.rules` and `http.rateLimit.when`, and
  the `errors.detail` paths. There a number or a boolean is kept, and a string only when it is a provider code as an
  error's detail takes one (letters, digits, `_`, `.` and `-`, up to 64): an error's message is never written.

In an answer the sign-in did not accept (the bad key's, or one the entry reads as an error), every kept string must be
such a code, whatever its path: there is no account to swap.

A path that reaches an object or a list keeps only its shell (`{}`, `[]`), which the paths read inside it fill. An
answer that is not JSON is written as `null`. Nothing else in an answer is written: no other token, name, address or
number.

**What is swapped.** The key becomes `kit-good-key`, each plain value given its kit value, and every token at the
entry's `token` path `kit-token`: inside the URL, the request body and the headers kept (as written, JSON-escaped,
percent- or form-encoded), and in the answers where they are a whole value. In the answers, the account's id and name
become `kit-account` and `kit-name` (read in identify's answer or the token answer), and each `save` value
`kit-<name>` (its key's name). A blank string at an identity or `save` path is written as the provider answered it:
there is nothing to swap. A number is replaced only when it is a whole value. Codes at the error and condition paths are
written as answered, apart from the values above, so the replay reads what the provider sent.

**When it refuses.** Before it writes, the recorder replays the file as the table test does. It writes nothing when:

- a sign-in request was answered with a redirect: point the entry at the final URL (a redirect's target can name the
  account, and the replay answers each request once);
- the file fails the table test's own replay check (`replayProblem`): the key signs in, to an account when the entry
  names an id, and the bad key is `rejected`, each sending no more requests than the file holds for it. The account is
  the engine's, from the file and the kit values: that the file holds nothing real is the swap's and the last check's
  work. Dropping or swapping changed what a rule reads (a `rejectWhen` on a header, which is not written; a message a
  rule compared; a swapped value a condition tests). The message says which sign-in changed;
- a value to swap is under 4 characters (an account id `7`, a region `eu`): it would match unrelated text, so record
  from an account whose values are longer;
- a real value is still in an exchange. Before the stand-ins are put in, each part is searched ignoring case,
  percent-decoded, and with every run of 6 or more base64 or base64url characters decoded from each of its first four
  characters (a Basic pair, a JWT's payload, a value after `state=`). The message names the stand-in, the exchange and
  the part (`url`, `headers`, `body`, `response`), never the value: for example an account named like a word of the
  API's host. Only what the recorder put in is exempt, so a real value that spells a stand-in inside it is still found;
- the sign-in with the key fails, or the bad key is not refused as `rejected`: the message gives the error's code and
  status, or the library's own error code, never the provider's text.

Of the environment, only `RECORD_PROVIDER` is printed (in the test's title and its messages).

**Before you commit it.** `src/fixtures-privacy.test.ts` runs on every recording, but it catches only email addresses
off the reserved domains and phone numbers written with a leading `+`. It misses names, street addresses, ids and
numbers in other formats, so read the file before committing it. Never copy a file from a `.record-test-*` folder
into `src/catalogue/`: those come from the recorder's own tests on a fake, and only a recording from a real account
makes an entry `recorded`.
