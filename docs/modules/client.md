# `client`

`client(entry, options)` returns an entry's client: the operations the entry declares, typed from it, `walk` to read a
paged one page by page and resume it ([A walk that resumes](#a-walk-that-resumes)), and `json`, `request` and
`paginate` for raw calls. Any [entry](catalogue.md) has the raw calls, so an entry with only `auth` and
`http` is already useful.

```ts
import { notion } from '0-integrations/catalogue/notion';
import { client } from '0-integrations/client';

const api = client(notion, { token: apiKey });
const page = await api.pages.markdown({ pageId }); // { markdown: string; truncated: boolean }
const me = await api.json('/users/me');
```

## Options

- `token`: a string, or a function `(rejected?: string) => Promise<string>`. The client calls the function once, and
  again with the refused token after a 401 (not one a `rateLimit` rule marks), so it can renew the token and the
  request is sent once more. The option is read once, when a call first needs a token, after every check: a client
  or a call that is refused reads none and calls no function. A missing or blank token is
  `TypeError('token_missing')`, thrown when a request needs it, before anything is sent. For a `token` entry (Zoom, PayPal, Metabase) pass `tokenSource(entry, { secret, values })`
  from `0-integrations/oauth` ([oauth](oauth.md#a-token-entry-tokensource)).
- `fetch`: the global one by default, or `guardedFetch` for an entry whose host the person types (`http.host: '*'`,
  GitLab). See [The address guard](#the-address-guard).
- `values`: the connection's plain values, as `finishConnect` returned them, for a credential or a base built from
  them (Aircall's `{apiId}`, Intercom's `{apiHost}`). Only `startConnect` and `finishConnect` apply a field's `default`: a
  client never does, so it needs the connection's `values` (a GitLab client given none would otherwise send a self-managed token to
  gitlab.com). A value the entry names that is missing, blank or neither a string nor a finite number is
  `TypeError('template_missing: <entry id> {<name>}')` before anything is sent (a base's value also before the token is
  read). The values are read once, when the client is built: an object the app changes later changes nothing the client
  sends (`tokenSource` keeps its own copy the same way). A base is filled and checked on the first request (see
  [catalogue](catalogue.md)), not when the client is built.
- `baseUrl` replaces the entry's base, for a test server or another path or version on the provider's host: used as
  given, neither filled nor checked against `http.host`, but like every URL the library sends to it must parse and be
  https with no username or password, its path must not end in `//`, and for an entry whose host is templated it must
  keep the filled base's origin (`TypeError('base_host_refused: <entry id>')`, before the token is read). A call with no
  path (a GraphQL call, `json('')`) is sent to it as written, a trailing `/` kept, as on every base, a named one too. An
  operation the entry sends to a named base of `http.bases` stays there.
- `clientId`: the app's OAuth client id, for an entry whose sign-in is OAuth 2 and whose `http.headers` name
  `{clientId}` (Deel's `x-client-id`): the types require it there and refuse it on a key or token sign-in and on an
  OAuth 2 sign-in whose headers do not name it, and a client without it, or with a blank one, is `template_missing`
  before the token is read. It is never read from `values`, where it is
  `value_undeclared`.
- `appKey`: the app's own key a provider issued it, the same for every connection, for an entry whose `http.headers`
  or token request name `{appKey}` (e-conomic's `x-appsecrettoken`): the types require it there and refuse it on any
  other entry, where it is never read (on a union of entries that differ, it is optional). Read once, as the token
  option is: when a call first needs it, after that call's checks and before the token, so a client or a call refused
  before then reads neither. Blank or missing is `template_missing` and one a header cannot carry
  `header_value_invalid`, thrown by each call that would send it, before anything is sent. No error detail holds it as sent, lower-cased or upper-cased (an echo in another mix of cases
  is not recognised), and a download's hop to another host carries none of it.
- `minIntervalMs` replaces the entry's.
- `timeoutMs` on `client()` bounds each attempt of every call of that client in place of the entry's own (30 s when the
  entry names none): a whole number of milliseconds from 1 to 2,147,483,647, refused with `timeout_invalid` when the
  client is built. An app that uploads large files makes a client for them, as it passes `minIntervalMs`.
- `headers` are merged with the entry's, a header of the same name winning; an operation's header parameters go over
  both, and the credential is set last. An entry's header may be a template over the plain fields and the `save` keys
  (Demio's `api-key: '{apiKey}'`), filled from `values` before the token is read: a missing or blank value is
  `template_missing`, a value (the template's own characters included) holding a character outside printable ASCII,
  space and tab `header_value_invalid`, and
  nothing is sent. One naming a `save` key is left out of identify's request and of a token sign-in's token request.
- `beforeRequest(url)` runs once per call before anything is sent (an app's metering). What it throws reaches the
  caller. The URL it sees never holds a credential sent in the query.

An OAuth connection passes a function that reads the grant and refreshes it under a lock:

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

## Every call

The credential travels as the entry says and never leaves the base URL's origin: a path that would leave it is
`TypeError('url_outside_origin')`, and a redirect is followed only on the same origin, at most five hops. A credential
sent in the query (SerpApi's `api_key`) is set on every hop, replacing a value of the same name from the caller or the
redirect, and no error the library builds holds the URL. A request an entry signs (`send: { sigv4 }`) goes out in
the encoded form it was signed in, and each attempt is signed as it is sent: a retry and a same-origin redirect hop
again, with their own time and URL, never a hop to another origin. A call times out after the client's `timeoutMs`, else the entry's (30 seconds by
default) and is paced `minIntervalMs` apart. A read is sent again only when the entry declares `http.retry`, never
with a caller's `signal`, and at most `retry.limit` times: after a 429, or an answer a `rateLimit.when` rule marks
(Google's 403 `rateLimitExceeded`, Notion's 529), waiting what it names, a `Retry-After` or the entry's declared
`retry.wait`, else `retry.defaultWaitMs`; and after a 408, 500, 502, 503 or 504 or a network failure (waiting a
positive `Retry-After` or a declared body wait, else a random share of one second doubled at each retry: at most 1, 2,
4 seconds and so on). A declared wait header counts only on a rate limit, since a reset header rides on every answer;
a declared body wait counts on any answer that holds it; a wait already past, or 0, counts as none. A rate-limit
rule's own `wait` (GitHub's reset) raises the wait to the later of the two, for the retry and the error; alone it does
not satisfy `retry.onlyStated`. No wait is longer than `retry.maxWaitMs`, and a retry never comes before the wait an
answer names: one longer than the cap is not retried, and its error carries it as `retryAfterMs`. With
`retry.onlyStated` (Jira), an answer that names no wait and a network failure are not retried. An answer
`retry.unless` names (HubSpot's daily 429) is never retried, a 401 never renewed: its error is reported at once, with
the wait it states. A call not marked idempotent, a timeout (it is `unavailable` at once), a 501, any other 4xx no such
rule marks and an `address_blocked` refusal are never retried; an idempotent DELETE is. A GET or a HEAD is idempotent unless
`idempotent` says otherwise. The limit counts per request sent: a redirect hop and the resend after a 401 each get
their own. An error answer is a `ProviderHttpError` or a `GrantRevoked` ([errors](errors.md)), classified by the
entry's rules. What the app's own `fetch` throws reaches the caller only where the engine made it (the address
guard's refusal, the engine's own `invalid_response`), and on a call alone (a revoke declared as a `request` is one) ky's own `HTTPError`, which a fetch built on
ky throws for an error answer, is read as that answer; anything else is `unavailable` with no message, name or cause,
on calls and on every OAuth request alike, since a fetch adapter's error can hold the request's headers. The library's
own errors never hold the URL.

## The address guard

`guardedFetch` (`import { guardedFetch } from '0-integrations/client'`) is a `fetch` that refuses private, loopback,
link-local, unique-local and metadata addresses (the ranges are in the
[design](../design/entries-and-engine.md#the-address-guard)): a URL that is not https, a host that is such an
address, and a name that resolves to one, as
`ProviderHttpError('request_failed', null, 'address_blocked')`, never retried. It dials only an address its own lookup
checked, and checks the connected address again before a byte is written, so a name rebound to a private address
between the two is refused. It answers a redirect without following it, as `redirect: 'manual'` does. It asks for no
compression (`accept-encoding: identity`, replacing a caller's), and decodes none. A body of a stated length sends
exactly that many bytes, or the request fails. Its 2xx is answered only once all of it was sent and counted, so a
server that accepts before the end never hides a length that differs; any other status is answered as it arrives (a
401 before the end is a 401, whatever became of the upload, as long as it can be read: a server that closes at once,
the body unread, resets the connection, and a write that meets the reset first fails the call as a network failure).

An entry whose host the person types uses it when the app passes no `fetch`:

```ts
import { gitlab } from '0-integrations/catalogue/gitlab';
import { client } from '0-integrations/client';

const api = client(gitlab, { token: accessToken, values: { host } }); // `host` as the person typed it
const user = await api.json('/user');
```

A typed host may carry a port and a path prefix (`gitlab.example.com:2443`, `example.com/gitlab`): the port is part of
the origin the credential is held to, never `443` or one of the Fetch standard's bad ports, and the prefix goes before
every path the host fills. The guard looks up the name alone and dials that port.

What the guard does not cover:

- An app's own `fetch` (a test fake, a wrapper, a proxy): the library cannot see what it resolves, so for a typed host
  it refuses only an address literal (`127.0.0.1`, `2130706433`) before the token is read. Pass `guardedFetch`, or no
  `fetch`, in production for an entry whose host is typed.
- An IPv6-only host behind NAT64: a typed host with only an IPv4 address resolves to a `64:ff9b::/96` address, which
  is blocked, so it is refused.
- A proxy: `guardedFetch` dials through its own agent and never through a proxy, even when Node is told to follow
  `HTTPS_PROXY` (`NODE_USE_ENV_PROXY=1`); a proxy an app's own `fetch` sends through resolves and dials for it,
  unchecked.
- An app's own `baseUrl` on an entry whose host is fixed, used as given (on a typed or named host it keeps the filled origin).

## Raw calls

Each takes a path after the base URL and `RequestOptions`: `method`, `query`, `headers` (over the entry's and the app's,
under the credential), `json`, `form`, `idempotent`, `signal`. A
`form` is sent form-encoded under the form's `content-type`, which wins over the entry's, the app's and the call's. A call holds one
body: the types refuse a `json` beside a `form`, and a call that passes both anyway, or a `paginate` of a form on a
shape whose cursor goes in the body, is `request_failed` before that request is sent. A path must start with `/` (or `?`, or be empty for the base itself);
one that does not is refused before the token is read, as `TypeError('url_outside_origin')` when it would change the
host and `TypeError('url_path_relative')` otherwise.

- `json(path, options?)` answers the parsed answer, and throws on an error answer.
- `request(path, options?)` answers `{ status, headers, data }` as it came, whatever the status.
- `paginate(paging, path, options?)` yields each page's parsed answer, following the entry's paging shape of that name.
  A cursor or next link that comes back is `invalid_response` (`cursor_repeated`), so is a numbered, offset or last-record page whose
  list has the same JSON text as the one before's or the first's (`page_repeated`), and one whose list is missing or no list, or whose `total` is missing, no non-negative whole number, or not yet reached at an empty page (`missing_fields`): an empty list ends it, and so does a page at which the pages or entries read reach the `total`. On a walk without `more`, a next value that is an object, a list or `true` is `invalid_response` too, the page holding it refused whole; beside a falsy `more` it ends the walk, and beside a truthy one it is `cursor_missing`. A next link, from a `Link` header or the body, may be a full URL or a path on the
  base's origin (Shortcut's search answers a path and query string); one outside the base's origin, path or
  `pathPrefix` is `invalid_response` (`next_link_foreign`), and nothing is sent to it.

## Operations

An operation's dotted id is a path on the client: `'pages.markdown'` is `api.pages.markdown(args, { signal })`.
[providers](../providers.md) lists each entry's operations.

- Each argument is checked by its declared type before anything is sent: `TypeError('param_missing: <name>')` or
  `TypeError('param_invalid: <name>')`. A literal type (`true`, `'agent'`), at the top level, inside an object or in each
  list element, fits only that value: Missive's `messages.create({ drafts: { send: true, … } })` sends, and its
  `drafts.create` never does. An argument that is not declared, or is `undefined`, is not sent. An operation
  with no required parameter may be called with no argument. An operation that declares body parameters sends a JSON
  object, `{}` when no body argument is given, and so does one declared `json: true`, which has no body parameter;
  one that declares form parameters sends a form-encoded body, each value a scalar as its string (an object or a list
  is `param_invalid`), with the form's `content-type` over any other.
- A header parameter is sent as the request header of its name, its value as its text, over the entry's and the app's
  header of that name (Cal.com's per-operation `cal-api-version`), never over the credential. A value holding anything
  but printable ASCII, space and tab (a CR, an LF, a NUL, `é`) is `param_invalid` before anything is sent.
- The answer is read by the operation's `result`: undeclared keys are dropped, and an answer that does not fit is
  `invalid_response`. With no `result` the answer is `unknown`, and a 2xx with an empty body (a 202, a 201, a 204)
  answers `null`; any other answer without JSON is `invalid_response`. With `notFound: 'null'` a 404 answers `null`.
  With `noContent: 'null'` an empty 204 answers `null` though a `result` is declared, and ends a paged operation's walk
  as a page with no records; any other empty answer to it is still `invalid_response`.
- An operation declared on a named base (`base: 'api'`, one of `http.bases`) is sent there with the same credential and
  headers; a redirect it answers is followed only on that base's origin, and a paged one's next links are read there.
  A name the entry does not declare, a base with a placeholder, or one the URL parser refuses is
  `TypeError('base_unknown: <name>')`, `TypeError('base_templated: <name>')` or `TypeError('base_host_refused: <id>')`
  when the client is built, before the token is read.
- A multipart operation sends its form arguments as `multipart/form-data` parts in the order the entry declares them: a
  file part takes a `Blob` (a `File`'s name is its filename; `fs.openAsBlob(path)` reads one from disk as it is sent,
  without holding it in memory: keep the file unchanged until the call ends), any other a string, a number, a boolean, or an object or list sent as its JSON. A string, a byte array
  or a stream given for a file part is `param_invalid`, and so is a `Blob` whose own `size` or `type` says other than
  its bytes; the request is sent from a copy over the same bytes, read from disk only as it is sent. The body is built once, with its exact length, and sent again as
  the same bytes on a renewal or a same-origin 307 or 308; a multipart call is never retried.
- A body parameter of type `'bytes'` (never `nullable`) sends a `Blob` as the whole body, or, left out where it is
  optional, no body and no content type; given, the body has the `Blob`'s type (else
  `application/octet-stream`) over any other and its size as the length (an app's or a call's own `transfer-encoding`
  is dropped); a renewal or a same-origin 307 or 308 sends it again
  whole. A file's bytes, raw or multipart, are never sent again after a 429, a 5xx or a network failure, whatever the
  operation's `kind`. `timeoutMs` bounds two waits of each attempt (a renewal or a redirect is another): the wait for
  the transport's `Response`, and then, for an answer the engine reads (JSON, XML, an error body), a second wait of
  the same length for that body. The library's own fetch (`guardedFetch`) hands back a 2xx only once its head has
  arrived and the last byte was sent, so there the first wait covers the whole upload, and any other status (a 401
  before the end) as soon as its head arrives; another `fetch` may answer as soon as the head arrives, which a server
  can send before it has read the last byte. A large file on a slow link needs a client whose `timeoutMs` allows for
  it: the first wait running out ends the call, and the upload is not sent again.
- A download (`result: 'bytes'`) answers the platform `Response`, its body unread: buffer it
  (`await response.arrayBuffer()`) or stream it (`response.body`); a body that breaks rejects that read with
  `TypeError('terminated')` and is never sent again. `timeoutMs` bounds the wait for the headers, and the call's
  `signal` the body, for as long as it can be read, once the call has returned too. A download its provider redirects
  to another origin (a signed storage host) follows that hop with
  no credential and none of the call's headers, through the address guard unless the app passes its own `fetch`
  (a query credential's name its `Location` repeats is dropped; a `Location` holding the credential in any form the
  request sent it, the token or a Basic pair's base64 among them, raw, encoded again, decoded or in another case, compared
  as bytes (non-ASCII text by its UTF-8 and, where a header carried it, its one-byte form), is
  refused), sent
  once: an error that other host answers, or any rejection of that hop's fetch (a transport failure, or whatever an
  app's own fetch throws) but the address guard's refusal and the caller's abort, is `request_failed`, detail
  `redirect_host_answered`, never the provider's `rejected`, `not_found` or `unavailable`, and a 2xx it answers is
  handed over as it is, never read by the entry's `errors` rules; a hop to http, with a username or a password, or a 307 or 308 that would resend a body there, is `request_failed`,
  detail `redirect_refused`, and one to a blocked address literal (`169.254.169.254`) is `address_blocked`, whatever
  fetch sends it. A download declared with `link` reads the file's link from its JSON 2xx (classified first) and
  fetches it as that hop away, even on the provider's own origin, so the link is in no answer's address and no error
  (the file's own response headers are the link host's, handed over as sent, as a redirected download's are): one missing, not a
  string or not an http or https URL is `invalid_response`, detail `link_missing`, and one on http, with a username or
  a password, or holding the credential or the app's key as the request sent them (raw, percent-encoded or decoded, in
  any case: the comparison a foreign `Location` meets; an encoding the request did not send, such as a token's base64,
  is not compared) is `redirect_refused`, nothing sent to it. A `path` parameter declared `segments` takes a value of several `/`-separated segments (an object
  key), each encoded; an empty segment, `.` or `..` is `param_invalid` before anything is sent.
- A paged operation is read with `for await`. It yields the records at `records`, or, with no `records`, the elements of
  a list `result` (an answer that is a list), page by page; a record that does not fit is skipped, and the `onSkipped(ids)` option hears once from each page that skipped any.

The client's own calls take some names. An operation id whose first dot-separated segment equals `json`, `request`,
`paginate` or `walk` (`requests.list` and `walks.list` are fine), an id `then`, an id with an empty segment, and an id that is a dotted prefix of
another (`pages` beside `pages.markdown`) are refused: the reserved names by `defineProvider` at compile time, and all
of them by `client` as `TypeError('operation_clash: <id>')` for an app's own entry.

A wrong entry throws when its client is built: a URL that is not a well-formed template or hosts that split
(`base_host_refused`, `host_split`, both before the token is read, and first in `finishConnect` too), a clashing id, a
parameter with no place in the request, such as a body or form parameter on a GET, the two in one operation, or a
header parameter on GraphQL, `nullable`, not a scalar or named `content-type`, `host` or a sign-in's credential header
(`param_unplaced: <id> <name>`), `json: true` on a GET, a GraphQL operation or one with a body or form parameter
(`json_unplaced: <id>`), `'bytes'` other than a read's whole `result` (a download is a GET, or a POST declared `kind: 'read'`), or an upload on a paged operation (`bytes_unplaced: <id>`), `link` beside no `result: 'bytes'`, beside `notFound`, at a path through a list index, or on an entry whose answers are XML (`link_unplaced: <id>`; on a HEAD it is `head_unplaced`, on a `'bytes'` that may not stand there `bytes_unplaced`, beside `noContent` `no_content_unplaced`), `multipart` on a GET, a GraphQL or a paged
operation, a read, or beside `json` or a body parameter (`multipart_unplaced: <id>`), `noContent` on an operation that is
no read, has no `result` or is a download (`no_content_unplaced: <id>`), a `HEAD` operation that is GraphQL, pages, has `records`,
`json`, `multipart`, `noContent`, a body or form parameter, or a `result` that is no flat object of lowercase header names, each a
`'string'`, `'integer'` or `'boolean'`, or names a credential or a link (`set-cookie`, `set-cookie2`, `authorization`, `proxy-authorization`, `www-authenticate`, `proxy-authenticate`, `location`: `head_unplaced: <id>`), a paging
shape the entry does not declare (`paging_unknown: <name>`), `linkCursor` on a paging shape other than `true` on a `nextUrl` or
`linkHeader` one (`link_cursor_unplaced: <name>`), `notFound` on a paged operation (`not_found_paged: <id>`), a `records` path that leads
to no list in the `result` (`records_unshaped: <id>`), an operation on a `page`, `offset` or `last` shape whose `records` is
not the shape's `list`, or on `last` a `key?` records list (`records_unpaged: <id>`), a GraphQL operation on a shape whose `send` is not `variables`, or
an operation with a path on one whose `send` is (`paging_unplaced: <id>`), and a parameter (or a literal query in its path) in the place its
paging shape's `send` writes, which the walk sends itself (for a body path, a body parameter named its first segment
whose type declares the rest, is no object or is `firstPage`), or a body cursor beside a form parameter, whose JSON would
replace the form from the second page (`param_paged: <id> <name>`), and a `firstPage` parameter anywhere but a `query` or
`body` one of an operation paged on a shape that writes its next value (`param_first_unplaced: <id> <name>`). A
wrong value throws when the call is made, before anything is sent.

An app's own entry declares operations the same way:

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

## A walk that resumes

`walk(id, args, { from })` reads a paged operation one page at a time, and can start after any page it read before, in
this process or another. Each page is `{ records, skipped, next, done }`: the page's records, as the operation's own
method yields them and typed the same; the ids of the records it skipped; `next`, the value that reads on after the
page (null after the last, but see [below](#a-list-that-reads-only-what-changed)); and `done`, true on a pass's last
page. `next` is plain JSON for the app to store as it is and never read: the next page's value (a
next link whole, without a query credential), on a list that stops at a count its answers name (`total`) the pages or
entries read so far, so a resumed walk still stops there, digests of the page just read and of the walk's first page,
and a digest of the call. `from` null, or left out, starts at the first page.

Store each page's records and its `next` together, after the page is handled, in one write: a walk that stops anywhere
(a crash, a deadline, a deploy) then reads a page again and never skips one. Delivery is at least once.

```ts
const api = client(tasks, { token });
for await (const { records, next } of api.walk('issues.list', { teamId }, { from: await stored() })) {
  await save(records, next); // one write: the page's records and the value that reads on after it
  if (Date.now() > deadline) break;
}
```

Inside a job, [`sync`](sync.md) runs this loop for you, with the deadline and a lease that keeps a second run of one
list from starting in the ordinary case.

A resumed page is a later page, sent as the walk would have sent it: a `firstPage` parameter stays off it. A `next`
belongs to the entry, the operation as the entry declares it (its id, everything its object says, and the paging shape
it names), the call's arguments in any key order, and where the request is sent without a credential: the base as sent
(a host in any letter case is the same one) and the entry's headers as the connection's plain values fill them (another
tenant named in one is another call). A `next` stored before an upgrade that edited the operation, even only its
description or its answer's shape, is `from_invalid`, and that walk starts again from its first page. It cannot
tell two accounts of one provider with the same plain values apart, so keep each `next` with the connection it was
read from. A next value equal to the one the
walk started from is `invalid_response` (`cursor_repeated`), and on a page-number, offset or last-record list a page
with the same records as the page before, the one the stored value was written after included, or as the walk's first
page, is `page_repeated`: each before the page is handed out, so a job that reads one page a run fails instead of
storing the same value forever. A value named earlier in the same run is `cursor_repeated` when the next page is asked for.

A stored `from` is the app's own row: on resume its shape (the keys a walk of this operation writes, each value in the
form it writes them) and the call it belongs to are checked, not its contents. Anything else is
`TypeError('from_invalid')`, before anything is sent or a token read: another call's value, another shape's, or a next
link the walk would no longer write (the base moved since, or the link leaves it). `from_invalid` means start again
from null. An id
that names no paged operation is `TypeError('operation_unpaged: <id>')` when `walk` is called.

### A list that reads only what changed

An operation whose entry declares [`since`](../design/entries-and-engine.md#since-a-list-bounded-by-modification-time)
names the parameter its provider reads as "modified after" (or since, or at or after) a time. A walk of it can end its
last page (`done`) with a `next` that is not null: `{ page: null, since, call }`, which starts the next pass at the
first page with that parameter set. Store it as any other `next`: the run after the end then reads what changed
since (on a list that follows the provider's link, what that link returns: below), and some records again (delivery is at least once). A list with no `since` still ends with null and reads the
whole list each pass.

- The bound moves only when the provider's answer carries its clock. With a `Date` on a pass's first answer, the next
  pass's bound is a second before the earlier of that `Date`, less the time the request took, and the app's clock as
  the request was sent, floored to the whole second: the app's clock only caps it. With none, or one that is no HTTP
  date, the next pass sends the bound this one sent, and a full pass is followed by another. The second earlier lets a
  filter that is strictly "after", or keeps whole seconds, still return a record changed as the pass started.
- The bound is fixed by the pass's first answer and carried in each page's `next` (`started`), so a pass stopped and
  resumed, hours later or in another process, ends with it. Each page the engine builds sends the same bound. On a list that
  follows the provider's next link, a `query` bound goes on the first page only, then the link is followed as the
  provider gave it; a `body` bound is sent on every page. A link that leaves the filter out makes the later pages
  unfiltered: where the provider keeps the cursor's position without it, the pass reads more, never less.
- The app's own value for that parameter is sent on a pass with no stored bound, and refused beside one:
  `TypeError('param_invalid: <param>')`, before anything is sent.
- `from: null` starts a full pass. Run one now and then: an incremental pass never sees a change the provider records
  with a time before the bound (its own clocks disagreeing, or a back-dated write), a record that shows in the list
  only after a later pass's bound was taken, or a deletion: a full read is what lets an app notice a record is gone.
- A bound or a start not in the form the walk writes (`2026-01-15T03:00:00Z`) is `from_invalid`.
