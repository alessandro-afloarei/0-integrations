# Entries and the engine: design

> [!NOTE]
> **Long reference document (meant for LLMs and maintainers).** This is the full internal specification for catalogue entries, category templates, and the generic engine (~2,100 lines). For short, human-scannable guides, start with the [README](../../README.md), [Contributing](../../CONTRIBUTING.md), or the [module docs](../README.md).

Status: accepted, 2026-11-25; amended the same day to drop compatibility with 0.12. This is phase 1 of the
[roadmap](../../ROADMAP.md).

## Intent

Today each of the 17 providers is written by hand: a definition, a client, a fake, a recording, a kit test, two
`exports` lines and a docs page. Adding one takes about nine edits and 200 lines. The catalogue will hold hundreds, so
the cost of one more provider is the thing this design minimises.

After this phase a provider is **one small file of plain data**, an *entry*, and one generic *engine* runs any entry:
sign-in, token refresh, "who is this account", revoke, authenticated calls with retry, paging, webhook checks, and
declared reads and writes with full types.

Five rules decide every choice below:

1. The code stays extremely simple and as small as it can be.
2. An app integrates with a few lines.
3. What repeats is abstracted once, in the engine.
4. Adding a provider is easy: one file, no test code, no registry to edit.
5. It is easy to maintain and test: one check, one end-to-end run and one install check, and every entry is exercised
   automatically, end to end.

## Goals

- `defineProvider({...})`: one typed, pure-data entry per provider in `src/catalogue/<id>.ts`.
- The engine runs any entry. The 17 current providers move onto entries. A module keeps only the calls that carry
  meaning; its sign-in, errors and paging are the engine's, read from its entry.
- A typed client inferred from the entry, with no code generation.
- Every entry gets authenticated raw HTTP for free, so an entry with only `auth` and `http` is already useful.
- One table test runs over every entry. A new entry adds no test code.
- `catalogue.json` is built from the entries, for docs, other languages and a connect screen.

## Non-goals

- New providers. They come in the next phase, in batches.
- Storage adapters, route handlers and the connect screen (later phases).
- Unified data models, a scheduler, a sync engine. `sync` is a function an app calls in its own job: it reads one list
  and keeps nothing.
- Describing every API feature as data. What data cannot say stays code, in a provider's module.
- Compatibility with 0.12. An old call is removed in the step that replaces it; nothing is kept for old callers.

## Anti-goals

- A second schema beside the types. The TypeScript types are the only schema; a test checks entries against them.
- A template language. Placeholders and paths only: no conditions, no functions, no arithmetic.
- A central `switch` on provider ids, anywhere.
- Fields that no provider uses yet. Each field arrives with the first provider that needs it and a test that proves it.
- zod in any published `.d.ts`.
- A build step that generates source files.

## What the research found

Five studies fed this design: three declarative systems read in depth, a field survey of smaller libraries and
standards, and a line-by-line map of this library. The findings that shaped it:

- **Defaults carry most providers.** In one large catalogue about 900 lines restate standard OAuth values. In another,
  half of all read operations use the default error handling and a fifth of the written handlers only restate it. So an
  entry states only what differs from the standard.
- **Four sign-in modes cover 90% of providers:** API key, OAuth 2 authorization code, basic, and client credentials.
- **Five paging shapes cover 93%:** none, cursor, page number, offset, and a next link in a header.
- **A handful of signature schemes cover nearly all webhooks,** and they fit a small data union.
- **Most "custom code" is one request and two paths.** 30 of 36 post-connection scripts in one system only make a
  request and copy a field. Declared `identify` replaces them.
- **Types can be inferred.** A spike typed arguments, results and paging from a plain-data entry with 37 lines of types.
  With 300 entries the check took 1.15 s, against 3.9 s with zod schemas in the entries.
- **This library's own repetition:** the client setup line appears 9 times, cursor reading 7 times, "not found is null"
  6 times, the fakes' key check 13 times. The 17 providers use about 25 distinct declared fields.
- **Nobody tests their catalogue well.** The studied systems check the schema and little else. Recorded replays per
  entry, run on every pull request, are the gap this library fills.

## Approaches

- **A. Entries as plain data, types inferred, engine in the core (chosen).** One file per provider, nothing generated.
  The entry prints to JSON as it is. The cost: operation shapes use a tiny descriptor language instead of zod.
- **B. Entries hold zod schemas.** Familiar, but zod would reach the published types, the catalogue would not print to
  JSON, and type checks are three times slower at 300 entries.
- **C. Generate a typed client per entry at build time.** Works, but adds a build step and files that drift from their
  source. Inference gives the same types with neither.

## The entry

```ts
import { defineProvider } from '0-integrations/catalogue';

export const attio = defineProvider({
  id: 'attio',
  name: 'Attio',
  fields: [{ name: 'apiKey', title: 'API key', secret: true }],
  auth: [
    { kind: 'oauth2', authorizeUrl: 'https://app.attio.com/authorize', tokenUrl: 'https://app.attio.com/oauth/token',
      authorizeParams: { response_type: 'code' } },
    { kind: 'key' },
  ],
  scopes: { default: [] },
  revoke: { url: 'https://app.attio.com/oauth/revoke', token: ['access'] },
  http: { baseUrl: 'https://api.attio.com/v2', retry: {} },
  identify: { request: { path: '/self' }, id: 'workspace_id', name: 'workspace_name',
    rejectWhen: [{ path: 'active', equals: false, detail: 'token_inactive' }, { status: 400 }] },
});
```

That is a whole provider: two sign-ins (OAuth 2, then a key), sign-in form, credential check, account identity, retry
and raw calls.

### Two small languages

- **Template**: a string with `{name}` placeholders. A name that is missing is an error that names the entry and the
  key. There are no fallbacks, conditions or functions. Each place that takes a template states its names:
  - `auth.send`: every plain field of the entry by its name, and `{token}`: the access token, or the key. Only a key
    entry's secret field is its credential, so only a key entry's `send` may also name it. An entry has at most one
    secret field, and a key or token entry exactly one. A plain value that is blank fills no template: it is missing,
    and nothing is sent.
  - `http.baseUrl`: every plain field and every `save` key by its name. See "A base filled from a value" below.
  - `http.headers` values: every plain field and every `save` key by its name, `{appKey}` (below) and, on an OAuth 2
    sign-in, `{clientId}` by its name. On a key or token sign-in `{clientId}` is a plain field of that name; a header naming it
    on a sign-in that has neither is left out whole (Deel's organization token), as a header naming a `save` key is left
    out of identify: the place decides, never the value. A plain field marked `optional: true` may be left blank. An
    `http.headers` value that is exactly that field's placeholder (`'{orgId}'`) is then left out whole on every
    request the entry's headers go to (a call and its hops, identify, a token request, a request revoke); given, it is
    filled and checked as every header value is. In a catalogue entry it stands nowhere else: the table test refuses an
    optional field in a base, a URL, `send`, a body, a query or a header value with other text, so a credential, a host
    or a path never depends on whether a value was typed. In an app's own entry, where the field stands anywhere else a
    blank value is `template_missing`, and nothing is sent. `startConnect`'s form carries `optional`. An entry whose
    plain fields are all optional takes its calls without `values`, and a call on any entry may leave an optional key
    out. Each is filled from the connection's
    `values` on every request the entry's headers go to (a call, its redirect hops, a request revoke, a `token`
    sign-in's token request), before the token is read and before anything is sent; a missing or blank value is
    `template_missing`, as in a base, and nothing is sent. A header that names a `save` key is not sent on identify's
    request, which makes the value, nor on a `token` sign-in's token request, which comes before it: there the header
    is left out whole. The place decides, never the value: a call whose `values` lack the key is `template_missing`. An
    OAuth 2 entry whose request or `client` revoke would carry a header naming a `save` key is refused when a connect
    starts and before its finish reads the code, `TypeError('revoke_header_saved: <entry id>')`, as the table refuses
    it: the revoke after a failed identify has no saved value yet, so it would fail unsent and leave the grant live. A
    filled value holding a character outside printable ASCII, space and tab (a CR, an LF, a NUL, `é`) is
    `TypeError('header_value_invalid: <entry id> {<name>}')` before the token is read; the whole value is checked too,
    so a character the template itself holds is `TypeError('header_value_invalid: <entry id> <header>')`. A header
    left out before the save is still filled and checked, its saved values read as empty, before a secret or a code is
    read. Header order is unchanged: the entry's, the app's `headers`, the operation's header arguments, the
    credential, a form's type. An app's header or an operation argument of the same name replaces the filled one (an
    app may switch a tenant for one call); nothing replaces the credential. The table refuses a template in a header
    the request's own sending owns: the credential's, `authorization`, `proxy-authorization`, `cookie`, `host`,
    `content-type`, or one that frames or routes the request (`content-length`, `transfer-encoding`, `connection`,
    `upgrade`, `expect`, `keep-alive`, `te`, `trailer`, `proxy-connection`), in any letter case (an app's own entry is
    not checked).
  - `{appKey}` is the app's own secret that the provider issues to the developer, the same on every connection
    (e-conomic's App Secret Token, BILL's developer key, Postscript's partner key). The app passes it as `appKey`; it
    is never a field or a `save` key, never in `values`, never on the connect form, never returned. It fills an
    `http.headers` value and a `token` request's body value. Never a URL, a host, a base, `http.bases`, a query, a
    GraphQL body, identify's path, a revoke's URL or body, an OAuth 2 URL or a sign-in's `send`. The code exchange, the
    refresh and an RFC 7009 revoke never carry `http.headers`, so they never carry it. In `authorization` it stands
    alone or after `Bearer`, and only on an entry whose every sign-in sends its credential in another header; never on
    OAuth 2. It is a credential: read after the entry's own checks, once per step (a client reads it once, where its
    first call needs it, as it reads the token option), and again on each renewal a token
    source makes (a token source's request reads it just before its URL and header checks, which fill it), checked as a
    header value is (a character outside printable ASCII, space and tab, a CR, an LF, a NUL or `é`, is
    `header_value_invalid: <entry id> {appKey}`), and blank or missing is `template_missing: <entry id> {appKey}`,
    before the person's secret, a code or the token is read and before anything is sent. No error detail holds it as
    sent, lower-cased or upper-cased (an echo in another mix of cases is not recognised), and a download's hop to
    another host whose `Location` holds it in any form it was sent is refused with nothing sent. The table refuses it
    anywhere else in an entry. At run time the engine refuses it in every template it fills, and a field or a `save` key
    named `appKey`, as `app_key_unplaced: <entry id>` before the token is read (an operation's path when its client is
    built).
  - `identify` and `save` values: the lookup described under `identify`.
  - `webhook.signed`: `{body}`, `{timestamp}`, `{method}`, `{url}`.
  - an operation's `path`: its declared `path` parameters.
- **Path**: a dotted path into an answer (`data.user.id`, `errors.0.code`). At each level the whole remaining path is
  tried as one key first, so `@odata.nextLink` reads the key of that name. A list of paths means "the first one
  present". One helper reads them everywhere.

A **condition** (`When`) is shared by error rules, rate-limit rules, `retry.unless` and `rejectWhen`:

```ts
type When = { status?: number | 'error'; header?: string; path?: Path; detail?: string | true;
  equals?: string | number | boolean; in?: readonly string[]; startsWith?: string; contains?: string };
```

Every stated part must hold. `status: 'error'` is any answer outside 2xx. One of `header` or `path`, never both,
selects the value compared. A comparison (`equals`, `in`, `startsWith`, `contains`) needs one of them, and a header
compares only to a string. With no comparison the value only has to be present: here that means not `undefined`, so a
`null` counts. (In `identify`, present means neither `undefined` nor `null`.) `contains` ignores case. `detail` tests
the provider's own error code as `errors.detail` reads it: a string must equal it, `true` means there is one. There
are no regular expressions in entries.

### Fields of an entry

Only `id`, `name`, `auth` and `http.baseUrl` are required. Everything else has a default or is absent.

| Field | What it declares | Default |
|---|---|---|
| `id`, `name` | Identity. | — |
| `categories` | What the provider is for: one or two of a closed list, the first the main one. Every library entry has them. The list: `tasks`, `docs`, `chat`, `code`, `monitoring`, `crm`, `sales`, `mail`, `calendar`, `meetings`, `support`, `marketing`, `finance`, `hr`, `storage`, `ecommerce`, `phone`, `design`, `analytics`, `search`: a closed list of 20; a new value arrives with the first entry that needs it. | — |
| `docs` | The provider's own page that states what the entry declares, https. Every library entry has one. | — |
| `fields` | What the user enters to connect: `{ name, title, secret?, default?, help?, choices?, optional?, hosts?, app? }` (`hosts`: the other hosts a choice fills, below). A connect screen is drawn from these. A plain field left out or blank takes its `default` in `startConnect` (an OAuth 2 start) and `finishConnect`, the only places a default is applied; `choices` lists every value it accepts, the `default` among them. A secret field has neither. An `optional` plain field (never beside a `default` or `choices`) left out or blank is kept as `''`, and its whole-value header is not sent. `app: true` marks a plain field whose value belongs to the app's OAuth 2 client registration, where the provider's page says the client is registered for that value (a data centre, a production or sandbox host): the handler never asks a person for it, and the app sets it in its config. It stands only on a required field (never `optional`: the app must set it) that no key or token sign-in reads (the entry's own `fields` are read by a later key or token sign-in that declares none of its own): with no client there, the value is the person's (refused by the table test, and as `app_field_unplaced` by `integrations()`, `client()` and the connects). | none |
| `auth` | A list of sign-in alternatives (below). | — |
| `scopes` | `{ default, requireGranted? }`. `requireGranted` refuses a grant that lacks a requested scope. | none |
| `identify` | How to learn the account, and so also the credential check (below). | no check |
| `save` | Values kept on the connection after sign-in: `{ hubId: 'tokenAnswer.hub_id' }`. | none |
| `revoke` | `{ url, token: ['refresh', 'access'] }` (RFC 7009), `{ request }`, or `{ client: { url, method?, token, body, json?, basic? } }` (a request the app's client signs), each with `goneErrors?`. | none |
| `http` | `baseUrl`, `host?` (the hosts a templated URL of the entry may have: the base's, an OAuth 2 URL's, a token request's; a name, a list of hosts, or `*`: any, address-guarded), `bases?` (named extra base URLs), `headers?` (templates over the plain fields and the `save` keys), `timeoutMs?`, `minIntervalMs?`, `retry?`, `rateLimit?`, `xml?` (every answer is XML, below). | 30 s, no pacing |
| `errors` | Where the provider's error code is, and how answers map to error codes (below). | status only |
| `paging` | Named paging shapes (below). | none |
| `webhook` | The signature scheme (below). | none |
| `operations` | Named reads and writes (below). | none |

#### A base filled from a value

A placeholder in `http.baseUrl` names a plain field or a `save` key (in the host, one read from the token answer is a
named host, below). In the host (between `https://` and the next `/`)
it is a host part, and the base needs `http.host`, the hosts a templated URL of the entry may have: a name (`api.example.com`), `*.`
and a domain (any name ending in `.example.com`, never `example.com` itself), a list of those (the filled host
matches one), or `*` (any). Intercom's region is the first: its access token's `baseUrl: 'https://{apiHost}'`, with
`apiHost` a field whose `choices` are its three API hosts and `host` those three names; Smartsheet's products are the
first list, `host: ['api.smartsheet.com', 'api.smartsheetgov.com', 'api.smartsheet.eu', 'api.smartsheet.au']`.
In the path it is one segment: `encodeURIComponent` of the value, so `a/b` is sent as `a%2Fb`; a value that is `.`
or `..` is `TypeError('base_value_invalid: <entry id> {<name>}')`, and a base with no
placeholder in its host needs no `http.host`. Jira's is the first: `baseUrl:
'https://api.atlassian.com/ex/jira/{cloudId}'`, with `cloudId` a value its `save` keeps.

- The base is filled once per client, on its first request or the first read of its `baseUrl`, never when the client
  is built, and always before the token is read (a client's token function is not called; a token given as a string
  is the app's own value, read when the client is built) and before `beforeRequest`. An app's own `baseUrl` is used as given,
  after the one check below that every URL the library sends to passes; on a typed, chosen or named host it must keep the
  filled base's origin (else `base_host_refused`, before the token is read); on a fixed base it is the app's own
  explicit choice of origin.
- A call with no path (a GraphQL call) is sent to its base as written, its one trailing `/` kept, on every base (the
  entry's, a named one of `Call.base`, an app's own) and whatever makes the call (an operation, identify, a revoke); a
  call with a path is joined to the base with one `/`, so a path never makes `//`. An entry's base may end in one `/`
  only where every call with no path is GraphQL (the table test refuses a base ending in `//`, and one ending in `/`
  beside a REST call with no path); any base whose path ends in `//` is `base_host_refused`, before the token is read.
- The value is the connection's plain value or saved value, read from the `values` the app passes; none (or a blank
  one) is `template_missing`. Only `startConnect` and `finishConnect` apply a field's `default` (and return it in
  `values`): a client, a refresh and a revoke never do, so they need the connection's `values`. A value in the host
  that is not a host part (ASCII letters, digits and `-` in dot-separated labels; no port or path but on a typed host,
  below) is `TypeError('base_value_invalid: <entry id> {<name>}')`. A value the entry's sign-in does not declare
  (neither a field nor a `save` key) is refused, `TypeError('value_undeclared: <entry id> <name>')`, before a
  credential is read or anything is sent, so a connection kept from another sign-in never reaches the wrong host.
- Every URL the library sends to (an entry's base, filled or fixed, an app's own, a token URL, an OAuth 2 authorize,
  token, refresh or revoke URL) must parse and be https with no user or password, and a templated host must match
  `http.host` (a name only itself, the URL parser's lowercase form, `*.d` only a name under `d`), and a chosen host's
  value (below) be exactly one of its field's choices, else `TypeError('base_host_refused: <entry id>')`, before a
  secret is read or sent. The credential then never leaves the filled base's origin.
- Every URL an entry declares (the base, `http.bases`, the OAuth 2 URLs, a token request's URL) is a well-formed
  template (`hostPart`): `https://`, then ASCII letters, digits, `.`, `-` and `{name}`s with an optional literal port,
  then `/` or the end. Nothing the URL parser reads otherwise (`\`, `@`, `?`, `#`, a third `/`, a tab or newline) can
  stand in the authority, so the host the parser reads is that host part, filled. An entry with any other declared URL
  is `base_host_refused` before anything is sent, on every path (`checkHosts`, which then runs `hostSplit`), and the
  table refuses it.
- A typed host (a declared URL's whole host, one placeholder of a plain field the person types and no `save` key,
  `http.host: '*'`) may carry a port and a path prefix: `name[:port][/segment…]`. The port is `1` to `65535`, written without a leading zero, never `443` (the URL parser
  drops it, so `name:443` and `name` would be two spellings of one origin), and never one of the Fetch standard's bad
  ports. The prefix is one or more segments of ASCII letters, digits, `-`, `.`, `_` and `~`, none `.` or `..`, with no
  `%`, `?`, `#`, `@`, `\`, empty segment or trailing `/`; it goes before the path of every URL the host fills, the
  OAuth 2 URLs included.
  - The port is part of the origin: the credential goes to that origin alone, a redirect to the same name on another
    port is another origin, and a next link must be on it. The prefix is no boundary: the credential goes to the
    origin, as the web treats one, so two apps under two prefixes of one origin are one trust domain.
  - A host the entry wrote, a chosen host, a named host, a value `save` fills (an answer never chooses a port or a
    path) and a placeholder composed into a host take no port and no prefix (`base_value_invalid`): a provider's own
    cloud is reached on 443. The address guard reads the name alone; a port never lets a blocked address through. A
    catalogue entry's URL holds no literal port, and a whole host's `default` is a bare name (`gitlab.com`); an app's own
    entry may write a literal port and path in its URLs, and its whole host's `default` is checked as a typed value is.
- `host: '*'` is a host the person types (GitLab's own server). It is allowed only on a base whose whole host is one
  placeholder, never in a list (the table refuses it there, and the engine matches no host with it), and the entry is
  reached through the address guard below. A filled host that is a blocked address (`127.0.0.1`, `2130706433`) is
  refused before the token is read, whatever `fetch` the app passes. A name and a list keep the global `fetch`: each
  name in them is the provider's own, a domain name whose last label holds a letter, never an address (the table
  refuses `127.0.0.1` and `*.0.1`). A public suffix (`*.co.uk`) is not refused: that needs a suffix list.
- Every OAuth 2 URL (authorize, token, refresh, an RFC 7009 or a `client` revoke) is filled by this rule, from the
  plain fields alone: a secret field or a `save` key named there is `template_missing`, since neither exists before the
  exchange. A URL with no placeholder is used as written. `{clientId}` is the app's OAuth client id, filled from the
  client the app passes (`startConnect`'s `clientId`, `client()`'s `clientId`, `revokeGrant`'s `client`), never from
  `values`: one encoded path segment of an authorize URL on a fixed host (Checkr's `/authorize/{clientId}`) or of a
  `client` revoke's URL, a segment no `.` or `..` segment of the template, raw or encoded, removes, and a value in
  `http.headers` (Deel's `x-client-id`); a blank one is missing in either place,
  `template_missing` before a secret or the token is read. An OAuth 2 sign-in declares no field and no `save` key of that name (a saved one would leave the header out of identify). The refresh URL alone may also name a host the token answer names, as its
  whole host (below), and is filled and checked when a refresh is sent. `startConnect` and `finishConnect` (every kind)
  fill and check every URL the entry declares (the base, `http.bases`, the OAuth 2 URLs, a revoke's, a token request's)
  from the plain values before the person is sent anywhere and before the code, the verifier or a secret is read, a
  `client` revoke's with the app's client id (a form's, which has none, with a stand-in): a value the provider
  supplies later (a `save` key) stands in, and a host it fills is checked when it arrives; a token request's URL is
  checked with the plain values alone, as it is sent, since no value its answer saves exists before it.
- **On a typed host, a credential goes only to that host.** When the base, an `http.bases` value, an OAuth 2 URL or a
  token request's URL takes its host from a value the person types, every one of them has exactly the same host part
  (`https://{host}`), but for the one exception below, where no token issued by a host that is not typed, at the token
  URL or the refresh URL, goes to a typed host: on a person's own server the registration, the sign-in and the calls
  all belong to that server.
  The hosts of an entry's declared URLs may differ where a host the person types stands among them only when ONE plain
  field fills every typed host, composed as `{field}.<the provider's own domain>` or the whole host, `http.host` names
  that domain (never `*`), and no token issued by a host that is not typed, at the token URL or at the refresh URL
  (which answers a new token), goes to a typed host: where the token URL, the refresh URL or a `token` request's URL is
  fixed, chosen or named, the base, an `http.bases` value, the refresh URL and a revoke URL are not typed. So a typed
  host may issue a token that goes to the provider's fixed API host, and a fixed authorize host may send the person to
  a typed token host (`lightspeedx`); a cloud's token never goes to a host the person types (Keka's shape stays
  refused). A typed label reaches every name under the provider's domain, as on every typed host. A cloud's
  fixed token URL never pairs with a typed base, nor a key on a typed host with a fixed second base, nor a fixed token
  request with a typed base, nor two typed fields, nor a typed host beside a named one.
  Kustomer's OAuth 2 is the first: its authorize URL on `{org}.kustomerapp.com`, its token and its calls on
  `{org}.api.kustomerapp.com`. `hostSplit(entry)` is the check: the engine refuses such an entry with `TypeError('host_split: <entry id>')` in
  `authorizeUrl`, before every exchange, refresh, revoke and token request, and where a call chooses a named base,
  before anything is built or sent, and the table runs it as a rule on every sign-in. An entry whose hosts are all fixed
  (a value only in the base's path) is unaffected. No host is ever read from the callback's query: the callback is the
  person's browser. A value the callback carries is read only as one path segment of the base, where the entry's `save`
  names it `callback.<parameter>`. An app's OAuth 2 client belongs to where it was registered: its secret goes only to
  the hosts the entry declares for it, a typed one included, so an app never takes an OAuth 2 host from a request
  without finding the client registered there.
- **A step reads what it is given once, at its top.** A client's call, `authorizeUrl`, `exchangeCode`, `refreshGrant`,
  a revoke, a token request, `startConnect` and `finishConnect` each read every option they use once into their own
  copy (a body as the bytes sent), check that copy whole as it will be sent (every URL, every header under its own name,
  the credential and a signed body with stand-ins for the secrets), then read each secret once and send the copy, the
  same bytes and headers on a redirect, a retry or a renewal. The client id is public and read before the secrets, and
  checked as a `{clientId}` template checks it wherever it is sent: a blank one is `template_missing`. An exchange's
  redirect URI that is no string, or blank, is `redirect_uri_required` at its top, and its form is built before the
  client secret is read. A paged walk is one call, every page sent from its one copy: its JSON body the bytes a call
  sends, a body cursor written beside the text of every other value. A client keeps the values it was built with, each
  read once then, as a token source keeps its own: a value an app changes later goes with no call and no renewal, so a
  renewal's secret never goes to another host than the calls; a header an app changes between two calls goes with the
  second. A client keeps the base of its first call whose checks pass.
- **A value the callback carries.** On an entry whose one sign-in is OAuth 2, `save: { realmId: 'callback.realmId' }`
  keeps the redirect's `realmId` (QuickBooks') and fills the base's `{realmId}`, a path segment. `save` keeps it under
  the parameter's own name. Its placeholder occurs once in the base, as one whole segment of its path: never in a
  query, a `#` part, a host or part of a segment, and the URL identify sends (the base, then its path) is the path
  the URL parser reads, with no `.` or `..` segment, raw or encoded, that would remove it: so what identify sends is one
  encoded segment equal to the value. Though an `http.headers` template may name a `save` key, a header never holds a
  callback value, directly or through a saved value derived from it (a `save` key reading it as `callback.*` or
  `connection.*`, or reading an id that does as `{id}`, at any remove): an entry whose header names one is refused as one
  placed anywhere else is.
  - It is plain data, as trusted as a plain field: the person can edit their own callback. It is never a credential,
    never in a header, an OAuth 2 URL, an `http.bases` value, identify's path or a host, and never in an error detail.
    `code`, `state`, `error`, `error_description`, `error_uri` and `iss` are no callback value. An entry that keeps one
    otherwise (on a host, in a query, a `#` part, two segments or part of one, beside a dot segment in the base or
    identify's path, under another key, beside another sign-in, with no identify request or one on `http.bases`)
    is refused before anything is read or sent, `TypeError('callback_refused: <entry id> <name>')`, and the table
    refuses it.
  - `finishConnect` takes `callback`, the redirect's query, for such an entry. The value must be there exactly once and
    not blank, and fill the base (`.` or `..` is `base_value_invalid`), before the code is exchanged, else
    `ProviderHttpError('invalid_response', null, 'missing_fields')` and nothing is sent. A caller's `values` of that
    name is ignored. Every other placeholder of that base is a plain field, which the table checks: the base is filled
    before the exchange, when no host the token answer names and no value identify reads exists yet.
  - It is proven before it is kept: identify's request is always sent, on the base it fills, with the fresh token. A
    refusal fails the connect, and the engine attempts to revoke the fresh grant, as after any failure once the code is
    exchanged. A client, a refresh and a revoke read it from the connection's `values`, as any saved value.
- **A host chosen from a field's own list.** A placeholder that is a URL's whole host (`https://{name}`) and names a
  plain field with a list of `choices` is a *chosen* host: the entry wrote every host it may take. It is no typed host:
  beside fixed OAuth 2 URLs and a fixed token request URL, and beside the other URLs the same field fills, it is no
  split (`hostSplit`). On each sign-in, at most one plain field with `choices` fills a host: two would let a live
  sign-in pair with a sandbox base, or one connection hold two regions' hosts, so two are `host_split`, on an app's own
  entry too, and the table checks it. Beside an
  `http.bases` value it splits. Composed into another host it is a typed host, still held to its choices, under the
  rule above: beside other hosts only as the first label of a name under the domain `http.host` names
  (`https://{region}.example.com`, never `https://api.{region}.example.com`), where that rule allows. Beside a host the
  token answer names it is no split: the token endpoint on the chosen host names the API host, and each is checked
  where it is used (Zoho's data centre: `tokenUrl: 'https://{accountsHost}/oauth/v2/token'`, `baseUrl:
  'https://{apiDomain}/books/v3'`, `save: { apiDomain: 'tokenAnswer.api_domain' }`). The refresh posts to the token URL
  filled from the kept choice; calls go to the kept named host. The chosen host and the named host are each held to
  their own list (the field's `choices`, `http.host`) and are not paired by data centre: a kept choice and a kept named
  host of two centres both pass, and every host either takes stays the provider's. A named host that is one of the
  field's choices is `base_host_refused`, from the token answer as from a kept value, so the access token never goes to
  a sign-in host. Intercom's OAuth 2 sign-in is the first: `authorizeUrl:
  'https://{appHost}/oauth'` beside its fixed token URL and base.
  - Its value must be exactly one of the field's choices, a string, case included, wherever it fills a host: the base,
    an OAuth 2 URL, a token request's URL. `filledBase` checks it on every send whose URL it fills (a call, identify,
    an authorize URL, an exchange, a refresh, a revoke, a token request), not only when the person connects. A value
    outside them is `base_host_refused` before a credential is read or anything is sent; one that is no host part is
    `base_value_invalid` first, unless the field pairs hosts (below). A fixed URL reads no value. As for a named host,
    the engine cannot tell which choice a connection was issued on: an app stores the choice with the connection and
    passes its kept `values` back unchanged.
  - Its `http.host` holds a domain (a name, `*.` and a domain, or a list of those), never `'*'`, and each choice matches
    it; the table checks both.
  - A chosen field may name, under `hosts`, other placeholders its choice fills: a paired host. Each is a record whose
    keys are exactly the field's `choices`, each value a host name the entry wrote (lowercase, no port, no path, a
    letter in its last label) that matches `http.host`.
  - A paired name is no field and no `save` key; it fills only a URL's whole host (`https://{name}`), never a path, a
    header, identify or a composed host. Its value is the record's entry for the field's value, read after that value
    is checked to be exactly one of the choices; a `values` key of its name is `value_undeclared`.
  - A paired host is a chosen host for the host-split rule, and its field still counts once: a connection's every host
    (authorize, token, refresh, revoke, API) comes from ONE value, so the hosts it can reach are exactly the triples the
    entry wrote, never their cross product. A named host equal to any choice or any paired value is
    `base_host_refused`.
  - A kept value is checked again on every send, at the step's top as its values are read, whether or not the send
    fills a host the field gives: one that is not exactly one of the field's choices (another region's sign-in host, a
    choice in another case, a value that is no host part) is `base_host_refused` before any secret is read or anything
    is sent, so a call to a fixed base and a token request refuse it before the token or the app's key is read, and a
    client refuses it when it is built. A kept value changed to
    another choice moves every host of the connection to that region together, never a mix, since the engine keeps no
    state and an app passes its kept `values` back unchanged: a token one region issued can then be sent to the same
    provider's declared host of another region. So every choice and every host paired with it must be the provider's
    own, which the table cannot check: it cannot tell who runs a host. Clover's three regions are the first: `apiHost`
    chooses `api.eu.clover.com`, and `hosts: { webHost: { … } }` names `www.eu.clover.com` for its authorize URL.
- **A host the token answer names.** On an OAuth 2 sign-in alone (on a key or token sign-in it is a typed host), a
  placeholder that is the base's whole host (`https://{host}/…`) and names a `save` key whose value is one
  `tokenAnswer.*` path, and no field, is a *named* host: the token endpoint that issued the grant chose it (Wrike's
  data centre: `baseUrl: 'https://{host}/api/v4'`, `save: { host: 'tokenAnswer.host' }`). At connect the engine reads
  that host from the issuer's token answer; afterwards the app gives it the connection's kept `values`, and the kept
  host is checked against the entry's declared pattern again whenever a request's destination uses it: every call on
  the base, a revoke sent as a request on the base, and a refresh whose URL names it. A refresh or revoke whose URL is
  fixed goes to its literal host and does not read it. It does not, and cannot, verify that a kept value is the
  one that connection was issued with (the library keeps no state): an app stores a connection's values with its
  tokens and passes them back unchanged. The rules:
  - it needs an `http.host` with a domain (a name, `*.` and a domain, or a list), never `*` (nor an app's `[]`, `['*']`
    or `''`), else `base_host_refused` before anything is sent (`checkHosts`), and the table refuses it;
  - its value is checked as a typed host's is (`filledBase`), and may be an https origin (Pipedrive's `api_domain`):
    `https://`, the host and at most a `/`, whose host is used; a port, a path, a query, a fragment, userinfo or
    `http:` is `base_value_invalid`;
  - it is no typed host: beside fixed or chosen OAuth 2 URLs it is no split, but a typed host beside it is `host_split`, and so is
    the placeholder composed into another host (`https://api-{host}.example.com`), which is then typed;
  - `finishConnect` reads it from the token answer and checks it before identify, whether or not identify sends a
    request, and never from the caller's `values`; a token answer without one (or with one that is no string or
    number) is `invalid_response` (`missing_fields`), and a refused one is refused as a typed host is. Either way, as
    after any failure once the code is exchanged, the engine attempts to revoke the fresh grant, unless the entry
    marks its grants `reusesGrant` (re-consent may return a live connection's grant, which only the app may revoke).
    The attempt reaches the provider only through a revoke URL on a fixed host: a revoke sent as a request on the base
    cannot reach a refused or missing host. A failed attempt goes to `onRevokeFailed`, and the original refusal is
    thrown, never the revoke's error;
  - a client, a request revoke and a refresh read it from the connection's `values`, checked before the token is read
    or the refresh token sent; none is `template_missing`. Only the refresh URL among the OAuth 2 URLs may name it, as
    its whole host, so calls and the refresh share one checked host (Wrike refreshes on its data centre); a refresh
    answer's host is not read, so an account that moves reconnects.

#### The address guard

`guardedFetch` (published from `0-integrations/client`) is a `fetch` over `node:https` that refuses
`ProviderHttpError('request_failed', null, 'address_blocked')`, never retried, for a URL that is not https, a host that
is a blocked address, and a name whose lookup answers none or any blocked address. It is the default `fetch` of
`client()`, `finishConnect`, `refreshGrant` and `revokeGrant` for an entry with `http.host: '*'`; every other entry
keeps the global one. A body of a stated `content-length` (a file's) streams as it is read and sends exactly that
many bytes, or the request fails: a surplus is never written to the kept socket, where it would be read as another
request. Such a request's 2xx is answered only after the whole body was sent and its count matched: a length that
differs fails the call even when the server accepted before the end. Any other status is answered as it arrives,
whatever became of the upload: the server refused the body (a 401 before the end, the connection then closed, is a 401,
so the token is renewed and the same bytes sent again). That needs the answer to be readable: a server that closes at
once with the body unread resets the connection, and a write that meets the reset can end the call before the answer
is read (Node's own HTTP client destroys the socket then), as a network failure. Servers close in stages instead, as
RFC 9112 §9.6 describes. An answer's body streams as it arrives. Cancelling it lets go of the exchange at once, a read
pending or not, as the platform's `fetch` does: the answer is destroyed, and so is the request while its upload is
unfinished, which closes the connection and cancels the upload's source. A body read to its end lets go the same way:
Node writes no more of an upload once a whole answer has arrived.

- The blocked ranges, in `node:net`'s `BlockList`. IPv4: `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10`, `127.0.0.0/8`,
  `169.254.0.0/16` (the cloud metadata address), `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.88.99.0/24`,
  `192.168.0.0/16`, `198.18.0.0/15`, `198.51.100.0/24`, `203.0.113.0/24`, `224.0.0.0/3`. IPv6: `::/96`,
  `64:ff9b::/96`, `64:ff9b:1::/48`, `100::/64`, `2001::/32`, `2001:db8::/32`, `2002::/16`, `fc00::/7` (holds
  `fd00:ec2::254`), `fe80::/10`, `fec0::/10`, `ff00::/8`. A string that is not an IP is blocked. `::ffff:0:0/96` is
  never listed: `BlockList` applies the IPv4 rules to IPv4-mapped addresses itself, and that rule would match every
  IPv4 address. The URL parser already reads `https://2130706433` and `https://0x7f.1` as `127.0.0.1`.
- A typed host's port is dialled as written; the lookup and every address check read the name alone, so
  `localhost:8443` is refused as `localhost` is.
- DNS rebinding is closed: the guard dials with its own lookup, which resolves every address and refuses the whole
  answer if one is blocked, so the address dialled is one it checked. The socket's remote address is checked again
  as it connects, and on a reused socket, before TLS or the request writes a byte. A blocked literal and a blocked name
  never get a TCP connection.
- It is a minimal `fetch` for what the engine sends: a `Request` or a URL with init, a body read whole, the caller's
  `signal` and the timeout's abort, a redirect answered and never followed (as `redirect: 'manual'`), and the answer's
  body streamed; a body cut short fails as fetch's does, `TypeError('terminated')`. It asks for no compression
  (`accept-encoding: identity`, replacing a caller's), and decodes none.
- It dials through its own agent, never Node's global one, which follows `HTTPS_PROXY` when `NODE_USE_ENV_PROXY=1` or
  `--use-env-proxy` is set (Node 22.21 and later) and would hand the name to the proxy unchecked. So the guard never
  sends through a proxy, whatever the environment says.
- What an app's own `fetch` throws is passed on only where the engine made it: the address guard's refusal, and the
  engine's own `invalid_response`, each known by identity, never by type or by reading the error; on a call alone (a
  revoke the entry declares as a `request` is a call), ky's own `HTTPError`, which a fetch built on ky throws for an
  error answer, is read as that answer. Anything else is
  `unavailable` with no message, name or cause, on calls and on every OAuth request alike: a fetch adapter's error can
  hold the request's headers, and an app logs its errors. A network failure is still retried as before; a caller's
  abort is still decided by the caller's signal. A `status` or `headers` getter of the answer an app's `fetch` returns
  that throws fails as that fetch would; what an app hands the engine before a request is out (its options, values,
  token function, `beforeRequest`) throws as it is.
- Outside the guard: an app's own `fetch` (a test fake, a wrapper, a proxy). The engine cannot see what it resolves, so
  only a host that is an address literal is checked. A proxy that an app's own `fetch` sends through resolves and dials
  for it, unchecked. In production pass `guardedFetch`, or no `fetch`, for an entry whose host is typed.

#### Arriving later

Some pieces of this design are not in the code until a provider or a later step needs them: placeholders in `identify`'s request path, and `Size`.

The machine catalogue lists every entry as `declared`. The provider guide shows replay evidence separately for
each sign-in, operation and scenario. Only a successful replay of a real capture counts.

**A connection** is one account: a *secret* (the secret fields, or the OAuth grant) and plain *values*
(`Readonly<Record<string, unknown>>`, JSON only): the plain fields the user entered and what `save` kept. A template
accepts only a string or a number from them.

### `auth`

```ts
type Auth =
  | { kind: 'key'; send?: Send }
  | { kind: 'oauth2'; authorizeUrl: string; tokenUrl: string; refreshUrl?: string; json?: true; pkce?: false;
      clientAuth?: 'basic' | 'basicRaw' | 'none'; scopeSeparator?: ','; authorizeParams?: Record<string, string>;
      tokenTypes?: readonly string[]; failed?: When; reusesGrant?: true; help?: string; exchangeParams?: Record<string, string>;
      send?: Exclude<Send, { query: unknown } | { sigv4: unknown }>; repeat?: readonly ('scope' | 'redirect_uri')[] }
  | { kind: 'token'; request: TokenRequest; send?: Exclude<Send, { sigv4: unknown }> };

type Send = { header: string; value?: Template } | { basic: readonly [Template, Template] }
  | { query: Record<string, Template> } | { sigv4: { accessKey: Template; region: Template; service: 's3' } };
type TokenRequest = { url: Template; body: Record<string, Template>; json?: true;
  basic?: readonly [Template, Template]; token?: Path };
```

- `send` says how the credential travels. With no `send` it is `{ header: 'authorization', value: 'Bearer {token}' }`.
  A `send` with a header and no `value` sends the bare `{token}`, so the table refuses a `value` of exactly `'{token}'`.
- `send`'s templates are filled from the plain values with a stand-in token at a connect's start and finish, before a
  token function requests a token and before a client reads its token: a value missing is `template_missing`; a header value, a value filled into it or the whole,
  the template's own text included, that the transport cannot carry (a CR, an LF, a NUL or a character past U+00FF; `é`
  is carried) `header_value_invalid`, before a secret is read, a code exchanged or a byte sent. A call's other headers
  (the entry's, the app's, the call's) are set before its token is read: one the transport refuses is `request_failed`,
  the token unread.
- `key` covers API keys, bearer tokens and basic auth: `{ basic: ['{apiId}', '{apiToken}'] }`.
- On an OAuth 2 sign-in, `send` says how the access token goes on a call and on a revoke sent as a request: a header,
  its `value` filled (Zoho's `Zoho-oauthtoken {token}`), or HTTP Basic (Checkr's token as the user, a blank password);
  never `query`, which would put the token in a URL: the types refuse it, beside a header or Basic too, and an app's
  entry built without them is `oauth_send_query: <entry id>` before the token is read. The code exchange, the refresh and an RFC 7009 revoke are OAuth
  2's own requests whatever `send` says.
- The client id is public (every authorize URL hands it to the person's browser); a header carries it to the
  provider's own origin only, with the credential. The code exchange, the refresh and an RFC 7009 revoke never carry
  the entry's `http.headers`.
- `help` on an OAuth 2 sign-in is a line a person reads before consenting: what the grant reaches beyond what the entry
  declares, or who may authorize. It is plain text, never a template, never sent; it reaches the catalogue JSON as
  declared. The developer's notes stay in the leading comment. A key or token sign-in's line is its field's `help`.
- The app's own key (`{appKey}`, under "Two small languages") is taken as `appKey` by `client`, `finishConnect`,
  `tokenSource` and `revokeGrant`, required exactly where the entry's templates name it, as `clientId` is; never read
  on an entry that names none. `startConnect` takes none: its checks fill a stand-in.
- `query` sets each parameter, filled, on the URL of every request and every redirect hop, after the caller's query, so
  it replaces a value of the same name. It adds no header, and `beforeRequest` sees the URL without it. A query send
  names at least one parameter.
- `sigv4` signs every request with AWS Signature Version 4 in the `authorization` header (`AWS4-HMAC-SHA256`), on a key
  sign-in alone: the secret field is the secret access key, `accessKey` names the plain field that holds the access key
  id, `region` is a literal or one plain field, `service` is `s3`. A signed request sends `x-amz-date` (the attempt's
  UTC time, `YYYYMMDDTHHMMSSZ`) and `x-amz-content-sha256` (the lowercase hex SHA-256 of the body bytes sent, the empty
  string's for none), and signs `host`, `content-type` when it is sent, and every `x-amz-*` header sent; nothing else
  is signed. They are set last, as the credential is: no entry, app or operation header replaces them, and an app's or
  a call's own `host` header is dropped, since `host` is signed from the URL.
  - The path and the query are sent as signed: each path segment percent-decoded and encoded again with `UriEncode`
    (every byte but `A–Z a–z 0–9 - . _ ~`, uppercase hex), the query's names and values encoded the same way and sorted
    by name, then value; a path with no segment is `/`. A path value (an operation's path parameter, a base's path
    placeholder) is one segment and holds no `/`, which would go as `%2F` where S3 reads an object key's `/` unencoded:
    `param_invalid` or `base_value_invalid` before the secret is read. An object key with `/` is a path parameter
    declared `segments`: each part is encoded as above, the `/` between them kept, as S3 signs a key, so the path sent
    is the canonical URI; an empty part, `.` or `..` is `param_invalid` before the secret is read. A path holding an
    encoded slash (`%2F`, a raw call's own), a part that does not decode, and a query parameter named `x-amz-*` in any
    case (a pre-signed URL), are `request_failed` before the secret is read; a same-origin redirect to a path holding an
    encoded slash is `redirect_refused` before it is sent, and one to any other such URL is answered as it is. The signature is computed for each attempt, after `beforeRequest` and the one
    secret read, from the call's checked copy: a retry and a same-origin redirect hop are signed again with their own
    time and URL, an operation's named base for its own host (an app's `baseUrl` never moves it); the body and every other header are the same bytes. A request is never signed for another origin: a
    download's hop away is bare, as every entry's is.
  - The access key id is 1 to 128 printable ASCII characters without a space, `,`, `/`, `;` or `=`, and the region 1 to
    64 of `a–z`, `0–9` and `-`: else `header_value_invalid` before the secret is read. On a signed entry
    (`send: { sigv4 }`), a host value that no field chooses is one DNS label of lowercase letters, digits and `-` (a
    bucket, Backblaze's typed region): a `.` would reach another host, and a capital would reach another bucket, since
    a host carries no case. Anything else is `base_value_invalid` before the secret is read; it is never lowercased. The
    access key id, each signature and a session token the app sends (`x-amz-security-token`) are never an error detail. A signed request carries no file: a raw or a multipart
    file body is `request_failed` before it is hashed and before the secret is read, and the table refuses a
    `'bytes'` parameter and `multipart` on a `sigv4` entry (a signed upload waits); a signed download is a GET whose
    payload is empty, signed for each attempt, its hop away bare.
    Temporary credentials, the query (pre-signed) form, `UNSIGNED-PAYLOAD` and other services are not declared.
- `oauth2` states only what differs: PKCE on, the client secret in the body, scopes joined by a space. An entry turns
  PKCE off (`pkce: false`) only where the provider's page states that the server refuses it (Slack's
  `pkce_not_allowed`), or where a real sign-in fails with it on (the entry's comment then says what was seen). A page
  that does not mention PKCE is no reason: an authorization server "MUST ignore unrecognized request parameters" at
  its authorization and token endpoints (RFC 6749 sections 3.1 and 3.2), so a server that does not know the PKCE
  parameters ignores them, and one that does checks the verifier against the challenge, which protects the code;
  RFC 9700 (section 2.1.1) recommends PKCE for confidential clients too. The engine reads no code and no `state` from
  the callback (only a value the entry keeps from it, `callback.<parameter>`): the app passes it the code, and checks
  `state` itself before it calls `finishConnect`. Its own binding of a code to the browser that asked for it is PKCE; on
  an entry that declares `pkce: false`, a code nobody started is exchanged unless the app's `state` check refuses it.
  `failed` marks a token answer that is an error inside a 200. `reusesGrant` means a failed identify must not revoke the grant. The
  authorize URL carries only what the entry and the call state; `authorizeParams` holds `response_type` where a
  provider is sent it today, and never replaces a parameter the engine sends (`client_id`, `scope`, `redirect_uri`,
  `state`, `code_challenge`, `code_challenge_method`), which the table also refuses there. `exchangeParams` are fixed
  values the code exchange sends beside the engine's own (form or JSON, as the exchange is sent): never a key the engine
  sends, never a template, never on the refresh or a revoke. They arrive, each, when a provider needs one: Shopify's
  `expiring: '1'`. The table refuses a key the engine sends on an exchange or a refresh (`grant_type`, `code`,
  `redirect_uri`, `code_verifier`, `client_id`, `client_secret`, `scope`, `refresh_token`) in any letter case, a key
  holding anything but letters, digits, `_`, `.` and `-`, and a value holding `{`; an app's own entry with such a key,
  a value that is not a string, or `exchangeParams` that are no plain object (an array, a string, a `Map`), is
  `TypeError('exchange_param_refused: <entry id>')` before the code, the verifier, the app's own key or the client
  secret is read and before anything is sent. A finish checks them before it reads any credential and the exchange
  checks them again before it sends: each read of the declaration is validated before it is used.
- `oauth2.clientAuth` says how the client authenticates on every request: its id and secret in the body by default,
  or by HTTP Basic with `'basic'`. No error detail echoes the secret or its Basic value, whichever the request sends.
  `'basicRaw'` is HTTP Basic of the client id and secret as given, not form-encoded first: declared where the
  provider's page says the header takes the raw value (Remote's "use the raw unencoded value"), or writes the header as
  `base64(client_id:client_secret)` with no encoding step; a sample's command alone states nothing. A client id holding
  `:` is refused under it (`client_id_invalid: <entry id>`) before the client secret is read: Basic splits the user
  from the password at the first colon; the secret may hold one. The pair is sent as UTF-8, which has no bytes for a
  lone surrogate: an id holding one is `header_value_invalid: <entry id> {clientId}`, also before the secret is read,
  and a secret holding one `header_value_invalid: <entry id> {clientSecret}`, an empty secret
  `template_missing: <entry id> {clientSecret}`, once it is read and before anything is sent, where `'basic'` refuses
  the same inputs. No error detail holds the pair sent.
  `'none'` is a public client (Dynamic Client Registration, a client ID metadata document, or an app registered with
  the provider): every request sends `client_id` in the body and no secret, whatever the app passes; it needs PKCE
  (the table refuses it beside `pkce: false`, and the engine refuses such an entry before anything is sent, a revoke
  by request included, `pkce_required: <entry id>`). How the app obtains its `client_id` is the app's (the engine registers no client), and
  `OAuthClient<typeof entry>` has no `clientSecret` (Firecrawl, Brevo).
- `oauth2.refreshUrl` is where a refresh posts (Figma's `/v1/oauth/refresh`); the code exchange still posts to
  `tokenUrl`. A refresh answer without a `refresh_token` keeps the one sent. A refresh and an RFC 7009 revoke answered
  429 are `rate_limited`, carrying the answer's wait as a call's 429 with no body reads it (its `Retry-After`, the
  header the entry's `retry.wait` names, a `rateLimit.when` rule that holds on the headers and its own wait), and a
  5xx `unavailable`, whatever rate limit rule its headers match, with the wait a call's 5xx no rule matches carries
  (its `Retry-After`), whatever the body says, which is never read: never `GrantRevoked`. Neither is retried.
- `oauth2.repeat` names authorize parameters the provider's token requests require again. `'scope'`: the code exchange
  and the refresh send `scope`, the scopes the authorize request asked (`scopes.default`, joined by `scopeSeparator`),
  which needs `scopes.requireGranted`, so a connection exists only where the grant holds every scope a refresh then
  names (RFC 6749 §6: a refresh's scope never exceeds the grant); `authorizeUrl` asked for other scopes is
  `TypeError('scopes_fixed: <entry id>')` before the URL is built. `'redirect_uri'`: the refresh sends `redirect_uri`,
  as the code exchange always does. The engine's own parameters (`grant_type`, `refresh_token`, `code`,
  `code_verifier`, the client's) are never replaced. An entry repeats a parameter where its page says the request
  includes it (Zendesk's "You must specify a scope"), not for a sample alone. `refreshGrant` then takes `redirectUri`:
  the app's own configuration, the very URI its authorize request and code exchange sent, passed by the app, never
  read from `values` (it is no value of the connection); one left out or blank is
  `TypeError('redirect_uri_required: <entry id>')` before the refresh token is read. A wrong redirect URI on a refresh
  is answered `invalid_grant` (RFC 6749 §5.2), which the engine reads as a revoked grant (`GrantRevoked` from
  `refreshGrant`, and from `accessToken` when no newer grant was saved in its 5-second re-read): an app that changes
  its redirect URI must keep sending the one each connection was made with.
- A code exchange's answer is read and classified as a `token` sign-in's token answer is (below), by the same
  function, since no grant existed; a 200 the entry's `failed` marks is `rejected` too.
  `GrantRevoked` means a grant that existed (a refresh, a call). A refusal of the exchange, a refresh or a revoke is
  read from its body even beside a `WWW-Authenticate` challenge (Doorkeeper sends one on every error; RFC 6749 §5.2
  asks for one beside a 401 `invalid_client`).
- `oauth2.json`: the code exchange, the refresh and an RFC 7009 revoke send the same parameters as one JSON object
  (Atlassian) with `content-type: application/json`, the client's parameters in it as `clientAuth` says (Basic stays a
  header). The answer is read as a form-bodied one is.
- A `client` revoke is one request the app's OAuth client signs, sent as a form, or as JSON with `json`, by POST or
  `method: 'DELETE'`. Its templates name `{token}` (the grant's access or refresh token, as `token` says: one kind, or
  a list read as an RFC 7009 revoke's is, the first kind the grant holds), `{clientId}`, `{clientSecret}` and the plain
  fields. Its `basic` sends two templates by HTTP Basic as given; `clientAuth: 'basic'` sends the client's id and
  secret by HTTP Basic, each form-encoded first, as the token requests' `clientAuth: 'basic'` does (never beside
  `basic`). Its URL is filled by the OAuth 2 URL rule (plain values; `{clientId}` one
  encoded path segment), checked with the other OAuth 2 URLs as a connect starts and before its finish reads the code,
  and keeps the token URL's host rule; `{clientSecret}` and `{token}` are never in it. A grant
  without that token is done with nothing sent. It is sent once, never retried and never redirected, with the entry's
  `http.headers`, which the code exchange, a refresh and an RFC 7009 revoke never carry. A 3xx, a 429 and a 5xx are
  read by their status and headers alone, before the body is read, as an RFC 7009 revoke's are (`request_failed`,
  `rate_limited` and `unavailable` with the wait the headers state, a 5xx never a rate limit), whatever code the body
  names and however it breaks. A 2xx the entry's `errors.failed` does not mark, `invalid_grant` on a 400 or a 401 (RFC 6749 §5.2), a revoked
  code and a `goneErrors` code are done; `invalid_grant` (in the OAuth `error` or the entry's own code) on any other
  status never is, and a 2xx naming one of RFC 6749's error codes there is a refusal, not done: `request_failed`, its
  detail that code, before the entry's `errors` rules read it; any other answer is classified as a call's is.
  No error detail holds the secret, the token or the client's Basic value, raw or form-encoded, whether it is sent
  or not. `{ url, token }` stays RFC 7009's default; `client` is for a page that differs from it (GitHub's DELETE of the
  one token, by Basic, the token in a JSON body).
- `token` turns what the person entered into a short-lived token with one request: client credentials (Zoom, PayPal) or
  a session sign-in (Metabase). It has no refresh: a new request is the refresh.
  - The request's URL is filled by the base rule from the plain values alone (a host placeholder's result must match
    `http.host`; a fixed URL is used as written, after the same check). Before its secret is read, every URL the entry
    declares is filled and checked from the plain values, its base included, as `finishConnect` checks it: a value
    that would be refused on the first call costs no token request. Its body's templates and `basic` are filled
    from the plain values and the secret fields by name (first with a stand-in for each secret, so a plain value
    missing is refused before one is read; a `client` revoke's body likewise, before the token or the client is read), and it is posted as a form, or as one JSON object with
    `json: true`, with the entry's `http.headers`, redirects not followed, through the entry's default `fetch`
    (`guardedFetch` for `http.host: '*'`) unless the app passes one.
  - Its answer: a 2xx whose `token` path (`access_token` by default) holds a non-empty string is the token, and a root
    `expires_in` that is a positive finite number of seconds is its life (none: kept until refused); the caller that
    requested a token gets it, however short its life. A 2xx without a token is `invalid_response` (`missing_fields`);
    400, 401 and 403 are `rejected` (RFC 6749 §5.2), their detail the answer's `error` when it is one of the RFC's
    codes (`invalid_grant`, `invalid_client`, …), else none; any other answer is classified as a call's is (a 404
    `not_found`, a 429 `rate_limited` with its wait, a 408 or 5xx `unavailable`, the rest `request_failed`), no code
    reading as a revoked grant: the entry's `errors.revoked` list is not read, since no grant existed. An answer whose
    body breaks while it is read, refused or not, is `unavailable`. A refused answer is read up to 10 MiB, the bound
    a call's error body is read to; a larger one is classified from its status and headers alone, with
    no detail. A 2xx is read whole. No detail holds a secret field, a body value filled from one, or the
    Basic value sent.
    The request is sent once, never retried: it is no read of the provider's API.
  - A `token` sign-in's `basic` and a `client` revoke's `basic` are always sent raw; on OAuth 2, `'basic'` (a sign-in's
    `clientAuth`, or a `client` revoke's) form-encodes the pair first, as RFC 6749 section 2.3.1 says.
  - `tokenSource(entry, { secret, values, fetch? })` (from `./oauth`) is the token function `client()` takes.
    A call requests a new token after a refusal or within the last 10% of the token lifetime, capped at 60 seconds.
    Concurrent calls share one request. A failed request can be retried. It applies no field's `default`, so an app passes it, and `client`, the
    connection's `values` as `finishConnect` returned them: required for an entry with a plain field that is not
    optional, optional with only optional fields or saved keys, empty with neither. It reads only the declared plain
    and saved values, each once, when it is built (a value it does not declare refused then, as `client()` refuses it),
    and each token request checks every URL of the entry, its headers and its credential template with them before a
    secret is read (a
    kept segment `..`, or a kept value of another type, is refused there, the token never requested: a stand-in takes
    the place only of a saved value not given); a secret field's name in `values` is never read.
  - `startConnect` returns the form. `finishConnect(entry, { secret, values?, fetch? })` reads the fields as a key
    entry does (defaults, choices), requests a token (the credential check), identifies with it, with the token
    answer's keys the entry names as `tokenAnswer.*`, and returns the secret fields as `secret`; the token is not
    returned.
  - Its `send` may name `{token}` (the token obtained) and plain fields, never a secret field: a call never sends one,
    whatever `values` holds.
- A sign-in the provider hosts on its own page is not a kind: the entry is a `key` entry for the app's own key, and the
  provider's module offers the hosted link and the account lookup as calls.
- A grant's 2xx answer (an exchange, a refresh) is read as RFC 6749 §5.1 reads it, before the OAuth library sees it: a
  missing `token_type` is Bearer; an `id_token` is ignored, since the engine is an OAuth 2 client and never an OpenID
  Connect relying party (it asks no `openid`, sends no `nonce`, reads no claim); a `scope` of `null` is absent, so it
  granted what was requested; a `scope` that is a list of strings is those scopes, joined by the entry's separator.
  Any other `scope` that is not a string is `invalid_response`. Every other key, the status and the headers but
  `content-length` are kept. A token type other than Bearer is refused unless the entry lists it in `tokenTypes`
  (ClickUp's answer states none).

#### Revoke: one standard

Every OAuth 2 entry follows OAuth 2.0 Token Revocation, [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009), read with
RFC 6749:

1. An entry declares `revoke` wherever the provider documents a way for an app to end the grant or a token: an RFC 7009
   endpoint (on a page, or as `revocation_endpoint` in its authorization server's metadata), or another documented call
   the entry can say. A page that does not say whether revoking the refresh token ends the access tokens is no reason to
   leave it out: RFC 7009 §2.1 answers it. Where the endpoint takes the access token alone, §2.1 says only that the
   server "MAY" revoke the refresh token as well: the entry still declares the revoke, and the waiting list records the
   refresh token it may leave live.
2. The refresh token goes first, then the access token (`token: ['refresh', 'access']`). RFC 7009 §2.1: revoking a
   refresh token "SHOULD also invalidate all access tokens based on the same authorization grant"; revoking an access
   token only "MAY" revoke the refresh token. An entry sends another token, or one kind alone, only where the
   provider's page says which token to send or that its endpoint takes one kind, and its comment quotes that sentence.
   A `client` revoke's `token` reads the same way: a list where the endpoint takes either kind.
3. An entry declares no revoke only when the provider documents no way an app can call, or the only way needs what the
   entry cannot hold or should not (an admin role, a scope the grant does not need, a secret in a URL, a host only the
   app's registration knows), or ends more than this connection (every grant the person gave the app's project, an
   uninstall for a whole workspace, an account-level grant that reaches other sites). Its comment says which, quoting
   the provider.

An RFC 7009 revoke sends the client authentication and the encoding of the entry's token requests. Where the endpoint
takes another, the entry declares a `client` revoke that sends what the page or RFC 7009 states: a form beside JSON
token requests, and the client authentication the endpoint takes. That is the method the provider's page names, else
one its authorization server's metadata lists in `revocation_endpoint_auth_methods_supported`; where the metadata lists
none, HTTP Basic, as RFC 8414 §2 says ("If omitted, the default is "client_secret_basic""). That Basic is RFC 6749
§2.3.1's, the id and the secret each form-encoded first (`clientAuth: 'basic'`); the raw pair (`basic`) only where the
provider's page asks for it. A public client has no secret, and sends its `client_id` alone.

#### Sign-in alternatives

`auth` is a list of sign-in alternatives, the first the default. Linear's is OAuth 2, whose token goes as Bearer, then
its personal key, sent bare in `authorization`, to the same GraphQL endpoint and the same `viewer` query. Two sign-ins
are one account reached two ways: a credential that acts as another user (a person's token beside an app's bot token)
is not a second sign-in.

1. `signInWith(entry, kind)` (from `0-integrations/catalogue`) returns a new entry whose `auth` is the one sign-in of
   that `kind`, else throws `TypeError('sign_in_unknown: <entry id> <kind>')`. Nothing else in the engine changes: every
   engine function keeps reading `entry.auth[0]`, so a narrowed entry is a one-sign-in entry.
2. An alternative is chosen by its `kind`. An entry holds at most one sign-in of each kind.
3. An entry used whole is its first sign-in. Library entries list OAuth 2 first, then the key or token: the library is
   for apps that connect other people's accounts, which is what providers ask OAuth 2 for (ClickUp: "OAuth 2.0:
   Required for building apps for other users"). The key is `signInWith(entry, 'key')`. The rule constrains only an
   entry with two sign-ins.
4. A sign-in after the first may declare its own part, `fields`, `http: { baseUrl, host? }`, `identify` and `save`,
   and `signInWith` puts it in place of the entry's: its `fields` and `identify` for the entry's, its `baseUrl` and
   `host` in the entry's `http` (headers, bases, retry and timeouts stay shared), its `save` for the entry's (`save:
   {}` keeps nothing: Pipedrive's API token keeps no `apiDomain`), and `auth` the sign-in without it. Outline's
   OAuth 2 is on its cloud host, and its key, second, has its own `host` field and base `https://{host}/api`. The first
   sign-in has none: its part is the entry's top level, so the entry used whole and its first narrowing are one.
   `checkHosts`, which every send and `startConnect` run first, refuses a first sign-in that declares one (an app's
   entry built without the types) with `TypeError('sign_in_own_first: <entry id>')`. Every rule then runs on each
   narrowed entry: a later token sign-in with its own typed base beside a fixed token URL is `host_split`. An OAuth 2
   sign-in reads its plain fields: `startConnect` asks for them and returns them; the app keeps them with `state`;
   every later call takes them (`finishConnect`, `refreshGrant`, `revokeGrant`, `client`). It reads every one (in its
   URLs, the base, or `connection.*`), so a plain field only the key reads (a Basic email beside OAuth 2) is the key's
   own. A value two sign-ins of one entry declare under one name is the same value on either: Harvest's `accountId`, a
   field on its personal access token and a value its OAuth 2 keeps, names the same account on the same host, so each
   narrowing takes the one the other kept.
5. `scopes` and `revoke` belong to the OAuth 2 sign-in: narrowed to `key`, the entry drops them. `errors`, `paging`,
   `webhook` and `operations` are shared by every sign-in, and `save`, `identify`, `fields` and the base and host of
   `http` too, except what a later sign-in declares for itself; `send` is per sign-in already.
6. The table test runs the schema once, and every rule and the derived fake's sign-in (a good key and a bad one) once
   per sign-in: an entry with several on `signInWith(entry, kind)`, each test named with its kind, and an entry with
   one as it is. The replay runs on the recorded sign-in only (rule 9).
7. The schema takes `auth` of one or more sign-ins with unique kinds, OAuth 2 first when there is one and a token
   after a key, and an own part (`fields`, `http` of only `baseUrl` and `host`, `identify`, `save`) only on a later key
   or token sign-in.
8. `catalogue.json` holds the entry as declared, every sign-in in its order; the providers page's Sign-in column lists
   their kinds in that order.
9. The recorder uses the entry's key or token sign-in when available, otherwise a supplied OAuth access token.
   The guide identifies the credential used, the operation, the scenario, the date and the source. A supplied
   access token demonstrates only calls made with it. An OAuth exchange needs its own evidence.
10. An app keeps the kind it chose with the connection (the secret's shape already differs: a grant, or the key's
    fields; the handler keeps it on the connection) and narrows again for every later `client`, `refreshGrant` or
    `revokeGrant`. The engine cannot see a connection used with another narrowing (a token is a string): Outline's OAuth 2 access token used with its key's
    narrowing would go to the host the values name. Each narrowing sends only to its own base.

### `identify` and `save`

```ts
type Identify = { request?: Call; id?: Value; name?: Value; lowercase?: true;
  rejectWhen?: readonly (Omit<When, 'detail'> & { detail?: string })[] };
type Call = { method?: Method; path?: Template; query?: Record<string, string>; graphql?: string; base?: string;
  json?: true };
type Value = Path | readonly Path[] | Template;
```

`id`, `name` and `save` read from one lookup: the answer's own keys at the root, `tokenAnswer.*` (the token answer,
seen only inside the engine, never the token's own key: `access_token` and `refresh_token`, or a `token` entry's
`token` path, read as missing), `connection.*` (the plain values) and `callback.*` (a value the OAuth 2 callback
carried, [a base filled from a value](#a-base-filled-from-a-value)). `save` keeps only a string, a number or a
boolean: an object or a list, which may hold a second credential (`tokenAnswer.authed_user`), is not kept. An id must
be a string or a number and a name a string, so neither can carry one either. A string with braces is a template over
the same lookup, where `{id}` is the id already found: `'Portal {id}'`.

- The request is sent only when a value needs the answer, or at once when there is no `id` and no `name` (a
  credential check), or when `save` keeps a callback value (its proof). Slack's identity is all `tokenAnswer.*`, so it
  sends none. HubSpot's `id: ['tokenAnswer.hub_id', 'portalId']` sends one only when the token answer has no `hub_id`.
- Microsoft's account is the immutable Graph id, named by its address: `id: 'id'`, `name: ['mail',
  'userPrincipalName']`, `lowercase: true`. The rule that a mailbox has an address belongs to the mailbox reader, which
  needs one.
- "Present" means not null or undefined. An id must then be a non-empty string or a positive integer, else the answer
  is `invalid_response` with detail `missing_fields`. A blank name falls back to the id.
- `lowercase` lowercases and trims the id and the name when they are strings.
- `rejectWhen` names answers that mean a bad credential despite their status. The error is `rejected`. A rule's
  `detail` is the detail reported, so a `rejectWhen` condition cannot test the provider's code.
- A request's `base` names a key of `http.bases`: identify's request and a request revoke are sent to that base, and
  the credential stays on its origin. An unknown name is `TypeError('base_unknown: <name>')`, and a base with a
  placeholder (never filled) `TypeError('base_templated: <name>')`, before anything is sent.
  Jira's identify goes to `api.atlassian.com` while its own base still waits for the `cloudId` it saves: a call on a
  second base never fills the entry's own. A request revoke on a second base needs no `values`; one on a templated
  own base needs the connection's `values`, which `revokeGrant` takes; without them it fails closed (`template_missing`)
  with nothing sent. Its answer is read as a call's, but a 3xx it does not follow, a 429 and a 5xx by their status
  alone, before the body, as a `client` revoke's are: never done, whatever code the body names.
- Identify's request and a request revoke on a path with a `method` other than GET may take `json`: it is sent `{}`.
  The table test refuses one on a GET or a GraphQL call. Only operations are checked at run time (`json_unplaced`): on
  an app's own entry, `json` on a GET identify or revoke fails before anything is sent (fetch takes no body on a GET),
  and on a GraphQL call it is not read.
- With no `id`, identify is only a credential check. There is no separate `verify`: none of the 17 providers needs
  the two apart.
- Only the paths an entry names leave the token answer. Nothing else of it is returned or stored.

### `http.retry`, `http.rateLimit` and `errors`

```ts
type WaitUnit = 's' | 'ms' | 'epochSeconds' | 'epochMs' | 'iso8601';
type Wait = { header: string | readonly string[]; unit: WaitUnit | 'httpDate' } | { path: Path; unit: WaitUnit };
type Retry = { limit?: number; maxWaitMs?: number; defaultWaitMs?: number; onlyStated?: true; wait?: Wait;
  unless?: readonly When[] };
type RateLimit = { when: readonly (When & { wait?: Wait })[]; defaultWaitMs?: number };
type Errors = { detail?: Path | readonly Path[]; allow?: readonly string[]; failed?: When;
  revoked?: readonly string[];
  rules?: readonly { when: When; code: ProviderErrorCode; detail?: string }[] };
```

An error answer is one outside 2xx, or a 2xx that `errors.failed` marks (`{ ok: false }`, GraphQL `errors`). It is
classified in this order, and the first step that decides wins:

1. `errors.revoked`: the provider's code is on the list, so the grant is gone (`GrantRevoked`).
2. `errors.rules`, in the order written. A rule with no `detail` keeps the provider's code. The error carries only
   the stated wait (below): never a rate limit's.
3. `http.rateLimit.when`: a rate limit without a 429 (a 403 with `x-ratelimit-remaining: 0`), or a 429 a rule names.
   The wait reported is the answer's wait (below), else `rateLimit.defaultWaitMs`.
4. The status mapping of today. A failed 2xx is `request_failed`.

So a failed 2xx can be a revoked grant, match a rule or be a rate limit before it falls to `request_failed`.

- `errors.detail` is where the provider's own error code sits. A code counts only when it is a non-empty string or a
  non-negative safe integer, read as its decimal digits (`2001` is `'2001'`, which `allow`, `revoked`, `rules`,
  `failed` and `goneErrors` compare); anything else (an empty string, a fraction, a negative, a boolean) is skipped
  and the next path read. A path that holds the HTTP status as a number (Google's `error.code`) is not a code path:
  leave it out, or it reads as the code and hides a later path. A `/` in a code becomes `.`, and it must then pass the
  library's strict pattern, so no provider text or secret reaches an error. `allow` keeps only the listed codes. It
  checks the first code found, so a refused one hides a later path.
- Only a call marked idempotent is retried: a GET unless the caller says `idempotent: false`, or any call the caller
  marks `idempotent: true` (an operation of `kind: 'read'`, an operation's DELETE declaring `notFound: 'null'`, whose
  retry after a first try that landed answers the 404 it reads as done), never with a caller's `signal`. It is
  retried after a 429, an answer step 3 decides (Google's 403 `rateLimitExceeded`, Notion's 529), a 408, 500, 502, 503
  or 504, or a network failure (the connection could not be made, or was dropped before an answer), up to `retry.limit`
  retries of any of these together. Such a rate limit is retried as a 429 is; to test a rule, the body is read only when
  a rule's `status` is the answer's (or it names none, or `error`), within `timeoutMs`. An answer whose body does not
  arrive in that time is not retried, and is classified by its status and headers (a 429 is `rate_limited`, carrying
  its `Retry-After`). The limit counts per request sent: a redirect hop and the resend after a 401 each get their own.
- A **wait** (`Wait`) is read from a header, or several (the longest of those present counts), holding a positive
  decimal number, or from a body path holding a number from 0. `s` and `ms` are durations; `epochSeconds` and `epochMs`
  instants, whose wait is the instant minus now, at least 0. An `iso8601` wait is the header's or the path's string read
  as an instant: `YYYY-MM-DDTHH:MM:SS`, an optional fraction, then `Z` or an offset `±HH:MM` or `±HHMM` (hours 00 to 23,
  minutes 00 to 59; Teamleader's `2021-06-15T10:51:23.035+0100`), a fraction rounded up to a whole millisecond, by its
  own pattern, never `Date.parse`'s wider grammar; a time the calendar lacks (30 February) is none. Anything else states
  no wait. One reader serves the retry and the error.
- `unit: 'httpDate'` reads an HTTP-date (RFC 9110: IMF-fixdate or either obsolete form, its weekday checked) as an
  instant, as `Retry-After` is read: the wait is until that instant, none if it is past. It stands on a header wait only
  (the types and the table refuse it on a body path): GoCardless's `ratelimit-reset`.
- An answer's **stated wait** is a positive `Retry-After`, else `retry.wait`: a wait declared as a header counts only on
  a 429 (or an answer step 3 decides), since a reset header rides on every answer; one declared as a body path counts on
  any answer that holds it, for the retry on every retried status. A declared wait that is not positive (an instant
  already past, a body `0`) states no wait, as a past `Retry-After` date does. **The answer's wait**, which the retry
  and the error both read, is the later of its stated wait and the matching rate-limit rule's own `wait`, when the rule
  has one: a page that gives two times not to retry before (GitHub's `retry-after` and its reset while
  `x-ratelimit-remaining` is 0) is never answered before the later, on a 403 or a 429. A retry never comes before the
  answer's wait (rounded up to a whole millisecond): an answer whose wait is longer than `maxWaitMs` is not retried,
  whatever its status, and its error carries that wait. An error carries the answer's wait, else a `Retry-After` of 0
  when nothing else is stated. With `retry.onlyStated`, an answer that states no wait is not retried either (a rule's
  own wait alone states none: Jira's 429 with only its reset is reported, carrying it), and neither is a network failure
  (Jira: "Only retry if the API is idempotent and the response includes a Retry-After header"); so `onlyStated` and
  `defaultWaitMs` do not go together, and the table refuses the pair.
- Otherwise a 429 (or an answer step 3 decides) waits its wait, else `retry.defaultWaitMs` raised to the rule's own
  `wait` when that is later, with no jitter. The others wait a positive `Retry-After`; without one, the n-th retry (n
  from 0) waits a full-jitter backoff: a random share of `min(maxWaitMs, 1000 × 2^n)` milliseconds, so at most 1, 2, 4
  seconds and so on. No wait is longer than `maxWaitMs`. The backoff never starts from `defaultWaitMs`, which entries
  set for a rate limit (a minute for Firecrawl).
- Never retried: a call not marked idempotent, a timeout (the caller has already waited the whole `timeoutMs`; a
  retry would only multiply it), a 501, any other 4xx, a 2xx that `errors.failed` marks, the guard's `address_blocked`,
  the OAuth token endpoint, a `token` entry's request and an RFC 7009 revoke. The last answer is classified as any
  other; a timeout, and a network failure after the last retry, are `unavailable`.
- `retry.unless` lists answers that are never retried, whatever their status: an answer one of its conditions holds for
  is classified at once, as the last answer is. A body path or a `detail` in a condition has the body read for the
  statuses the condition names (any, without one), within `timeoutMs`, as a rate-limit rule's does; a body that does not
  arrive in that time is not retried either. A 401 one names is not sent again with a renewed token either: the renewal
  is never asked for.
- A page that says which answers must not be retried (Stripe's `Stripe-Should-Retry: false`, Notion's
  `public_api_request_blocked`), or whose limit cannot have reset before a retry (HubSpot's and MeetGeek's daily
  limits), declares them in `retry.unless`. No wait is invented: the error carries the wait the answer states.
- With no `http.retry` there is no retry. `retry: {}` means one retry, waits capped at 60 seconds and a default wait of
  1 second; the table refuses a `defaultWaitMs` above `maxWaitMs`. A `limit` of 0 means no retry; an error still carries
  the wait the provider names.
- The error taxonomy does not change.

### `paging`

```ts
type Continuation = { more?: Path; requireMore?: never } | { more: Path; requireMore: true };
type Paging =
  | ({ kind: 'cursor'; next: Path; send: Where; size?: Size } & Continuation)
  | { kind: 'offset'; send: Where; list?: Path; more?: Path; first?: 0 | 1; total?: { pages: Path } | { entries: Path } }
  | { kind: 'page'; send: Where; list?: Path; more?: Path; zeroBased?: true; first?: 1 /* never both */; size?: Size;
      total?: { pages: Path } | { entries: Path } }
  | ({ kind: 'last'; next: Path; send: Where; list?: Path } & Continuation)
  | { kind: 'linkHeader'; pathPrefix?: string; size?: Size; linkCursor?: true }
  | { kind: 'nextUrl'; next: Path; more?: Path; pathPrefix?: string; linkCursor?: true };
type Where = { query: string } | { body: Path } | { variables: string };
type Size = { send: Where; value?: number };
```

The engine owns the stop rules. The walk supplies the value at `send`. For `cursor` and `last`, `Continuation`
allows an optional `more` path. Adding `requireMore: true` requires that path to hold a boolean, including on an
empty page. A missing or malformed flag fails with `invalid_response` (`missing_fields`) before the writer runs.

- `cursor`: with `more`, stop when it is falsy; a truthy `more` with a blank cursor is `invalid_response`
  (`cursor_missing`). Without `more`, a blank cursor stops. A repeated cursor is `invalid_response`. A next value
  that is an object, a list or `true` is `invalid_response`, the page holding it refused whole (its records are not
  yielded). Absent, `null`, `''`, `false`, `0`, a negative or fractional number, or a number past the safe integers
  ends the walk, since a provider may mark its end with any of them. A string, or a positive safe integer, is the next
  value, sent as its text (a number as its digits) in the query and in a JSON body alike (Vercel's `pagination.next`).
  With `more`, the order stays: a falsy `more` ends the walk first; a truthy one with no next value is `cursor_missing`.
- `page`: sends nothing on the first request, then 2, 3 and so on (with `zeroBased`, 1, 2 and so on), in `send`'s
  place; a page number in the body is a number. With `first: 1`, the first request sends 1, then 2, 3, in `send`'s
  place, for a provider whose list is unpaged without it. It stops on a falsy `more` when one is declared, and on a page
  whose `list` (the answer itself when `list` is absent) is empty. A `list` that is missing or not a list is
  `invalid_response` (`missing_fields`): a malformed answer never reads as an empty list. A page whose list
  serialises to the same JSON text as the page before's or the walk's first page's is `invalid_response`
  (`page_repeated`) and is not yielded: a provider that ignores the page number, or answers its first page again past
  the end, would otherwise never end. An answer whose list has a different JSON text is not caught: another earlier
  page, a changed value, or keys written in another order that changes the text. Records are expected to differ
  between pages (they carry ids), so two such pages that are truly identical end the walk the same way. An operation
  on a `page` shape names the shape's `list` as its `records` (both absent for a list at the answer's top level), so
  the walk and the records read one list. `size` arrives later.
  With `total`, a `page` walk also stops after the page at which the pages it read (`{ pages }`), or the entries it
  read, a skipped record included (`{ entries }`), reach the number at that path in that page's answer. The number is
  read from each answer, never carried from an earlier one. It counts what the walk read, never the page number it
  sent, so `zeroBased` changes nothing. A `total` that is missing, or not a non-negative safe integer, is
  `invalid_response` (`missing_fields`): a malformed answer never reads as an end. An empty list ends the walk only
  once the count is reached; before, it is `invalid_response` (`missing_fields`). So a total larger than what the pages
  hold fails at an empty page (`missing_fields`), at a list with the page before's or the first page's JSON text
  (`page_repeated`), or on the provider's own error; any other earlier page answered again counts toward the total,
  and a falsy `more` ends the walk where it stands. Declare `total` where a page past the last answers the last page
  again, or where no page states what it answers; cite the field's meaning. Pages counted from 1 are cited as for any
  `page` shape.
  With `total`, a list that is missing or `null` counts as empty: on the page that reaches the count it ends the walk
  (under `{ pages }` that page counts itself, so a provider may report one page for no results and leave its list out),
  and on a page before the count it is `invalid_response` (`missing_fields`). Without `total`, a missing list is
  malformed. A list of another type (a string, an object) is malformed either way. Declare it for a records list the
  page marks optional or nullable, beside a count the page states.
- `offset`: the `page` kind's walk and stop rules, run by the same loader, with another next value. `total` belongs to
  `offset` as to `page`, with the same rules. The next value: nothing on the first
  request, then the offset sent (0 when nothing was sent) plus the number of entries in the page's `list`, a record the
  parser skips included, in `send`'s place (a string in the query, a number in the body). The count is one rule for
  every provider and needs no page size, and no answer can move the walk backwards: an offset the answer names
  (`next_offset`, `pagination.offset + limit`) is spelt differently by each provider and is never read. A typed
  operation cannot set the offset itself (`param_paged`); a raw `paginate` whose own query or body sets it sends that
  first, then counts from 0. With `first`, the first request sends it, then the value sent plus the entries in the
  page's list: 0, then 0 + n (Postmark), or 1, then 1 + n, an index counted from 1 (RocketReach). A short page does not
  end the walk (the walker does not know the page size); the empty page after it does. The offset grows on every page,
  so a provider that ignores it is `page_repeated`. An operation on an `offset` shape names the shape's `list` as its
  `records`. Declare it only for an offset that counts the records skipped from 0, cited (an example of `0`, or a
  starting record position); one counted from 1 declares `first: 1`.
- `first` on a `page` or `offset` shape: declare it only where the page requires a first value or answers differently
  without one, or, on `offset`, where the index counts from 1 (`first: 1`), cited. Without it, nothing is sent first, as
  before; no other entry's requests change. A raw `paginate` sends the walk's `first` over a caller's own value of that
  name, as every later page already does. `first` and `zeroBased` are never together, and `first`, `zeroBased` and
  `total` stand only on the kinds the type lists them on: the types refuse any other, and the walk and the derived fake
  read one that a wide or cast entry carries as the key left out (with `zeroBased`, `first` is that key).
- A `page` or `offset` list whose page states where its numbering starts may be paged although no page says what a
  request past the end answers: the stop rules above end it.
- `last`: the `page` kind's walk and stop rules, run by the same loader, with another next value: the value at `next`
  inside the last element of `list` (the answer itself when `list` is absent), sent in `send`'s place (Render's
  `cursor`, a sibling of each resource). The first request sends nothing; an empty list ends the walk. With `more`, a
  falsy `more` ends it and a truthy `more` with a blank value is `invalid_response` (`cursor_missing`); without `more`,
  a blank value ends it. The value follows the cursor's rule, and one that comes back is `cursor_repeated`, through the
  one `paginate` guard. The last element is read from the answer itself, so a record the parser skips still gives the
  value. An operation on a `last` shape names the shape's `list` as its `records`.
- On a `cursor`, `nextUrl` or `linkHeader` walk, a `records` list whose last key the `result` declares `key?` reads
  missing or null as a page with no records; the next value alone ends the walk. On `page` and `offset`, where an empty
  list ends a walk, a `key?` records list still needs `total`, and `last`, which has none, refuses it (the table test
  refuses one, and `client()` refuses an app's own on `last` with `records_unpaged: <id>`). A required records key that
  is missing, or a records value that is no list, is `invalid_response`; a missing optional parent of the records key
  (`thread?`) still is.
- A `body` place is a path. The walk writes its value at that path, copying each object along it and creating the
  ones missing, so the caller's arguments are never changed. An operation is also `param_paged` when a body parameter is named the path's first segment and its
  object type declares the rest (with or without `?`), or its type is not an object: the walk would overwrite it. The
  table refuses an empty segment and a segment `__proto__`, `constructor` or `prototype`.
- A `variables` place writes the value into the GraphQL request's `variables`, beside the caller's: a cursor as a
  string, a page number or an offset as a number, as a body place does. `cursor`, `page`, `offset` and `last` take it,
  and their stop rules do not change. A GraphQL operation pages only on a shape whose `send` is `variables`, and an
  operation with a path never pages on one, nor a GET on a `body` one: `paging_unplaced: <id>`, from `client()` and
  the table. An operation that declares a variable of the `send` name is `param_paged`, as in any other place.
- A request a `body` or `variables` place cannot be written into is `request_failed` before the first request: a form,
  a GET, a JSON body that is not an object, or a value on the body path that is not an object. A missing (or null) body,
  `variables` object or object on the path starts as `{}`.
- `linkHeader` reads each answer and its `Link` header through the same classified call as any JSON read (an error
  answer still throws), follows the link-value whose `rel`, split on spaces, holds `next`, and stops when there is none.
  `nextUrl` follows the link at `next` in the body, and stops when there is none. With `more` (`nextUrl` only), a
  falsy value at that path ends the walk whatever `next` holds, and a truthy one with no link is `invalid_response`
  (`cursor_missing`), as on `cursor`.
- `linkCursor: true` on a `linkHeader` or `nextUrl` shape states that the provider's link carries a cursor: a position in
  a stable order that stays valid while records change, never a page number or an offset. The walk reads it as any
  other link; only [`since`](#since-a-list-bounded-by-modification-time) reads the mark. Declare it only where the
  provider's own page shows it: a pagination section, an example link or a changelog entry that names the cursor the
  link holds and says the list does not page by number or offset. A guide whose links may hold page numbers or cursors,
  as the provider decides, is no such statement unless it says when each is used and the operation's requests always
  get the cursor. A shape is shared by the operations that name it: give a list whose link carries a cursor a shape of
  its own when the entry's other lists page by number. On any other kind the walk sends its own next value, and
  `client()` refuses the mark there (`link_cursor_unplaced: <name>`), as the table test does.
- One rule for a next link, from either: one that starts with a single `/` (Shortcut's search answers "the URL path
  and query string for the next page") is read on the base's origin; a full URL is read as it is. Either must then stay on the
  base's origin and under the base's path and `pathPrefix` (a whole directory counted from the base URL's path), read
  as it resolves; else it is `invalid_response` (`next_link_foreign`) before anything is sent to it. `//host/…`,
  `/\host/…`, another origin, `/../x` and a percent-encoded dot segment are refused. A link that comes back is
  `cursor_repeated`, through the one `paginate` guard.
- An operation's `noContent` ends its walk on an empty 204, on any page and on every shape (`operations`). A raw
  `paginate` never reads `noContent`: only an operation's walk does.
- `firstPage: true` on a paged operation's `query` or `body` parameter: the walk sends it on its first request only;
  every later request leaves it out and carries the walk's next value (BILL's 'do not set any `filters` and `sort`
  parameters', Anrok's 'cursor and filter cannot both be provided'). Declare it only where the page refuses the
  parameter beside the next value, or tells the caller not to send it there, and cite that sentence. Every other
  parameter is sent on every page (`limit`, `max`).
- The later request is the first request with those names taken out of its query and its JSON body's top level, never
  built again from the arguments: an `anyOf` set is checked once, on the call. A first request that is the last (a 204,
  a page with no next value) is the whole walk.
- `firstPage` stands only on a `query` or `body` parameter of an operation paged on a shape that writes its next value:
  never on an unpaged operation, in `path`, `header`, `form` or `variables`, or on a `linkHeader` or `nextUrl` walk, whose
  link carries its own query (the table test refuses one, and `client()` refuses an app's own with
  `param_first_unplaced: <id> <name>` when it is built, before the client id, the app's key and the token are
  read). A body parameter named a body cursor's first segment is `param_paged` when it is `firstPage`: dropping it
  would drop the cursor's holder.

`walk` yields whole pages. An operation's method flattens them into records. Both use `paginate`, which checks
for repeated cursors before yielding a page, including a return to the cursor used to resume. A module with its
own public cursor can read the provider's next cursor through its entry's paging shape.

A checkpoint carries the next cursor or link without a query credential. A `total` list tracks the count read.
Page-number, offset and last-record lists also remember digests of the first and most recent pages.

The call digest covers the entry ID, operation ID and declaration, paging shape, and the first request's base,
path, arguments, options and plain headers. It excludes credentials, documentation URLs and parameter descriptions.
The reader also accepts matching 0.17.0 digests, which included editorial text. A mismatch raises `from_invalid`
before the first request. Upgrade all workers together because 0.17.0 readers cannot read the new digests.

#### `since`: a list bounded by modification time

An operation may declare how its provider reads only what changed, as one line of data: `since: { param }`. With it, a
walk that reaches the end of the list can hand back a value that is not null: it starts the next pass at the first
page with `param` set to a bound taken as this pass started, so a run after the end reads only what changed since. A
list with no `since` ends with null, as before. Nothing is read from the records.

- Declare it only on a `cursor` or `last` list, one the engine pages with the provider's cursor or the last record's
  value, which it sends itself, or on a `nextUrl` or `linkHeader` list marked `linkCursor: true`. Never on a `page` or
  `offset` list, or a link list without the mark: by page number or offset, a record changed during a pass moves, and
  those behind it shift past the reader, whatever order the list is in; a provider's link may page by number
  underneath, and the engine cannot see it. This assumes the continuation (the provider's cursor, the last record's
  value, or the cursor a marked link holds) keeps a unique position while records change; where it does not, an
  incremental pass can miss a change, one more reason for the periodic full pass. A last record's value that is itself
  the modification time, or that changes when a record changes, is no such position: never declare `since` there.
  The bound also assumes the provider's `Date` header is the clock it stamps changes with.
- Declare it only where the provider's page states, in a sentence (a heading or the parameter's name alone is no
  statement), that `param` limits the list to records modified or updated after, since, or at or after a time
  (modification, not creation), and its format: an ISO 8601 UTC instant, stated or shown with a `Z`, on the
  operation's page or on the reference's own page for that type (the engine sends `2026-01-15T03:00:00Z`). The filter
  may be strictly "after": the bound is a second early (below). Never where the time comes from another system than
  the provider's own record of the change (when an event changed in an external calendar, the date a document's author
  set), where the parameter cannot be sent together with the list's paging, where another parameter decides the zone
  its dates are read in (keep that one undeclared, or leave `since` out), or where the parameter is required.
- `param` names one of the operation's own optional `string` `query` or `body` parameters, with no `enum` and no
  `firstPage` (a `body` one with no `.` in its name), so the walk can send the bound on every page and leave it out of
  a full pass. The table test refuses any other, and `client()` refuses an app's own with `since_unplaced: <id>`.
- The next pass's bound is taken from this pass's first answer. With a `Date` header, it is the earlier of that `Date`
  less the time the request took on the app's monotonic clock (the header is stamped after the provider read, so the
  difference is at or before its clock at the send) and the app's clock read just before the request, which only caps
  it; floored to the whole second and set one second earlier, so a filter that is strictly "after", or keeps times to
  the second, still returns a record changed in the second the pass started. With no `Date`, or one that is no HTTP
  date, the provider's clock is unknown: the next pass sends the bound this one sent, and a full pass is followed by
  another.
- The stored value carries `started`, the next pass's bound, on every page of a pass that has one, and `since`, the
  bound the pass sends, where it has one; a pass resumed in another process keeps both. A pass's last page gives
  `{ page: null, since, call }` with the next pass's bound, even when the pass read nothing, or null when there is
  none. The first pass (`from: null`) reads the whole list unless the caller provides a starting date. Resume a
  paused first pass with that same date. The completed checkpoint drops the manual date from its digest, so the next
  pass uses the stored bound and the other original filters. Each is an instant in the form the
  engine writes, and any other stored value is `from_invalid` before anything is sent. Neither is a secret, and the
  value still holds no credential. The call's digest is taken before the bound is set, and binds the operation's
  declaration: a value stored before a `since` was added or edited is `from_invalid`.
- The bound goes in `param`'s place on every page of the pass. On a marked link list, a `query` bound goes on the first
  page only, and each later page is the provider's link as given, as on any walk of a link list: the link must carry
  the filter for later pages to be filtered. Where the provider keeps the cursor's position with or without the
  filter, one that drops it makes those pages unfiltered, so the pass reads more, never less. A `body` bound is sent on
  every page, with the rest of the body. A resumed pass asks for its stored link as it is. An app's own value of `param` is sent on a pass with no
  stored bound, and refused (`param_invalid: <param>`) beside one.
- Records changed between the bound and the pass's start are read again: delivery is at least once. What an
  incremental pass cannot see: a change the provider records with a time before the bound (its own clocks disagreeing,
  or a back-dated write), a record that shows in the list only after a later pass's bound was taken, and a deletion. A
  full pass from `from: null`, run now and then, reads them: a full read is what lets an app notice a record is gone.

### `webhook`

```ts
type Checked = { unit?: 'epochMs' | 'iso8601'; toleranceSeconds?: number; unchecked?: never };
/** A header's HTTP-date, read as `Retry-After` is: never a body time or a piece of a list. */
type Dated = { unit: 'httpDate'; toleranceSeconds?: number; unchecked?: never };
/** Signed as received and read as epoch digits, its age never compared. */
type Unchecked = { unchecked: true; unit?: never; toleranceSeconds?: never };
/** Read from the signed body after the signature matches; never `unchecked`. */
type BodyTime = { path: Path; header?: never; part?: never } & Checked;
type Timestamp = { header: string } & (Checked | Dated) | BodyTime;
type Webhook = (
  | { kind: 'hmac'; header: string; signed?: Template; prefix?: string; encoding?: 'base64'; hash?: 'sha1';
      secret?: 'base64' | 'hex'; part?: string; between?: ',' | ' ' | ';';
      timestamp?: { header: string } & (Checked | Unchecked | Dated) | { part: string } & (Checked | Unchecked) | BodyTime }
  | { kind: 'ed25519'; header: string; signed?: Template; timestamp?: Timestamp }
  | { kind: 'publicKey'; header: string; algorithm: 'rsa-sha256' | 'rsa-sha512'; signed?: Template; timestamp?: Timestamp;
      keyId?: string }
  | { kind: 'token'; header: string }
  | { kind: 'standard' }
  | { kind: 'basic' }
) & { deliveryId?: { header: string } | { body: readonly Path[]; each?: Path | true };
  challenge?: { unsigned?: true } & ({ when: When; echo: Path; text?: true; hmac?: never }
    | { when: When; echo: Path; text?: never; hmac: string }
    | { when?: When; echo: { query: string } | { header: string }; text: true; hmac?: never });
  deauthorize?: { when: When; account: Path; at?: Path } };
```

`verifyWebhook(entry.webhook, request, secret)` is a boolean over the raw body bytes: it never throws on a hostile
request. Every comparison is constant time over buffers of equal length, a timestamp is inside its tolerance (item 3),
and a signature header longer than 8 KiB is `false` before it is parsed. Under `token` and `basic`, a true answer
vouches for the sender only, not for the content: the secret travels beside the body and signs nothing.
`deliveryId` is what an app dedupes on; several body paths are joined with `:`. A body id is a non-empty string, or a
non-negative safe integer as its digits; any other value (a number past 2^53, a fraction, a negative) is none, so the
delivery id is null and the app decides, as for a missing id. A catalogue entry's `deliveryId` is
signed content where the scheme signs anything: a body path for `hmac`, `ed25519` and `publicKey`, the signed id header for
`standard`. Under `basic` and `token` a header is no weaker than the body. A catalogue entry
declares a delivery id only where the provider's page describes that value as the id of one delivery or one event;
where a page says several deliveries share it, the entry declares none.
With `each`, one delivery holds a list of events, at that path of the body or the body itself with `true`, and `body`
names each event's id inside its event, one path there (the table refuses several: joined with `:` as `deliveryId`
joins them, two lists of parts could read alike). `eventIds` gives one id per event, in the list's order, each read as
a body id is read (a non-empty string, or a non-negative safe integer as its digits), null for an event without one; it
is null when the list is missing or is no list. `deliveryId` is null for such a webhook. Read either only after
`verifyWebhook` accepted the request.

1. `hmac` signs the filled `signed` (the raw body by default) with HMAC-SHA256, or HMAC-SHA1 with `hash: 'sha1'`
   (Intercom), and compares `prefix` and the hex digest (base64 with `encoding`). The key is the secret's bytes, or
   with `secret: 'base64'` or `'hex'` its decoding (Airtable and Chatwork base64, Close hex), which must encode back to
   exactly the secret (hex in either case, base64's `=` padding optional): loose base64 (another alphabet, whitespace,
   unused bits set), hex of odd length or with another character, and a key of only zero bytes (HMAC pads a key with
   zeros, so it is the empty key) are `false`, never the secret's text.
2. `hmac` with `part` (Stripe's `t=…,v1=…,v1=…`) or `between`: the header is split into pieces on `between` (`,` by
   default; a space for Orb's rotation, `;` for Paddle's `ts=…;h1=…`). A header sent as several lines is read as the
   platform joins them, with `, `; with another separator only what that separator splits is compared. With `part`, each
   piece is split on its first `=`, and every value whose name is `part` is a signature; the other pieces (another
   scheme, debug entries, the timestamp) are ignored. Without `part`, every piece is a signature (a comma-separated list
   of digests), trimmed of spaces and tabs, as an HTTP list is read. The request passes when one of them equals `prefix`
   and the digest, computed once; a header longer than 8 KiB is `false` before it is split. A part's value is the
   signature alone, so the table refuses `prefix` beside `part`, and a `part` name holding the `between` character, a
   `,`, `=` or whitespace.
3. A timestamp is plain epoch seconds by default; `unit: 'epochMs'` reads whole epoch milliseconds (either written as
   `0` or at most 15 digits with no leading zero: any other text is `false`), and
   `unit: 'iso8601'` an ISO 8601 instant with its zone, read as a `Wait` reads one (a fraction, `Z` or an offset; a date
   alone, no zone or a time the calendar lacks is none). A webhook timestamp of unit `'httpDate'` is checked against the
   tolerance as an `iso8601` one is; it is a header's, never a body's (the table refuses it on a `part` or a `path`).
   Each is checked within `toleranceSeconds` (300 by default) of
   now, unless it is `unchecked`. The header's text, as received, is what is signed. Seconds are compared in whole
   seconds. `timestamp: { part }` reads the timestamp from the first piece of that name in the same header;
   `{timestamp}` in `signed` is that value. `timestamp.part` needs `part`, and `{timestamp}` is in `signed` exactly when
   there is a header or a part timestamp: a tolerance on a timestamp that is not signed would let a replay pass with a
   fresh one. `timestamp: { path }` reads the timestamp from the signed body at that path, after the signature has
   matched: a JSON number for an epoch unit (a non-negative safe integer: seconds, or milliseconds with
   `unit: 'epochMs'`), a string for `iso8601`; any other value, a body that is no JSON, or no value is `false`. The body
   is the signed content, so `{timestamp}` is not in `signed` beside a `path`. It is checked within `toleranceSeconds` of
   now like any timestamp, and is never `unchecked`: a body time the page asks no check of is no timestamp to declare.
   The signature is compared first and the body parsed only when it matches, so an unauthenticated body is never read.
   The declaration and the request are read once, before the secret keys the signature: each key of the declaration
   and its timestamp by name, own or inherited, and the body's bytes copied once, every check of the body reading that
   copy. The copy is memory of its own, taken by the platform's typed array and `ArrayBuffer` getters and `set`, so no
   `valueOf`, getter, method or species of the body or its class decides what is copied, and what the app later writes
   to a buffer it shares never reaches a check. `rawBody` is a `Uint8Array`, a `Buffer`, an `ArrayBuffer`, or a string
   read as UTF-8, copied through a view of the range it has when it is read; memory another thread may change (a
   `SharedArrayBuffer`, or a view over one) and anything else is `false` before the secret is read, and
   `challengeAnswer`, `eventIds` and a body delivery id are null for it (a header delivery id reads no body).
   `verifyWebhook` is `false` for an app's own declaration whose `signed` lacks `{body}`, or lacks `{timestamp}` beside
   a timestamp; any other name in `signed` is signed as written. With `unchecked: true` (`hmac` only: Qonto's and Dixa's
   `t`, Close's header), the timestamp is signed as received and its age is never compared: no unit and no tolerance. It
   is still read as epoch digits (seconds or milliseconds, written as above), and any other text is `false`. Where
   `signed` puts `{timestamp}` directly before `{body}` (Close's recipe), a body that begins with a digit is `false`
   too, so the two cannot trade bytes; where a separator stands between them (`.` or `:`), nothing can trade. Beside an
   `unchecked` timestamp, any other place with only digits between it and the body, the URL or the method is refused
   (`{body}{timestamp}`, `{body}0{timestamp}`, `{timestamp}0{body}`, `{url}{timestamp}`), and so is the URL or the
   method after the body with only digits between (`{timestamp}{body}{url}`: an empty body puts the URL directly after
   the timestamp). Beside any timestamp, checked or not, one of them on each of its sides is refused
   (`{url}.{timestamp}.{body}`, `{url}{timestamp}{body}`: the URL or the body may hold the separator and digits itself,
   so bytes move across the timestamp and still read as a time inside the window). `verifyWebhook` is `false` for an
   app's own such declaration, and the table refuses it. Each comes with the request, so one that ends or begins in
   digits, or holds the separator, could trade bytes with the timestamp. A timestamp thus has them on one side at most,
   and an unchecked one stands apart from them by a literal that is not only digits or, signed directly before the body,
   by a body that begins with no digit and is not followed by the URL or the method with only digits between. Beside a
   checked timestamp `{body}{timestamp}` stands (Box's, the body then an ISO 8601 time): epoch digits never begin with
   `0`, so a digit moved across the boundary multiplies or divides the epoch by ten or more, far outside any window, and
   an ISO 8601 value that gains or loses a byte at its start has a year of three or five digits, which is no instant. An
   app's own declaration with another value, or on `ed25519` (the table refuses both), is read as a time. It is declared
   only where the provider's page signs a timestamp, asks no check of it and states no window. A missing or empty
   timestamp is still `false`. Nothing then refuses a replay of the same bytes, as for a signature over the body alone:
   an app dedupes on `deliveryId` where the entry has one, and the entry's leading comment says it has none where it has
   none.
4. `ed25519` (Discord): the secret is the provider's public key as 64 hex characters; the header holds a
   128-hex-character signature over the filled `signed`. A bad key, a bad signature or a wrong length is `false`.
5. `publicKey` (Lexware Office, Freshchat, ShipStation, ShipStation API): the header holds the base64 of an RSA PKCS #1
   v1.5 signature over the filled `signed`, with SHA-256 or SHA-512 as `algorithm` says. The secret is the provider's
   public key, SPKI as PEM, as the app copies it from the provider's page or the account's settings. With `keyId`, the
   secret is the provider's key set (a JSON Web Key Set) as the app last fetched it from the URL the entry's comment
   names, and the key is the one RSA key whose `kid` equals that request header's value. The engine fetches no key: the
   app fetches the set, keeps it, and fetches it again when a delivery names a key it does not hold. A key that is not
   RSA, is shorter than 2048 bits or is no public key, a key id that matches no key or two, a signature that is not
   strict base64: `false`. Timestamps and `deliveryId` follow `ed25519`'s rules: the table refuses a header delivery id
   (the signature does not cover a header). The hash is the entry's, never the delivery's, and the key only ever checks
   an RSA signature, so a delivery signed with an HMAC keyed by the public key's text is `false`. A private key, a
   certificate and a JSON Web Key holding `d` are no public key, though each holds one: the app passes the key the
   provider publishes. The header must be exactly the base64 encoding of the bytes it decodes to (the `+` and `/`
   alphabet, with its `=` padding): another spelling of those bytes (base64url's `-` or `_`, a missing pad, a space) is
   `false`, and so is a signature under 256 bytes, which no key of 2048 bits or more makes; a signature in another
   encoding decodes to other bytes and is `false`. A key id header that is
   absent, empty or over 8 KiB is `false` before the secret is read; the key's checks come before any signature is
   checked.
6. `token` (Google Calendar push): the header must equal the secret, compared over the SHA-256 digests of both, so its
   length leaks nothing.
7. `standard` (Standard Webhooks, GitLab): `webhook-id`, `webhook-timestamp`
   (seconds, 300 seconds of tolerance) and `webhook-signature` (space-separated `v1,<base64>`, other versions ignored)
   over `<webhook-id>.<webhook-timestamp>.<raw body>`, keyed with the base64 decoding of the secret after an optional
   `whsec_`, as strict as `secret: 'base64'`. An id holding a `.` is `false`, as the specification bars it. When a
   request has no `webhook-signature` it reads `svix-id`, `svix-timestamp` and `svix-signature` instead (Svix, the
   reference implementation, sends these; AgentMail). One set is read whole, never an id or timestamp of one set beside
   a signature of the other. An entry whose `deliveryId` is a header reads only that header's set (any other request is
   `false`), so the id it dedupes on is the one signed; an entry with a body id or none reads either set.
8. `basic` (Pipedrive, Postmark, Mailjet: the user and password the app puts on the subscription; nothing is signed):
   the secret is `user:password`; the request passes when its `authorization` header is the scheme `Basic` (any case),
   one space, and the base64 of the secret's UTF-8 bytes, compared over the SHA-256 digests of both, as `token`
   compares. A secret with no `:`, or with an empty password, keys nothing (`false`).
9. A header send's `value` (`Send.value`, Discord's `Bot {token}`, Trello's) is filled as every credential template is.
10. `challengeAnswer(webhook, request, secret)` answers a handshake, or is null. It checks the request first with
   `verifyWebhook`, unless the challenge is `unsigned` (Fellow's and Nylas' verification requests carry no signature).
   The request is read once and its body's bytes copied once, and that copy is what `verifyWebhook` checks, so the
   value answered comes from the bytes the signature covers.
   The value is read at `echo`: a body path (Slack, Discord, Fellow), a query parameter (Nylas' `challenge`, on a GET
   with no body; a request with a body is no query handshake) or a request header (Front's `x-front-challenge`). It
   answers when `when` holds (a body path needs one; a query or a header may leave it out, the value's presence then
   deciding) and the value is a string of 1 to 512 printable ASCII characters without a space, `<` or `>`, or for a
   JSON answer also a finite number: as JSON `{ [name]: value }`, the name a body path's last key (a value read from
   a query or a header is answered only as `text`), with `hmac` beside it under that key the value's HMAC-SHA256 in
   hex, keyed with the secret's UTF-8 bytes, the secret that verified the request (Zoom's `encryptedToken`), or with
   `text` as the value alone, `content-type: text/plain; charset=utf-8`, its
   `content-length` (Nylas refuses a chunked answer) and `x-content-type-options: nosniff`. A challenge answer changes
   nothing and holds nothing secret; an app calls it first, and verifies every other request.
11. `deauthorize` identifies a notice that a person removed the app. For Zoom's `app_deauthorized`, `account`
    identifies the user and `at` names the provider's signed removal time. The handler records the cutoff, capped at
    first receipt, and removes only matching OAuth 2 authorizations through that instant across owners. Without a time
    it uses first receipt. A refresh preserves the authorization time. Each removal emits `connection.disconnected`.
    Cleanup completes before `onDelivery` and has its own marker so a failed callback can retry independently.
    A configured notice requires `connections.withAccount`, atomic removal guards and `keys.get`.

In the code today: `hmac` (Breakcold, Fireflies, Slack), with `hash` (Intercom), `part` (Stripe), `between` (Orb's
space, Paddle's `;`) and `secret` (Airtable, Chatwork, Close), `ed25519` and `Send.value` (Discord, Trello), `publicKey`
(Lexware Office, Freshchat; with `keyId`: ShipStation, ShipStation API), `token`
(Google; on `authorization`: Krisp),
`standard` (GitLab; Svix's names: AgentMail, Resend, Fellow, Recall.ai's older accounts), `basic` (Mailjet, Pipedrive,
Postmark), `challenge` (Slack, Discord; with `hmac`, Zoom from a body path; as text: Front from a header, and `unsigned`,
Fellow from the body and Nylas from a query) and `deauthorize` (Zoom). Timestamps are seconds but for Zendesk and ShipStation's two (`iso8601`), Front (`epochMs`) and
Klaviyo (`httpDate`), and an unchecked timestamp (Qonto, Dixa, Close, Breakcold, Customer.io). A secret
that keys nothing (one that does not decode exactly, a key of only zero bytes, or a Basic secret without a password) is
`false`. The table test also refuses a `challenge.when` with a `status` or `detail`, a body `echo` whose `when` reads no
body `path`, an `echo` path with an empty segment or a prototype name, an `hmac` beside `text` or on the echoed key, a
`deauthorize.when` reading no body `path`, an empty query name, a query or header `echo` without `text`, a header `echo`
that is no lowercase token or that names the webhook's signature or timestamp header, a timestamp `unit` other than
`epochMs` and `iso8601` (and `httpDate` on a header's timestamp), a header `deliveryId` on an `hmac`, `ed25519` or
`publicKey` webhook (its signature does not cover a header, so a replay renames it), a `publicKey` `algorithm` other
than `rsa-sha256` and `rsa-sha512`, `prefix`, `encoding`, `hash`, `secret`, `part` or `between` on a `publicKey`
webhook, and a `keyId` that is no lowercase token or that names the signature or timestamp header (a body `echo`
without a `when` does not compile).

Left as code in a module, not data: Twilio (sorted form parameters), HubSpot v3 (URI decoding), PayPal (a certificate
chain), SendGrid (ECDSA DER), Microsoft Graph rich notifications and Jira app tokens (JWT). Not declared until a
provider needs them: the challenges of providers not declared yet (Microsoft Graph's
`validationToken`, Dropbox's GET, Asana's `X-Hook-Secret`) and a default `deliveryId`
for `standard`. Never built: a key the engine fetches itself. `verifyWebhook` stays synchronous and requests nothing;
with a key id the app passes the set it fetched.

### `operations`

```ts
type Operation = ({ method?: Method; path: Template } | { graphql: string }) & { docs?: string;
  kind?: 'read' | 'write' | 'delete'; params?: Record<string, Param>; result?: Shape; records?: Path;
  paging?: string; notFound?: 'null'; anyOf?: readonly (readonly Path[])[]; json?: true; base?: string; multipart?: true;
  noContent?: 'null' };
type Param = { in: 'path' | 'query' | 'body' | 'form' | 'variables' | 'header'; type: Shape; required?: true;
  nullable?: true; enum?: readonly string[]; description?: string; segments?: true; firstPage?: true };
type Shape = 'string' | 'integer' | 'number' | 'boolean' | 'unknown' | 'bytes' | (string & {}) | boolean
  | readonly [Shape] | { readonly [key: string]: Shape };
```

- `docs` is the provider's page that states the operation's method, path, parameters and answer, https. Every operation
  of a library entry has one.
- An operation's key is its id (`'issues.create'`). `kind` defaults from the method: GET and HEAD are reads, DELETE a
  delete, anything else a write. A GraphQL operation is a POST, so a write unless it says `kind: 'read'`. A search sent
  as POST says `kind: 'read'`: the engine retries only a call marked idempotent, a GET or a HEAD by default and an
  operation of `kind: 'read'`.
- A `HEAD` operation is a read whose answer is its headers: on a 2xx its `result` reads the answer's headers as one
  record of lowercase names to text, the body never read, whatever the fetch answered (it is cancelled); its result is a
  flat object of header names (`content-length`, `etag`), each `'string'`, `'integer'` or `'boolean'`. A HEAD's error
  is classified by its status and headers, never its body; `notFound: 'null'` answers a 404 with `null`. It is no GraphQL
  operation, never pages, and has no `records`, `json`, `multipart`, `noContent` (a HEAD's answer never has content),
  `body` or `form` parameter, and no key that is a credential or a link (`set-cookie`, `set-cookie2`, `authorization`,
  `proxy-authorization`, `www-authenticate`, `proxy-authenticate`, `location`) (the table test refuses each, and
  `client()` refuses an app's own with `head_unplaced: <id>`). Like a GET it holds no body, and it sends no `content-length` or
  `transfer-encoding`: an app's or a call's is dropped from every request, the engine framing each body it sends (a
  signed request never signs either); a same-origin 301, 302 or 303 is followed as a HEAD.
- A shape key ending in `?` may be missing or null, and is read as absent.
- A shape that is neither a type name nor a list nor an object is a literal: `true`, `false`, or a string other than
  `string`, `integer`, `number`, `boolean`, `unknown` and `bytes`. An argument fits it only when it is that value. A value the
  page fixes (a "Must be …", the one value an operation takes) is a literal, at the top level, inside an object or in
  each element of a list: the call states it, so a send reads as a send (Missive's `messages.create` is its draft with
  `drafts.send: true`). `enum` lists two or more values (the table refuses an `enum` of one value); one value is a
  literal type. A literal is for arguments only: `result` holds none, and none is the empty string: the table refuses
  both. A literal equal to a type name cannot be written, and an entry that needs one waits.
- `result` is checked by a small walker that drops undeclared keys. Without `result` the answer is `unknown`, and a 2xx
  with an empty body (a 202, a 201, a 204) answers `null`, which `unknown` already covers. Any other answer without
  JSON, and an empty 2xx to an operation with a `result`, is `invalid_response`. `notFound: 'null'` answers a 404
  `null`.
- With `http.xml: true` every answer of the entry, an error body included, is read by a strict reader of element-only
  XML into the plain value every path reads: the document element is the one top key, an element with child elements
  an object, a name met more than once in one parent a list in order, a leaf its text exactly (whitespace kept), an
  empty element `''`. Attributes are skipped, a default `xmlns` among them; text is decoded for the five predefined
  entities and character references only. The reader refuses a DOCTYPE, an entity declaration, a processing
  instruction other than the leading XML declaration (UTF-8 only), CDATA, a comment, an undefined entity, a prefixed
  name or an `xmlns:` declaration, text beside child elements, a second root, a name outside `[A-Za-z_][A-Za-z0-9._-]*`
  or `__proto__`, `constructor`, `prototype`, a character XML does not allow (raw or as a reference), depth past 32
  and a text past 10 MiB: such an answer is `invalid_response` on a 2xx, and classified by its status on an error.
  An app's `fetch` that resolves with anything but a `Response` (a plain object, an `Error` a wrapper returned, a `Map`,
  a `Request`, no answer at all) is `invalid_response` on every call, never read as an answer. The HTTP dependency,
  which hands every answer it gets to its retry hook as a clone, is given only a bodiless copy of the status and headers
  the engine made, never the app's own object, whose `clone()` or `body` could hand it a stream to tee: a
  `Response.error()`, whose status 0 no copy can carry, is given a fresh one, and an answer no copy can be made of (a
  status or headers no `Response` holds) is `invalid_response`. Every answer but a download's 2xx is read once, by the
  retry or the final answer, up to its bound as received and
  within one `timeoutMs`: 256 MiB for a JSON 2xx, 10 MiB for an XML 2xx and for every error body. Past the bound the
  read stops and the body is cancelled, closing its connection; a 2xx past it is `invalid_response` with its status, an
  error is classified by its status and headers alone, and the retry decides as the final answer does. One that does
  not arrive in time is cancelled too and states nothing the same way, a 2xx `unavailable`. A byte order mark's bytes
  count toward the bound. Every answer's text, JSON or XML, a 2xx or an error, is decoded as UTF-8 whatever its `content-type`
  says, one leading byte order mark skipped (a second is refused). Read against a declared shape, a list reads an
  absent element as `[]` and a single one as `[it]`, and an object reads `''` as `{}`, for a `result` and a `records`
  path alike. A download (`result: 'bytes'`) is handed over before any of this, never read. An XML leaf, or a HEAD
  result's header, declared `'integer'` reads canonical digits only (`0`, or no leading zero, a safe integer), and
  declared `'boolean'` exactly `true` or `false`. Any other text skips that record and reports it in a list, and is
  `invalid_response` elsewhere. `'number'` and `more` stay refused on an `xml` entry. Every leaf is text, so each other
  type an `xml` entry's results declare is a string (a date is `'string'`), each `result` but a HEAD's is an object of
  one key (the document element), and its paging is `cursor`, `nextUrl` or `linkHeader` with
  no `more` (a `false` read as text is truthy, and a page of one record is no list); a `When` compares with a string
  alone, and no path an answer is read by (identify's, `save`'s, `errors`', a `When`'s, a wait's, `paging`'s,
  `records`) goes through a list index, since a list of one is one element. A raw `json()` returns the reader's value
  as it is.
- `noContent: 'null'` says the operation's page answers 204 with no body when there is nothing to return (an empty
  list, a record that is not there). A 204 whose body is empty (whitespace only) then answers `null` to an unpaged call
  whatever its `result`, and is, in a walk, a page with no records that names no next value: the walk ends there,
  whatever `more` or `total` would say (the page holds neither). Every other empty 2xx to an operation with a `result`
  stays `invalid_response`, and a 204 to an operation without the key is read as today. The answer is classified first:
  an error rule that holds still wins. It is declared only on a read with a `result` that is no `'bytes'` (a download
  hands any 2xx over unread, a 204 included), where the page states the 204 for that operation. The table test
  refuses it elsewhere, and `client()` refuses an app's own with `no_content_unplaced: <id>`.
- `result: 'bytes'` says the answer is a file's bytes: a 2xx answers the platform `Response`, its body unread and
  streamed, never teed (the engine keeps a download's 2xx from its HTTP dependency, which, as for every answer, is given
  only the engine's bodiless copy; a 2xx it keeps is handed to the caller or its body cancelled, on every path: one
  that arrives after the timeout or the caller's abort, or that
  an error or another attempt leaves, is never left open; it stays kept until the `Response` handed over exists. A 2xx
  of the provider's own that no `Response` can be built over, its body already read or locked, is cancelled and
  answered `invalid_response`, its status kept. One from another origin, on a hop away, is cancelled and is that hop's
  failure: `request_failed`, detail `redirect_host_answered`, no status), with the `content-type`
  and `content-length` the provider sent; every other answer is classified as a
  call's is, its body read up to 10 MiB as any call's. A `Response` the platform decoded keeps the provider's
  `content-length` and `content-encoding`, which describe the encoded bytes. A download is a read, retried as any read before its 2xx is
  handed over; once handed over, a broken body is the caller's `TypeError('terminated')`, never retried or resumed.
  `timeoutMs` bounds the wait for headers; the caller's `signal` bounds the body, for as long as anything can read it (a
  reader, a clone, a tee, a pipe), once the call has returned too and whether or not the caller still holds that signal:
  the body keeps alive what carries the abort to the transport. The caller's signal is passed to the transport as it
  is, on every hop; as for any fetch, an app's own `abort` listener that stops the event's propagation can keep the
  transport's own from running, and a signal composed from a composite that nobody keeps can stop being followed once
  the runtime collects that middle one (an app keeps what it composes from). It stands only on a
  read (a GET, or a POST declared `kind: 'read'`: a write's or a delete's answer is never handed over unread, nor
  followed to another origin), never pages, has no `records`, and `'bytes'` stands nowhere inside another shape (the
  table test refuses each, and `client()` refuses an app's own with `bytes_unplaced: <id>`).
- A 301, 302 or 303 (or a 307 or 308 of a GET) to another origin, answering a download, is followed as a bodiless GET
  carrying nothing the call set: no credential (no header, no Basic, no query parameter), none of the entry's
  `http.headers`, the app's `headers` or the call's header arguments. A name of the query credential that the
  provider's `Location` repeats is dropped from the hop's URL, the rest of its query sent as written, and a `Location`
  to another origin that holds the credential in any form the request sent it (the token itself; the credential
  header's whole value and its part after the scheme word, a Basic pair's base64; each query credential's value as the
  URL holds it and as a host decodes it; on a signed request, the access key id, each `authorization` its attempts were
  sent with, whole, after its scheme word and each of its parts with its value alone, and an `x-amz-security-token` it
  carries), in its query, its path, after its `#` or in its host, is `redirect_refused`,
  nothing sent there. The forms are read back as sent, after `Headers` and the URL serializer took them (a header value
  trimmed, a query value encoded), never from the kind of sign-in, so a new way of sending a credential is covered as it
  is added. The `Location` and each of its percent-decodings (one byte a character, until stable, four at most) are
  compared raw against the raw forms, each as given and trimmed, and, in one normalisation applied to both sides,
  against the forms normalised the same way, as BYTES, never as text: each byte sequence a string stands for (its
  UTF-8, as a URL encodes it, and, when every character is one byte, those bytes, as a header carries it), each `%XX`
  then the byte XX, until stable, four passes at most (an invalid escape, `%zz` or a lone `%`, kept as its bytes); in
  one case, since some providers compare a hex or base32 credential without regard to case, each reading in each
  encoding its bytes may be in (the UTF-8 reading: each well-formed UTF-8 sequence its text's lower case, `É` as `é`,
  any other byte kept, so none turns the folding off elsewhere; the one-byte reading so too, since a header's bytes may
  be a provider's UTF-8, and by Latin-1 case, 0xC9 as 0xE9, `ß` and `ÿ` kept); each `+` a space;
  surrounding ASCII whitespace and a base64 padding dropped. A form whose bytes are found inside the `Location`'s is
  refused; a form is compared in each of these readings that is not empty (`+` and `=` raw alone, a lone no-break space
  as given and normalised). A credential is matched wherever it appears in the address, so one that is a single
  separator (`=`, `&`, `/`) refuses any address holding it. The hop is `https` with no username or password, goes
  through the address guard unless the app passes its own `fetch` (a blocked address literal is refused whatever
  fetch sends it), and counts toward the five hops; once a hop has
  left the origin, no later hop carries the credential, even one that comes back. Such a hop is sent once, never
  retried, and everything that host answers or fails with is the hop's own, never the provider's: a non-2xx is
  `request_failed`, its status kept, detail `redirect_host_answered` (never `rejected`, `not_found`, a `notFound:
  'null'` operation's `null`, or `rate_limited`); what the fetch returns is that answer, and every rejection there,
  whatever the fetch rejects with (a reset, a timeout, an app's fetch throwing an error of its own, the HTTP
  dependency's own error type around a status, a string or nothing), is `request_failed` with no status and the
  same detail, never `unavailable`; only two stay as they are, each known without reading or running anything of the
  rejection's own (its type, a getter, a prototype): an address the guard refuses stays `address_blocked`, known as a
  refusal the guard itself made (one an app's fetch makes up is the hop's failure), and a caller's abort, known by the
  caller's signal being aborted, is answered as any call's, decided first, whatever the hop answered or rejected with
  (the HTTP dependency rejects with the abort's own reason, and reads one of its own error type as an answer, whose
  data is then the caller's), nothing of the hop's outcome read, and only a body the engine itself handed over on that
  hop cancelled; a 2xx is handed over as it is, never read by the entry's `errors` rules. A 307 or 308 of a non-GET download to another origin is refused. A non-GET download (a POST) answered a
  same-origin 307 or 308 sends the same request again, its body and credential with it; a 301, 302 or 303 to another
  origin is followed as a bodiless GET, as above; a same-origin 301, 302 or 303 is not followed and is answered
  `request_failed` with its status. Any other call's redirect to another origin is answered unfollowed, as before.
- An operation with `link` and `result: 'bytes'` sends its request as any read; its 2xx is read as JSON by the bounded
  reader and classified by the entry's rules; the value at `link` (the whole answer with `true`) must be a string that
  parses as an absolute `https` URL with no username or password, whose host the address guard does not block, holding
  no form of the credential the request sent (the token in any form, the app key; the same comparison a foreign
  `Location` meets). It is then fetched as a download's hop that has left the origin, even when it names the base's own
  origin: a bodiless GET with no header, once, through the app's own `fetch` else the address guard; it may redirect on
  as such a hop may. Its 2xx is answered as a download's, the platform `Response` with an empty `url`; anything else is
  `request_failed` with its status, detail `redirect_host_answered`. A link that is missing, not a string or not such a
  URL is `invalid_response`, detail `link_missing`; one that holds the credential, or is not `https`, is
  `request_failed`, detail `redirect_refused`. The link is in no result, no error and no detail; the file's own
  response headers are the link host's, handed over as it sent them, as a redirected download's are. Not such a URL: a
  relative one, or one on a scheme other than http and https (`data:`, `file:`); one on http, or with a username or a
  password, is not `https`; one naming a blocked address is the guard's `address_blocked`. The link counts toward the
  five hops: one reached past them is `redirect_refused`. `link` stands only beside `result: 'bytes'` (so on a read
  that never pages and has no `records`), on no HEAD, on no entry whose answers are XML (`http.xml`), beside no
  `notFound` or `noContent`, at a path through no list index; the table test refuses it elsewhere, and `client()`
  refuses an app's own on a HEAD with `head_unplaced: <id>`, on a `'bytes'` that may not stand there (a write, paged,
  with `records`, GraphQL) with `bytes_unplaced: <id>`, beside `noContent` with `no_content_unplaced: <id>`, and
  otherwise with `link_unplaced: <id>`.
- `multipart: true` sends an operation's `form` parameters as `multipart/form-data` instead of a URL-encoded form, in
  the order the entry declares them; with no `form` parameter it sends an empty multipart body, as `json: true` sends
  `{}`. A `form` parameter of type `'bytes'` is a file part (a `Blob`; a `File`'s `name` is its filename, else the
  parameter's name); a scalar is a text part; an object or list shape is a text part holding its JSON text. A caller
  passes bytes as a `Blob` only (sized, read again for a renewal or a same-origin 307 or 308 without being held in
  memory; `fs.openAsBlob(path)` reads from disk as it is sent, so its file must stay unchanged while it is: one changed
  while it is sent fails the read, and a length other than its bytes' is never sent); a stream is refused. A `Blob` argument is copied once, where the argument is
  read, into the platform's own `Blob` (or `File`) over the same bytes, which reads none of them (a file opened from disk
  stays there): no `size`, `type`, `name` or `stream` of a subclass reaches the request, and one whose `size` or `type`
  says other than the platform's (a length its bytes do not have, a type holding CR or LF) is `param_invalid` before
  anything is read. A name or filename is escaped as the platform's
  form encoding does it (`"` as `%22`, CR as `%0D`, LF as `%0A`). The body is built once, one `Blob` with one boundary
  and its exact length, and a resend sends the same bytes. A multipart operation is a write, never retried. It is never
  a GET or GraphQL, and never beside `json` or a `body` parameter (the table test refuses each, and `client()` refuses
  an app's own with `multipart_unplaced: <id>`).
- A `body` parameter of type `'bytes'` is the whole body: the operation's only `body` parameter, never beside `json` or
  `multipart`, never `nullable` (as no `'bytes'` parameter is: a file is given or left out); left out where it is
  optional, the request carries no body (an app's own `content-type` is still sent); given, it is sent as the `Blob`'s bytes with
  `content-type` the `Blob`'s `type`, else `application/octet-stream`,
  over the entry's and the app's, and `content-length` its size, any `transfer-encoding` the app or the call set
  removed (a request framed two ways is read differently by a proxy and a server). A request whose body is a file's bytes (a raw body or
  a multipart one) is a write whatever its `kind` or the caller's `idempotent` says: never retried after a 429, a 5xx
  or a network failure, and never held in memory; a token renewal or a same-origin 307 or 308 sends the same bytes
  again. A `'bytes'` parameter never stands on a `kind: 'read'`
  operation (the table test refuses one, and `client()` refuses an app's own with `param_unplaced`), and an upload, raw
  or multipart, is never paged: a walk would send its pages without the file (the table test refuses one, and
  `client()` refuses an app's own with `bytes_unplaced` or `multipart_unplaced`).
- `segments: true` on a `path` parameter fills its placeholder with the value split on `/`, each part encoded, joined by
  `/`; an empty part, `.` or `..` is `param_invalid: <name>` before anything is sent. Only a path value is split and
  encoded: every other argument (a body, a form, a query or a header value) is placed as given.
- `firstPage: true` on a paged `query` or `body` parameter sends it on a walk's first request only (`paging`).
- A path's `{name}` must be a declared `path` parameter, and a shape constant is written `as const` (widened, its
  `string` or `boolean` is no type name or literal); the compiler refuses the entry otherwise.
- An operation id's first dot-separated segment is never `json`, `request`, `paginate` or `walk` (compared for
  equality, so `requests.list` and `walks.list` are fine): those are the client's own calls. Nor is an id `then`, which would make the client a
  thenable. No id has an empty segment or is a dotted prefix of another (`pages` beside `pages.markdown`). The
  compiler refuses a reserved first segment and `then`; the table test and `client()` refuse every one of these, and
  `client()` refuses an app's own with `operation_clash: <id>`.
- At run time each argument is checked by its declared type (and `enum`) before anything is sent; one that does not fit
  is a `TypeError` naming it (`param_missing: <name>`, `param_invalid: <name>`). An argument that is not declared, or is
  `undefined`, is not sent; `null` is sent only for a `nullable` one (a JSON body or variable), else it counts as left
  out. A `path` value is one percent-encoded segment and cannot be empty, `.` or `..`; `path`, `query` and `form` values
  are strings, finite numbers or booleans, never `nullable`, and an `enum` is on a `string` parameter only. `body`
  parameters are sent as one JSON object, `{}` when none is given, `variables` as GraphQL's variables (`{}` when none),
  posted with the query to the base. `form` parameters are sent as an `application/x-www-form-urlencoded` body, each
  value as its string (`true`, `25`), an empty form when none is given, with the form's `content-type`, which wins over
  one the entry or the app sets (Chatwork, Zulip and Agile CRM take one).
- `json: true` says a request carries a JSON body although it declares no body parameter: it is sent `{}` (an
  operation with a body parameter already sends one; a walk writes a body cursor into it). Declare it where the page
  marks the request body required, or states that every request carries a JSON object. It is never on a GET, a GraphQL
  operation or a form operation, and never beside a body parameter: the table test refuses those, and `client()`
  refuses an app's own with `json_unplaced: <id>`.
- A `header` parameter's name is the header's name, a lowercase token; its value is a string, a finite number or a
  boolean, sent as its text. Headers are set in this order, a later one replacing an earlier one of the same name: the
  entry's `http.headers`, the app's `headers`, the operation's header arguments, the credential, a form's
  `content-type`. So a header parameter may replace an entry's header for one operation (Cal.com's `cal-api-version`),
  and never the credential. A value holding a character outside printable ASCII, space and tab (a CR, an LF, a NUL) is
  `param_invalid: <name>` before anything is sent.
- A parameter has a place in its request or the entry is refused (the table test, and `client()` with
  `param_unplaced: <id> <name>` when it is built): a `path` one only where the path names it, `body` and `form` ones
  never on a GET and never in one operation together, on a GraphQL operation only `variables`, and a `header` one
  only as a scalar, never `nullable`, never named `content-type`, `host` or the credential's header of any sign-in
  (`authorization` unless its `send` names another).
- A parameter the page requires only when another argument has a given value, or only in some configurations, is
  declared optional, its description naming the condition; the provider's answer is the check.
- `anyOf` lists sets of arguments, of which a call must give every one of at least one set: an operation that finds or
  creates one record by any of several equal inputs (`[['email'], ['phone', 'last_name']]`). A path names a parameter
  or, past a dot, a key of its object `type` (`contact.email`, a `key?` written without its `?`), and is read
  from the arguments as checked; one that is `undefined`, `null` or a blank string is not given. After each argument's
  own check and before anything is sent, a call that gives no set whole is `param_group_missing: <id>`; `client()`
  refuses a path that names no declared argument when it is built (`param_group_unknown: <id> <path>`), and an empty
  list or an empty set, which a set is never (`param_group_unknown: <id>`). The table test asks for two or more sets,
  none empty, and no path naming a `required` parameter.
- A paged operation yields the records at `records`, page by page, each checked against the element of `result` there;
  a record that does not fit is skipped, and the call's `onSkipped(ids)` option hears once from each page that skipped
  any, with their `id`s (or `null`). Without `records`, a list `result` is the records themselves (a list at the answer's
  top level, Buildkite's) and is read the same way; any other `result` yields each page's whole answer. A `records` path
  is read as every path is: at a list, a segment that is an index reads that element (`data.boards.0.items_page.items`);
  a `key?` is named without its `?` (`data.thread.timelineEntries.edges` through `thread?`). A missing optional parent on
  a page reads as no records list, as the `paging` rules read one: `invalid_response`, and with a `total` an empty page
  on the page that reaches the count. A `key?` records list left out beside its parent is a page with no records on a
  `cursor`, `nextUrl` or `linkHeader` walk (`paging`).
- An operation's `base` names a fixed value of `http.bases`: its request goes there with the sign-in's credential and
  the entry's headers, as identify's on a base does, and a same-origin redirect is read from that base's origin.
  `client()` refuses a name the entry does not declare (`base_unknown: <name>`), a value with a placeholder
  (`base_templated: <name>`) and one the URL parser refuses or that is no https URL (`base_host_refused: <id>`) when it
  is built, before the client id and the token are read, and sends to the base it resolved then. An app's own `baseUrl`
  replaces the entry's base only, never a named one. A paged operation on a base reads its next links on that base's
  origin.
- There are no sync concepts here: no parent and child streams, no incremental cursors, no transforms. An app calls an
  operation with the parent's id.

### What data cannot say

There are no hooks, and `defineProvider` takes one argument. What an entry cannot say is a call of the provider's
module: a hosted sign-in link and a two-request account lookup are calls of that provider's module.
A hook is added only when a provider's sign-in or identity can be neither data nor a module call.

## Breadth entries

The catalogue grows in batches of entries with no module. Each is written by the same rules, so two people reading the
same docs write the same entry.

**Every fact from the provider's own page.** Each value an entry declares (the sign-in and how the credential travels,
the base and its hosts, identify's request and paths, each operation's method, path, parameters and result keys,
paging, the error code path, rate-limit numbers, the webhook scheme) is read from the provider's own documentation.
Its URL is in the entry: the entry's `docs` (sign-in and identify), the operation's `docs`, or, for a fact on another
page (a rate limit, regions, a webhook, an error format), the entry's leading comment. What cannot be cited is left
out: a smaller true entry beats a larger guessed one. What the engine cannot say is left out too, never forced into a
wrong shape, and the mechanism it needs goes on the [waiting list](../waiting-list.md).

**Sign-in.** Every sign-in the provider documents, in one pass: its self-serve OAuth 2 authorization code grant
(`oauth2`) first, when its hosts keep the host rule, then its personal key or token (`key`, its `send` as the docs show
it; its own fields, base and `identify` when they differ from OAuth 2's), then a documented one-request token (`token`)
after the key, where the provider documents both. An OAuth 2 sign-in whose client the provider issues only after a
partner review is declared when the provider's public pages document the whole flow (the authorize and token URLs,
the scopes, how a token is refreshed): the entry's leading comment says the provider issues the client after its
partner review, as a paid-only API names its plan. A URL or a scope given only after
onboarding is not declared: the provider then waits, or declares its key alone. The key is the second sign-in. A key or
token the provider's page reserves for the account's own use is declared too, alone where the provider's other sign-in
cannot be declared: its field's help opens "For your own <provider> account" (or the provider's own noun: a store, a
Project) and, where the page names one, names the sign-in it asks of an app many accounts use (AfterShip, ShipBob,
SumUp, Yotpo). An owner who connects their own account in their own app is the use such a page allows; a terms
clause that bars that owner from using the key in their own app keeps the entry out.
[Sign-in alternatives](#sign-in-alternatives) gives the rules.

- `fields`: the secret named as the docs name it (`apiKey`, `accessToken`, `apiToken`); a plain field only for what the
  credential, the base or a header every request needs. The key's `help` names the credential the declared operations need (a token type,
  scopes, an access level, a role, an expiry default) when the docs make it matter. A host the person types is `host`,
  `http.host` the domains its pages name (Freshsales' two), else `'*'`; a documented list of regional hosts is
  `choices` with `http.host` those names (Intercom's three API hosts on its key, its three authorize hosts on OAuth 2),
  never the wider domain, and it may sit beside fixed OAuth 2 URLs. A host the token answer names is
  no field but a `save` key, `http.host` the narrowest the pages support.
- `scopes`, with an `oauth2` sign-in only: what the declared operations and identify need, as the docs name them. A
  scope the provider grants only after an audit or a review is declared, and the leading comment names that gate.
- `revoke`: as "Revoke: one standard" says (RFC 7009 §2.1): declared wherever the provider documents a way to end the
  grant or a token, the refresh token first unless the provider's page names the token to send.
- `identify`: the documented request that answers who the credential is, `id` its id path, `name` its display name,
  then its email. With none, a credential check with no `id` on the cheapest read the credential can always make.
- `http`: `headers` for every header the docs say each request needs, `content-type` included, and no other; one
  that carries a value the person enters or the connection saves names it (Demio's `api-key: '{apiKey}'`). `retry`
  as the docs say: no limit status stated, or a limit that blocks a caller who keeps calling with no stated wait, no
  `retry`; "retry only with `Retry-After`" or "wait until the reset", `onlyStated: true` (with `wait` when another header
  or field states it); a wait in another header or a body field, `wait` with the page's unit; a window of at most 60
  seconds with no wait promised on every 429, `defaultWaitMs` the window; a 429 and nothing more, `retry: {}`. `limit`
  and `maxWaitMs` only from stated numbers. `minIntervalMs` only from a stated
  limit of N requests per W seconds, `Math.ceil(W * 1000 / N)`; `rateLimit` for a documented non-429 limit answer, or
  to carry a 429's reset on the error. `minIntervalMs` is declared only when the docs give one number that holds on every plan and belongs to
  the credential that signs the calls: a limit that varies by plan, or that the credential shares with its
  organization, is left out.
- `errors.detail` only for a documented machine code, never a human message.
- `paging`: one named shape per way the declared lists page. A list the engine cannot page is declared unpaged, its
  paging parameters ordinary parameters and its paging fields in its `result`.
- `webhook` only for a scheme the engine has, every part cited.

**Operations: the category's template, no more.** An entry declares each operation of its main category's template
that the provider documents as one plain request, and nothing else. Its id is `<noun>.<verb>`: the noun the provider's
own plural in lowerCamelCase (`tasks`, `cards`, `pullRequests`), the verb one of `list`, `get`, `create`, `update` and
`search`, and in `storage` `download` (`search` beside `list` when the docs give the object a search endpoint, in its
place when that is the only way to list it). No `delete`.

| Category | Template |
|---|---|
| `tasks` | `<items>.list`, `<items>.get`, `<items>.create`, `<items>.update`, `<containers>.list` |
| `docs` | `<pages>.list` (or `.search`), `<pages>.get`, `<pages>.create`, `<pages>.update`, `<spaces>.list` |
| `chat` | `<channels>.list`, `<messages>.list`, `<messages>.create`, `<users>.list` |
| `code` | source control: `repositories.list`, `repositories.get`, `pullRequests.list`, `pullRequests.get`, `pullRequests.create`; CI and deploys: `<runs>.list`, `<runs>.get`, `<runs>.create`, `<projects>.list` |
| `monitoring` | `<issues>.list`, `<issues>.get`, `<issues>.update`, `<projects>.list`; incident tools add `<incidents>.create` |
| `crm` | `<contacts>.list` (or `.search`), `<contacts>.get`, `<contacts>.create`, `<contacts>.update`, `<companies>.list`, `<deals>.list` (contacts: contacts, people, persons, leads; companies: companies, organizations, accounts; deals: deals, opportunities, boxes) |
| `sales` | engagement: `<sequences>.list`, `<prospects>.list`, `<prospects>.get`, `<prospects>.create`, `<prospects>.update`, `<enrollments>.create` (adds a prospect to a sequence, under the provider's noun); data: `<people>.search`, `<people>.get`, `<companies>.search`, `<companies>.get` |
| `mail` | mailbox: `<messages>.list` (or `.search`), `<messages>.get`, `<folders>.list`, `<drafts>.create`, `<messages>.create` (sends the message); sending service: `<emails>.list`, `<emails>.get`, `<domains>.list`, `<emails>.create` (sends the email) (a mailbox's messages: messages, conversations, threads; folders: folders, labels, mailboxes, inboxes; a sending service's emails: emails, messages, transmissions; domains: domains, sender domains, sending domains) |
| `calendar` | calendars: `<calendars>.list`, `<events>.list`, `<events>.get`, `<events>.create`, `<events>.update`; scheduling: `<eventTypes>.list`, `<bookings>.list`, `<bookings>.get`, `<bookings>.create` (event types: event types, booking types, appointment types, links, booking calendars; bookings: bookings, scheduled events, events, appointments, meetings) |
| `meetings` | conferencing: `<meetings>.list`, `<meetings>.get`, `<recordings>.list`, `<meetings>.create`, `<meetings>.update`; note-takers: `<meetings>.list` (or `<transcripts>.list` when the transcript is the object), `<meetings>.get`, `<transcripts>.get` (a conference's meetings: meetings, rooms, sessions, webinars, events; a note-taker's meetings: meetings, calls, recordings, conversations, activities; transcripts: transcripts, transcriptions) |
| `support` | `<tickets>.list` (or `.search`), `<tickets>.get`, `<tickets>.create`, `<tickets>.update`, `<messages>.list`, `<messages>.create`, `<notes>.create` (where notes have their own endpoint), `<customers>.list` (or `.search`), `<inboxes>.list` (where a list or a create requires an inbox) (tickets: tickets, conversations, chats, issues, threads, works; messages: messages, comments, threads, articles, timeline entries, conversation items, replies, Freshdesk's and Freshservice's conversations; notes: notes, Front's comments; customers: customers, contacts, users, end users, requesters, people, DevRev's Rev users; inboxes: inboxes, mailboxes, channels, HelpCrunch's applications) |
| `marketing` | audience: `<lists>.list`, `<subscribers>.list` (or `.search`), `<subscribers>.get`, `<subscribers>.create`, `<subscribers>.update`, `<campaigns>.list`, `<campaigns>.get`; social: `<channels>.list`, `<posts>.list`, `<posts>.get`, `<posts>.create`, `<posts>.update`; forms: `<forms>.list`, `<forms>.get`, `<responses>.list` (or `.search`), `<responses>.get`; links: `<links>.list` (or `.search`), `<links>.get`, `<links>.create`, `<domains>.list`, `<workspaces>.list`; referral: `<programs>.list`, `<partners>.list` (or `.search`), `<partners>.get`, `<referrals>.list`, `<commissions>.list`, `<payouts>.list` (lists: lists, audiences, groups, segments, tags, contact lists, GetResponse's campaigns; subscribers: subscribers, members, contacts, customers, profiles, people, users; campaigns: campaigns, broadcasts, newsletters, emails, single sends; channels: channels, profiles, social sets, accounts; posts: posts, drafts, publishing posts, messages; forms: forms, surveys; responses: responses, submissions; links: links, bitlinks, short links; domains: domains, Bitly's BSDs; workspaces: workspaces, Bitly's groups; programs: programs, a referral program's campaigns and groups; partners: partners, affiliates, promoters, partnerships; referrals: referrals, conversions, a referral program's customers; commissions: commissions, rewards) |
| `finance` | billing: `<customers>.list` (or `.search`), `<customers>.get`, `<customers>.create`, `<customers>.update`, `<invoices>.list`, `<invoices>.get`, `<invoices>.create`, `<payments>.list` (or `.search`), `<payments>.get`, `<subscriptions>.list` (or `.search`), `<subscriptions>.get`, `<products>.list` (or `.search`); accounting: `<contacts>.list` (or `.search`), `<contacts>.get`, `<contacts>.create`, `<contacts>.update`, `<invoices>.list`, `<invoices>.get`, `<invoices>.create`, `<accounts>.list`, `<bills>.list`, `<bills>.get`, `<items>.list`, `<taxRates>.list` (a tax tool: `<taxCodes>.list`); banking and spend: `<accounts>.list`, `<accounts>.get`, `<transactions>.list`, `<transactions>.get`, `<cards>.list`, `<users>.list`, `<vendors>.list`, `<vendors>.get`, `<vendors>.create`, `<vendors>.update` (billing's customers: customers, accounts, clients, contacts, donors, members; invoices: invoices, sales invoices, client invoices; payments: payments, transactions, charges, orders, donations; subscriptions: subscriptions, plans, memberships, preapprovals; products: products, plans, prices, items; accounting's contacts: contacts, customers, clients; accounts: accounts, ledger accounts, chart of accounts, categories; bills: bills, purchase invoices, supplier invoices, expenses, vouchers, purchases; items: items, products, articles, price list items, parts; tax rates: tax rates, taxes, VAT types; tax codes: tax codes, tax categories, product tax categories; banking's accounts: accounts, bank accounts, cash accounts, fund accounts, balances; transactions: transactions, card transactions, expenses, accounting entries; users: users, members, memberships, employees; vendors: vendors, suppliers, recipients, beneficiaries; beside the row, payouts: payouts, settlements) |
| `hr` | people: `<employees>.list`, `<employees>.get`, `<orgUnits>.list`, `<locations>.list`, `<timeOff>.list`, `<timeOff>.get`, `<timeOff>.create`, `<timeOffTypes>.list`; recruiting: `<jobs>.list`, `<jobs>.get`, `<candidates>.list`, `<candidates>.get`, `<candidates>.create`, `<applications>.list`, `<stages>.list`, `<notes>.create`, `<users>.list`; time: `<users>.list`, `<projects>.list`, `<clients>.list`, `<timeEntries>.list`, `<timeEntries>.get`, `<timeEntries>.create`, `<shifts>.list`, and time off as in people; performance and learning: `<users>.list`, `<users>.get`, `<groups>.list`, `<reviewCycles>.list`, `<reviews>.list`, `<goals>.list`, `<goals>.get`, `<goals>.create`, `<feedback>.list`, `<courses>.list`, `<courses>.get`, `<enrolments>.list` (people's employees: employees, people, persons, workers, members, employments, engagements, users, system users; org units: departments, teams, groups, divisions, org units, employee groups, operational units, organizations, organization structures, user groups; locations: locations, offices, workplaces, work locations; time off: time off requests, absence periods, absences, leaves, leave requests, time away, vacation requests, calendar requests; time off types: time off types, absence types, leave types, leave categories, policies, leave rules, time away types, vacation types, event types, policy types; recruiting's jobs: jobs, postings, positions, offers, job openings; candidates: candidates, opportunities, applicants, a background check's cases; applications: applications, job applications, placements; stages: stages, interview stages, job interview stages, pipelines, workflows, hiring workflows, hiring processes; notes: notes, comments, a candidate's stream; users: users, members; time's users: users, members, employees; projects: projects, job codes; clients: clients, customers; time entries: time entries, hours, time records, timecards, time punches, timesheets, time activities; shifts: shifts, rosters, attendance shifts, scheduling assignments, assignments; performance's users: users, employees, people; groups: groups, departments, teams, branches; review cycles: review cycles, performance cycles; reviews: reviews, manager reviews; goals: goals, objectives; feedback: feedback, recognitions, bonuses, GoodVibes; courses: courses; enrolments: enrolments, enrollments, course enrollments, path enrollments) |
| `storage` | file storage and sync: `<drives>.list`, `<items>.list` (or `.search`), `<items>.get`, `<versions>.list`, `<usage>.get`, `<folders>.create`, `<items>.create` (an upload that never overwrites), `<items>.download`, `<versions>.download` (a file as it was at an earlier version); object storage: `<buckets>.list`, `<buckets>.create`, `<objects>.list`, `<objects>.get`, `<objects>.create` (an upload that never overwrites), `<objects>.download`; media and asset storage: `<folders>.list`, `<folders>.create`, `<assets>.list` (or `.search`), `<assets>.get`, `<assets>.download`, `<assets>.create` (an upload, or an upload from a URL, that never overwrites and stays private), `<uploads>.create` (an upload ticket), `<usage>.get` (drives: drives, libraries, team folders, spaces, workspaces; items: files, items, entries, resources, children; versions: versions, revisions; usage: usage, quota, space; folders: folders, directories, collections, boards, sections, projects; buckets: buckets, containers; objects: objects, files; assets: assets, files, media, resources, videos; uploads: uploads, upload sessions, upload requests, direct uploads, upload tokens) |
| `ecommerce` | `<products>.list` (or `.search`), `<products>.get`, `<orders>.list` (or `.search`), `<orders>.get`, `customers.list`, `customers.get`; where the pages have them: `<locations>.list`, `<inventory>.list`, `<shipments>.list`, `<shipments>.get`, `<carriers>.list`, `<subscriptions>.list`, `<subscriptions>.get`, `<reviews>.list`, `<reviews>.get`, `<returns>.list`, `<returns>.get` (products: products, items, listings, offers, catalog items; orders: orders, receipts, checkout forms, purchase orders, sales, purchases, transactions; customers: always `customers`, the provider's noun (buyers, accounts, storefront users) in the comment; locations: locations, outlets, stores, warehouses; inventory: inventory, inventory levels, inventory items, item stocks, inventory counts; shipments: shipments, trackings, trackers, fulfillments; carriers: carriers, carrier accounts, couriers, contracts; subscriptions: subscriptions; reviews: reviews; returns: returns; beside the row, the account's own: shops, memberships) |

A category gains its template with the batch that first writes it; its entries written before then (Google, Microsoft,
Unipile, Fathom, Fireflies, Granola and Zoom for `mail`, `calendar` and `meetings`) are not reshaped to it.
`<containers>.list` may instead be the list a create's required parameter is chosen from (incident.io's severities,
Shortcut's workflows).
`<drafts>.create` is declared where the provider has drafts: an app prepares a message the person sends.

A `search` beside `list` is the usual CRM case: an app finds a contact by email, so declare it when the docs give a
search or filter endpoint for that object. A CRM that has no deals, or a data provider that has no companies, leaves
those out and names them in the comment. A call the docs say spends credits, a send that spends the plan's emails
included, is `kind: 'write'`, whatever its method: the engine never retries it, so a 5xx or a dropped connection never
charges twice, and its leading comment names the credit page. A write that reaches people (a message sent, an event or
a meeting whose create invites its guests) is `kind: 'write'` too, so no one is emailed twice; it declares the
parameter the page gives to send no notification (`sendUpdates`, `send_notifications`), optional, and its leading
comment says that it emails people.

`support` is one row: a help desk's ticket, a shared inbox's conversation and a chat are one object. A provider with
two such objects (Intercom's conversations and tickets) declares every slot on one of them, so an app can update what
it got, and the other is a row under [Declared in part](../waiting-list.md#declared-in-part). `<messages>.create` adds
a message to one ticket; a reply the customer receives (an email, a chat message) is `kind: 'write'`, and its leading
comment says it reaches the customer. Where the same endpoint also posts an internal note (Chatwoot's `private`,
Intercom's `message_type`), that parameter is declared, optional unless the page requires it (Intercom's
`message_type`), its description saying it keeps the message internal. A reply, a note and an update declare no
field that chooses their author: the credential's own identity speaks. Where the page requires the request to name
the agent who sends (Atlas's `agentId`), that field is declared, its description saying so. A create may name the
customer as its first message's author where the page asks for it (Zammad, Dixa), and an entry may leave such a create
out. An update offers no path and no enum value that sends, and no create or update offers one that deletes or marks
spam. Where a status cannot be an enum (Help Scout's `value`, read with its `path`; Re:amaze's `status`, an integer
inside an object), the description names the values the template covers; where the page lists a spam or removed value
among them, it says the entry does not check the value. Where a reply is only a field of the ticket's create and update (Zendesk's `comment`, with its
`public`), those declare it, and there is no `<messages>.create`. A note on its own endpoint (Freshdesk's notes, Front's
comments) is `<notes>.create`, a write too: it may notify agents (Freshdesk's `notify_emails`).

A `<tickets>.create` that emails the customer or notifies agents declares the page's parameter to send none, where
there is one (Help Scout's `imported`, LiveAgent's `do_not_send_mail`), optional, and its leading comment says so.
`<tickets>.update` declares the fields its page lists as writable (a status, an assignee, a priority, tags); an update
that replaces the object is not declared with optional fields. `<inboxes>.list` is declared only as the list a
required parameter is chosen from (Help Scout's `mailboxId` on a create, Hiver's `inbox_id` on a list). Outside the
row: delete, merge, spam, bulk changes, macros and automations, SLAs, reports, agents and admin settings, webhook
management, knowledge-base articles (the `docs` category) and a message sent as the customer (a reply declares the
agent's form). A shared inbox that is also a mailbox (Front, Help Scout, Missive) lists both categories, the one its
home page leads with first, and declares both rows; one operation may fill a slot of each (Front's
`conversations.list` is `mail`'s `<messages>.list` and `support`'s `<tickets>.list`). Intercom, which listed `support`
before this row, declares its operations too; its other values keep their shape.

`marketing` has five halves: an email or SMS platform declares the audience half, a social tool the social half, a
forms tool the forms half, a link shortener the links half and an affiliate or partner program the referral half, one
half unless its pages hold two. Each slot is one object, as in `support`: of lists,
segments and tags, the one the provider calls its audience is `<lists>`, and the others are rows under
[Declared in part](../waiting-list.md#declared-in-part). Where the page has them, an entry may also declare
`<campaigns>.create`, `<subscriptions>.create` (subscribes a person to a list on its own endpoint) and
`<events>.create` (an event tracked for a person). Where the page gets one subscriber by email, in its path or its
query, that is `<subscribers>.get`, and the value's description says which values the page accepts.

Nothing that sends to an audience is declared: an action that sends or schedules a campaign, a broadcast trigger, an SMS
or push send and a post published at once are rows under Declared in part. A `<campaigns>.create` or `<posts>.create` is
declared only where the entry can force a draft: a value that would send or publish it is fixed by a
[literal](#operations) (`isDraft: true`) or left out, and a create whose page says it is a draft when its send time is
left out is declared without that time; no value that sends or publishes at once is offered (an enum value, a literal, a
`"now"`, a past time); and its leading comment says that the call itself sends nothing. An update follows `support`'s
rules: it offers nothing that sends, and one that replaces the object is not declared with optional fields. A subscriber
create, upsert or subscribe follows the rule above for a write that reaches people: its leading comment says when it
emails or texts the person (a confirmation, a welcome, an autoresponder, a "Reply Y" text) and, for an upsert, that it
updates an existing person, and the page's parameter that stops the sending is declared, its description quoting what it
stops. A value that can subscribe again a person who unsubscribed (a status, a permission, a subscribe) stays, and its
description says so in the page's words, or that no page says whether it does. An `<events>.create` follows it too: its
leading comment says the event can start a flow or an automation, and the page's flag that starts none is declared where
there is one. Transactional sends belong to `mail`'s sending service, never to `marketing`. Outside the row: deletes, an
unsubscribe on its own endpoint (a status in an update stays), automations and workflows, templates, reports and
analytics, media uploads, ads and webhook management.

The links half reads a workspace's short links and their domains, and may create a link; where a provider lists links
only inside a container, `<workspaces>.list` reads the containers whose id the list or the create names. A link's short
URL is its public address and its long URL is where it points: both may be result keys, and so may the link's own click
total; click reports (by day, country, referrer or device) are outside the row. No result key is a signed, private or
internal address, a download or upload address, or a token. `<links>.create` is `kind: 'write'`, a POST: making a short
link tells no one anything, but the link is public at once, which the comment above it says, with what it counts against
(a plan's links a month) where the page says so. A link's update and delete are never declared: changing where a shared
link points, or breaking it, acts on everyone who holds it.

The referral half declares reads only: a commission or a payout moves money, and a referral or conversion create can pay
one. A partner is a person: their name and email are declared only on `<partners>.list` (or `.search`) and
`<partners>.get`, the comment above each saying it returns personal data; their phone, address and date of birth never.
A program, a referral, a conversion, a commission and a payout hold ids, states, amounts, currencies and times, the
partner's id and the referred customer's id:
as an `ecommerce` order holds no buyer's name, email, phone or address, they hold none of the partner's or the
customer's. In neither half, a partners read included, is a result key a payout or PayPal email, a tax id, bank details
(a bank account, an IBAN, a routing, account or sort code number), a token, an API key or a secret, a sign-in address
or a QR code's address; a page's token is no token.

The table holds these for every entry whose first category is `marketing` and whose operations name a half's own noun
(links, bitlinks or short links; programs, partners, affiliates, promoters, partnerships, referrals, conversions,
commissions, rewards or payouts). Every operation of such an entry, whatever its noun, is a read as `ecommerce` decides
one, sent by GET or HEAD, but a links entry's one link create, a POST whose path is a plain collection address: its
last segment is a literal word, which one trailing slash and a plain query may follow (an entry in both halves
declares no create: the referral half's rule holds for every operation of the entry); and every one
declares its result, with no part left unread, as in `ecommerce`. Only in such an entry are a link tool's domains and
workspaces, and a program's campaigns, groups and customers, read as that half's, so an audience entry's campaigns and
customers keep their meaning. Each result key is read by its words, as `ecommerce` reads them, with the joined forms
its rules name: on a link noun no email or phone, and no name or contact below a creator, an owner or a user; on a
referral noun, a partners read included, no name, place or contact below a customer, lead, visitor, referral,
conversion or partnership.

`finance` has three halves: a billing or payments product declares the billing half, an accounting or invoicing product
the accounting half, a bank or a spend product the banking and spend half; one half unless its pages hold two. A
revenue-analytics tool and a tax tool declare the billing half's reads and the writes that move nothing; a tax tool
also declares `<taxCodes>.list`. Each slot is one object, as in `support`. Where the page has them, an entry may also
declare `<refunds>.list`, `<refunds>.get`, `<payouts>.list`, `<payouts>.get`, `<disputes>.list` and `<disputes>.get`,
reads only. The list a declared operation's required parameter is chosen from may be declared beside the row, a read,
as `support` declares its inboxes (Patreon's campaigns, Baremetrics' sources, AvaTax's companies).

Nothing that moves money and nothing sent to a customer is declared: a charge, a payment, a refund, a payout, a
transfer, a subscription create or change, a payment record, an invoice send, issue, finalize, void or email, a payment
link, a dunning action, a card issued and a member invited are rows under
[Declared in part](../waiting-list.md#declared-in-part). An action is never declared as a read, whatever its method (an
invoice emailed by a GET is a send), and a read with a parameter that would make it act is declared with that parameter
fixed by a literal (Sage's invoice read sends `mark_as_sent=false`). An `<invoices>.create` or `<bills>.create` is
declared only where the entry can force a draft: a value that would issue or send it is fixed by a
[literal](#operations) (`status: 'draft'`, `auto_advance: false`) or the page says a create is always a draft; the entry
says, in a comment, that the call itself sends and charges nothing. An invoice update declares fields only, never a
status or an action that sends, marks sent or approves. A `<customers>.create` or `.update`, a `<contacts>` and a
`<vendors>` write never carry a card, a payment method, a bank account, a field that collects or bills, or a field that
mails the person; a value that would is fixed by a literal that turns it off (Zuora's `autoPay: false`). Where a
provider's page documents a notification of the account's own that a create can trigger, the field that carries the
address says so in its description, in the page's words (Chargebee's `email`, ChargeOver's `superuser_email`); a
parameter that stops it for one call is fixed with a literal. Where a spend
or payables product pays to a vendor's address on file, a vendor update declares no address (a create may, its
description saying so). An update is declared only where the page says, of that update, that the fields it is not sent
are kept (a field's own sentence is not enough); one that replaces the object is not declared with optional fields.

A tax tool declares no transaction or order create: it feeds a tax return and is billed per call. An analytics tool's
imports (an invoice, a charge, a transaction recorded for its metrics) are rows under Declared in part. Every write is
`kind: 'write'`, the sentence on what it does directly above it. Outside the row: deletes, reports and statements,
reconciliation, journal entries, payroll, webhook management, checkout and hosted pages, and the provider's own fees.

`hr` has four halves: an HR system, a payroll product or a directory declares the people half; an applicant-tracking
product the recruiting half; a time-tracking or scheduling product the time half; a performance, engagement or learning
product the performance and learning half; one half unless its pages hold two. Each slot is one object, as in `support`.
A directory (Okta, JumpCloud, OneLogin) declares the people half's reads. A background-check tool declares its cases as
`<candidates>.list` and `.get`, reads that hold identifiers only (Checkr's candidate holds no status, and a
report's status sits beside its result).

Nothing that acts on a person or pays is declared: a hire, a termination, an onboarding or an offboarding; a person
create or update in any half (a create hires, invites or takes a paid seat; an update can change pay, a manager or
access), whatever flag stops its mail; an offer, a rejection, a stage move, a message or a questionnaire to a candidate;
a job published; an approval of time off, a timesheet or an expense; a payroll run; a shift published; an enrolment (it
grants access and may mail); praise, points or a bonus given; an invite, a deactivation or a password; a background
check ordered (it bills and mails the applicant). They are rows under
[Declared in part](../waiting-list.md#declared-in-part). A `<timeOff>.create` is declared only where the page says that
a create, with the entry's [literal](#operations) where it sends one, awaits approval whatever the account's policy
(BambooHR's: a request "is created with status REQUESTED and enters the approval workflow"; Deputy's leave sent without
a `Status`); it never records an approved absence, so a value that approves it is never offered, and a create that a
type with no approval step records at once is not declared. Its leading comment says the call creates a request its
approvers see. A `<candidates>.create` is declared only where the page says no mail goes to the candidate (Recruitee's:
the candidate "will not receive the auto-confirmation email") or a literal stops it (Breezy HR's `origin: 'sourced'`
and `stage_actions_enabled: false`; Workable's `sourced: true`, whose help article says an uploaded candidate starts no
automation); a `<notes>.create` only where it stays internal, a literal fixing the visibility where the page offers one
(Greenhouse's `visibility: 'private'`, Lever's `secret: true`, Ashby's `isPrivate: true`), and the page's flag that
notifies nobody fixed where there is one, or where the page says a note stays internal (Breezy HR's: "Notes are
internal to your team"). A note's text may hold a mention the caller writes, which notifies the internal user it names
(Lever's `value`; the entry's field says so). A write that records an author is declared only where the author is the
credential's own user or its service account, never a field that names another (Workable's comment requires a
`member_id`, so it is not declared). A `<goals>.create` is declared only as a forced draft. A `<timeEntries>.create`
is declared only where it records the credential's own hours, naming no other person, and changes no existing record
and no membership, a literal fixing the form where the page offers one (Timely's `project_join_mode: 'log_once'`: an
entry on a project the person is not in keeps no membership); a create that changes an existing record (an upsert) is
not declared. It moves no money. A time entry update by id is not declared: it reaches whatever entries the token's
role allows. No write takes a free custom-field input (an id and a value the entry cannot describe), and no read takes
a generic search or filter object that can name a sensitive field (a clause on a date of birth finds a person by it). A
read is declared with any parameter that would make it act fixed by a literal.

No result declares sensitive personal data: a national id or social security number, bank details, a salary or any pay
amount, a date of birth, a home address, health data, a background check's result, an equal-opportunity or demographic
answer, or a sign-in IP. The engine drops what a result does not declare; the entry's leading comment says the
credential can read them at the provider. Where scopes separate them, the sensitive scope is never asked, and no
parameter that adds them to an answer (an `include`, a `fields` list, a `special`) is declared. A read whose media type
or parameter chooses a profile is fixed by a literal to the profile without personal data (Paychex's `nonpii` media
types). A webhook whose deliveries can carry such data is declared, and its comment says what a delivery may hold, in
the page's words (Factorial's "national identifiers, bank details and social security numbers"): the engine hands a
delivery's body to the app whole. Every write is
`kind: 'write'`, the sentence on what it does directly above it. Outside the row: deletes, payroll, pay runs and
payslips, compensation, benefits, documents and files, reports and analytics, surveys, webhook management and admin
settings.

`storage` has three halves: a file storage or sync service declares the file half; an object store the object half; a
media, video or asset manager the media half; one half unless its pages hold two. An object store's entry has one of two
shapes, chosen by the narrowest key its provider's pages offer: account-wide, its base the service's or the region's
host and a bucket a parameter, or one bucket per connection, the bucket a field in the host (DigitalOcean Spaces, whose
narrowest key reaches only the buckets it names). A record holds names, ids, paths, sizes, times, hashes and content
types. A search is declared only where it filters named fields and answers no content.

No result declares a file's content, or a link or token that grants access to content: a download, preview, thumbnail,
public, delivery or playback URL, a playback id, a signed or temporary link (`@microsoft.graph.downloadUrl`). The
engine drops what a result does not declare; the entry's leading comment names the keys it leaves out. A read whose
only answer is such a link is declared only as a download with `link`, whose link the engine fetches and never hands
over. The table holds it for every storage entry: every operation declares a
`result` (a write whose page shows a JSON answer declares it, an empty object being a shape; one whose answer has no
body is not declared); no result holds `'unknown'` (an id whose type no page states is typed from a read's sample, and
with no sample the key is left out); no result key is or ends in `url`, `uri`, `href` or `link`, or holds `download`,
`preview`, `thumbnail`, `playback`, `signed`, `share` or `embed`, except `_embedded` holding a record or a list of
records (a container of an item's children, whose keys are read as any record's) and the one key of an upload ticket's
answer on a write, which the table test lists with its entry and reason. A content type, a hash and a size are no links.

A storage write only adds: a folder or container create, unless a page says it replaces an existing one (a renamed copy
on a name clash only adds, as Seafile's does); an upload ticket (a write whose answer is an upload URL or token for an
empty slot that can only become a new asset), only where the entry fixes its lifetime or the page states one, its
comment saying the answer is a write credential (Mux's direct upload); an upload from a URL (the provider fetches an
address the caller gives), only where the entry fixes never-overwrite and private, with no caller-chosen request header
declared, and never where the asset is public by default with no private setting (Mux's asset with `playback_policies:
['signed']`, api.video's video with `public: false`); an upload of a file's bytes, only where a fixed value or the page
forces it never to overwrite (Supabase's `400 Asset Already Exists` on a path in use) and private where the provider
publishes by default. A provider that can only overwrite keeps its upload undeclared. A storage write is not declared
where the write itself, or the provider's default for the container it writes into, puts the file in public reach; a
container its owner has deliberately made public is the owner's own setting, and an upload into it is as public as that
container (Supabase's buckets are private by default, so its upload stands; imgix's Sources are not secured by default,
so its upload is left out). In a storage entry a fixed value is a guard: its parameter is required and no key above it
is optional. An entry's rules bind what the entry sends: a header an app adds through its own client options (`headers`)
is the app's own request, as a raw call is. Supabase Storage's upload as declared sends no `x-upsert`, so a path in use
is refused (`400 Asset Already Exists`, the page's default), and it declares none, not even `false`: its pages give that
header only the value `true`, and say that providing it lets the last upload win.

Never declared: a delete (to trash or for good), an overwrite, a move, a rename, a copy onto a name, a share link or
public URL created, a permission, collaborator, ACL or policy change, a pre-signed URL, SAS or pre-authenticated request
created, a key created, a lifecycle rule; they are rows under [Declared in part](../waiting-list.md#declared-in-part).
No header that acts as another user or as an admin is ever sent: the table refuses `dropbox-api-select-user`,
`dropbox-api-select-admin` and `as-user` in `http.headers` and as a header parameter.

A download is `<items>.download`, `<versions>.download`, `<objects>.download` or `<assets>.download`, a read whose
`result` is `'bytes'`: it answers the platform `Response`, and the engine follows a redirect the provider's page
states, or the link its JSON answer names (`link`), to the bytes itself, never handing a link to the caller.

Where a scope reads metadata alone, it is the one asked (where the only read scope also reads content, the comment says
so). The scope asked is the one of narrowest reach: a write scope that reaches files the person did not hand to the app
and can also change who may see them (share links, permissions, collaborators, publishing) is not asked, and the write
waits (Box's `root_readwrite`, OneDrive's `Files.ReadWrite`); a write scope that cannot change sharing may be asked for
a declared operation that needs it, though it can also delete or move, its comment saying all it can do (Dropbox's
`files.content.write`); a scope that reaches only what the app created or the person opened or picked with it may be
asked though it can share those, its comment saying all it can do (Google Drive's `drive.file`); a provider's one
documented scope set, with no narrower one, is read as an all-powerful key is, the entry declaring only what the
category allows (Pydio Cells). An account-wide key is an entry's credential where the provider documents it for
server-side use (one its terms keep to the account's own use is declared as any such key is, "For your own <provider>
account"); its field's help asks for the narrowest key the
provider offers (Files.com's a Files Only key), and the comment says what the key reaches (Supabase's secret key
bypasses row-level security).

A self-hosted server is a host the person types, under the address guard, with no default host (Seafile, Pydio Cells). A
product with its own identify gets its own id on its company's sign-in server (`onedrive` beside `microsoft`,
`googledrive` and `googlecloudstorage` beside `google`), and two principals of one company are two ids (`bunnystream`
and `bunnystorage`). Every write is `kind: 'write'`, the sentence on what it does directly above it. Outside the row:
deletes, sharing, permissions, trash, change feeds, webhook management, and admin and team settings.

`ecommerce` declares reads only: a shop's or seller's products, orders and customers, and where its pages have them
locations, inventory levels, shipments, carriers, subscriptions, reviews and returns. No write is declared: nearly every
write in this category moves money or goods, tells a buyer something, or needs a scope that can also publish, reprice or
delete. A read that costs money or creates something is not a read: a rate quote that creates a shipment, a billed
tracker, a billed lookup. Every operation is a GET, a HEAD, a GraphQL query, or a POST its page names a read, and its
verb is `list`, `get` or `search`; a GraphQL read's text begins `query` (or `{`, the short form): the table refuses a
document that declares a fragment first.

An order, a shipment, a subscription, a return or a review holds ids, statuses, totals, currencies, line items, times
and the customer's id; it holds no buyer's name, email, phone or address. Those keys are declared only on
`customers.list` and `customers.get`, the comment above each saying it returns personal data and naming the provider's
gate where there is one (Shopify's protected customer data, Cafe24's privacy scope, Clover's per-field permissions). No
result key, anywhere, is a payment card or its parts, a PIN, the place of a sale, an IP address, or an access link or
token (a customer hash, a magic link, a session, a label, invoice, checkout, status-page, portal or QR URL, an order
key, a password or its hash). The table holds this for every entry whose first category is `ecommerce`: every
operation declares a `result`, an object or a list with no `'unknown'` in it, and each result key is read by its words
(split on `_`, `-` and a change of case, a plural read as its singular). A name, a nickname, a username, a city, a
region, a province, a state or a country is a contact only in or below a key naming a person (an order's `state` and a
product's `name` stay), a page's token (`nextPageToken`) is no access token, and the one link declared is a product's
own public page, on the product's record in a products read (Yotpo's `url`, WooCommerce's `permalink`), or the shop's
under `shop`. One key naming a checkout passes, and only where it holds a list's records: `checkoutForms`, Allegro's
own noun for its orders.

The narrowest read scopes are asked; a key that cannot be narrowed is declared for reads, its help saying all it can
do. Both sign-ins where both are documented, OAuth 2 first; a gated OAuth 2 is declared with its gate named; OAuth 2
begun by the provider's install is not declared; a password sign-in never is. A store's host is a typed field
(`{shop}.myshopify.com`) or, self-hosted, `https://{host}[:port][/prefix]` and the fixed path, its help naming who
cannot connect.

A webhook is declared only where a kind the engine has fits its page. A GraphQL answer's `errors` beside `data` is a
failure (`errors.failed`), and Shopify's 200 `THROTTLED` an error rule (`rate_limited`).

`ecommerce` is the first category of its entries; `square` holds it second, for its orders, locations and inventory
reads, which follow these rules.

**Result shapes.** A record declares, when the docs name them, its id, its title or name, its state, its parent's id,
its web URL and its created and updated times: at most eight keys, nested at most two objects deep below the record
(JSON:API's `attributes` counts as one). A key is required only when the docs explicitly mark it required (a
`required` list, words saying so, a non-null `!` in a published GraphQL schema), or it is the record's id; a
non-nullable type or an example value is not enough. Every other key ends in `?`; the envelope a list is read from stays
required. A paged operation's `result` declares only the envelope down to its records: the walk reads its paging
shape's paths from the answer itself, and nothing reads another key. A type the docs do not state, a polymorphic value (rich text, custom fields) and a map keyed by ids
are `'unknown'`, and so are an event's recurrence rules and attendees and a message's or an event's body; an event's
start and end keep the page's shape (an object of `dateTime` and `timeZone` stays that object). A `get`, `create` and
`update` declare the same record as the list's element. An answer the docs show
only as an acknowledgement, or not at all, has no `result`. Parameters: path ids; on a list, the one filter that scopes
it to its container and the page size; on a write, the body fields the docs mark required and the record fields they
say are writable; `required` and `enum` only where the docs say so, a parameter their prose calls required included.
A header the page requires on one operation is a required `header` parameter (PagerDuty's `From`). `http.headers` holds
the value most declared operations share; an operation whose page fixes another ("Must be set to …") declares it as a
required `header` parameter whose type is that value (Cal.com's `cal-api-version`).
A send that needs a raw RFC 5322 message is declared with only the plain fields its page lets it take; one whose page
requires a `multipart/form-data` body declares `multipart`.
When a page states that at least one of several equal inputs is required to find or create one record (in a sentence, a
schema's "one of", or an error documented for a call with none), none is `required`: the operation declares the
page's sets as `anyOf`, and the descriptions do not repeat them. A rule that reads two ways gives the sets of the
reading that refuses fewer calls. A page that only lists ways to identify a record declares no group, and its
descriptions do not claim one either. For a list, the filter that scopes it to its one container stays required; a
list whose page requires one of several equal filters, none of them its container, declares them as `anyOf`.

## The engine

The core functions keep their names and take an entry. `ProviderDefinition`, `./providers`, `OAuthConnect`,
`DirectConnect` and the module connect objects are gone.

| Area | Change |
|---|---|
| `catalogue` (new) | `defineProvider`, the entry types, the template and path helpers. |
| `http` (internal) | `createClient(entry, options)` reads `auth.send`, `http`, `errors`, `rateLimit` from the entry, and `classify` interprets the declared rules. `./http` is no longer a subpath: `client` is the public client. |
| `connect` | `startConnect(entry, …)` and `finishConnect(entry, …)` run any entry: a form or OAuth 2; an OAuth 2 start takes and returns the plain `values`, and its finish takes them back. The scopes are the entry's; `requireGranted` compares the grant with them and refuses a short one as `rejected` (`scope_missing`). Identify is generic. A failed identify revokes the fresh grant where the entry declares a revoke, unless `reusesGrant`. `finishConnect` returns `{ secret, values, account }`, typed from the entry. Its `fetch` is optional, defaulting as `client`'s. |
| `oauth`, `credentials` | Driven by the entry. `refreshGrant(entry, client, refreshToken, { values, redirectUri?, fetch? })`. `revokeGrant(entry, { accessToken?, refreshToken?, client?, values, appKey?, fetch?, signal? })` is the one revoke (`client` only for an RFC 7009 or a `client` revoke, or a request revoke whose headers name `{clientId}`); both take the connection's `values`, required for an entry with a plain field that is not optional, optional with only optional fields or saved keys, empty with neither: by RFC 7009, by request or signed by the client, as the entry declares; a 2xx, `invalid_grant`, a revoked grant and the entry's `goneErrors` are done, and an RFC 7009 revoke's 404 (a request or `client` revoke's 404 is a missing route, `not_found`); a `client` revoke counts `invalid_grant` only on a 400 or a 401 and a 2xx naming an RFC 6749 error as `request_failed`, and it and a request revoke read a 3xx, a 429 and a 5xx by their status and headers alone, before the body. |
| `paginate` | Unchanged. The walker for the declared shapes is built on it. |
| `webhooks` | `challengeAnswer(entry.webhook, request, secret)`, then `verifyWebhook(entry.webhook, request, secret)` and `deliveryId(entry.webhook, request)`, or `eventIds` for a delivery of many events. |
| `client` (new) | `client(entry, options)` takes the HTTP client's options (`token`, `values?`, `clientId?`, `appKey?`, `baseUrl?`, `headers?`, `minIntervalMs?`, `timeoutMs?`, `beforeRequest?`, `fetch?`; `clientId` required where the entry's sign-in is OAuth 2 and its headers name `{clientId}`, `appKey` where its templates name `{appKey}`) and returns the typed operations, plus `json`, `request` and `paginate` for raw calls. `token` is a string or a function that renews it; a missing or blank one is refused when a request needs it (`token_missing`). `fetch` is the global one by default, or `guardedFetch` for an entry whose host is typed. |
| `vault` | Unchanged. A connection's plain values are kept with it in the `ConnectionStore`. |
| `handler` (new) | `integrations(config)`: one Web handler for the OAuth 2 start and callback, the key and token connect, webhooks, and a person's connections listed and deleted, on the `ConnectionStore`, `Keys` and `KeySource` seams; `open` and `disconnect` for the app's own code. |

```ts
import { client } from '0-integrations/client';
import { signInWith } from '0-integrations/catalogue';
import { attio } from '0-integrations/catalogue/attio';

const api = client(signInWith(attio, 'key'), { token: process.env.ATTIO_KEY });
const self = await api.json('/self');                          // raw, authenticated, retried
// An entry that declares operations adds them, typed:
// for await (const issue of api.issues.list({ teamId }, { onSkipped: ids => log(ids) })) { … }
```

**Types.** `defineProvider` takes a `const` type parameter, so the client's methods, arguments, results and paging are
inferred from the literal. The entry types are hand-written TypeScript. A zod schema of the same shape lives in the
tests only and checks every entry.

**Modules.** A provider's hand-written module (`0-integrations/hubspot`) stays where the provider needs real code:
answer shapes with meaning, incremental reads, webhook parsing, a sign-in the provider hosts. It is built on its entry:
its client, its errors and its next cursors are the engine's.

**Packaging.** `"./catalogue/*"` is one wildcard export, so a new entry needs no `package.json` edit. A test compares
the rest of `exports` with the source tree. The build is `tsc`, then a short script that imports the compiled entries
and writes `dist/catalogue.json`.

## Testing

One table test, `src/catalogue/catalogue.test.ts`, runs over every entry in the folder:

1. **Shape.** The entry matches the schema. It holds no function. Every URL is https. It has one or two unique
   `categories` and an https `docs` page, as does each of its operations. Every placeholder names a
   declared field or saved value. Ids are unique and equal their file name. It survives a JSON round trip. No string
   holds `TODO`, what `pnpm new` leaves for each unknown.
2. **Replay**, when a recording sits beside it (`<id>.recording.json`, or `<id>.<part>.recording.json`): a `token`
   entry's token request and identify, with a good and a bad credential. The module kits run the first page, a walk to
   the end and a 429 on the same recordings, through modules that run on the entry. Paging, a 429, the OAuth exchange
   and revoke, and webhook samples join the table's replay with the first entry that has them and no module.
3. **Derived fake.** Every entry signs in on a fake derived from it: `fakeProvider(entry, { key, values })` (from
   `./testing`) answers identify, a `token` entry's token request, an OAuth 2 entry's token, refresh and revoke URLs,
   and each operation, as the app answers it or else from its `result` (a paged one over two pages), filling the base and the credential with the engine's own functions, and
   comparing a token request with the one the engine sends for the good key. Every sign-in of an entry that sends a
   request to sign in (an identify request, or a `token` sign-in's token request) signs in on it with a good key and is
   `rejected` with a bad one, and every OAuth 2 sign-in connects through its authorize URL with the code it gives (bound
   to the redirect URI, the scopes and the PKCE challenge) and is refused with a bad one (`rejected`, `invalid_grant`),
   with no recording.
4. **Module fake**, when the provider's module has one: its kit runs the same cases against the fake, so the fake is
   held to the recording.
5. **End to end.** `pnpm e2e` runs every entry, each sign-in on its own, through the handler mounted in a small
   reference app over real sockets on 127.0.0.1, against the fake derived from the entry: connect (an OAuth 2 sign-in
   through its authorize redirect, its state, its PKCE challenge and its callback, replayed and refused), seal and
   store the secret, identify, call every operation with the arguments its
   parameters require, refuse it with each fixed value changed, nothing sent, walk every paged list over two pages to
   its end, refresh on expiry before a first call where the sign-in has an operation to call, retry a 429 that states
   its wait on a first read where it has one, report a 429 on a first write after its one request, accept a webhook
   delivery signed as declared and hand its raw bytes to the app once, refuse it tampered, read a replay by its delivery
   id, answer a challenge, upload a file's bytes and download the same bytes back where it declares both, and revoke
   and delete the connection. It runs the built package by its
   own name, never `src/`. Every entry passes the end-to-end sweep; an entry
   it cannot run is a finding, listed with its reason in the sweep's own table, and a step a sign-in has nothing to run
   on is named in the sweep's output with its reason: never skipped in silence. The fake is derived from the entry it
   checks, so a fact that is wrong but agrees with itself (a path, a header, a paging key, a parameter's name) passes:
   only the provider's page, a recording or a live check settles a fact.

A recording is a real capture from a real account; a made-up one tests the code but leaves the entry `declared`. The
recorder (`src/record.test.ts`) records an entry with no module that sends a request to sign in, and refuses any other
that has no kit scenario. Each exchange keeps its method, URL, request body, status, `retry-after` and the entry's
declared wait headers, and from the answer only the paths the entry reads (an object or a list reached by one keeps
only its shell; at an error or condition path, only a provider code, a number or a boolean). The key, the plain values
and the tokens issued are swapped for the kit's stand-ins in the URL, the body and those headers; in the answers, they
and the account's id, name and saved values are swapped where they are a whole value. It refuses to write when a
sign-in was redirected, when a value is under 4 characters, when a real value is still in an exchange (searched before
the stand-ins go in, ignoring case, percent-decoded and with base64 runs decoded), and when the file fails the table
test's own replay check: the key signs in (to an account when the entry names an id) and the bad key is `rejected`,
each sending no more requests than the file holds. The module kits stay for what an entry cannot know, such as
incremental reads.

`pnpm check`, then `pnpm e2e` and `pnpm consumer`, are the gate; only the consumer's install may fetch from the
registry, what the local store lacks.

## What an app developer learns

Two concepts: an **entry** (a provider) and a **connection** (one account's secret and plain values, which the app
keeps). Sign-in is the handler's two routes, or `startConnect` and `finishConnect` under it; calls go through `open`,
or `client`. OAuth app credentials are arguments,
never a stored "integration" object.

## Order of work

Each step leaves `pnpm check` green and the package releasable.

**Stage A: the foundation.** Steps 1 to 4 add the catalogue beside today's API. From step 5 on, each old call is
removed in the step that replaces it; nothing is kept for 0.12 callers.

1. Shared internals and safe cleanups: one detail sanitiser, one `Retry-After` reader (it accepts fractions of a
   second, as the tests send), shared answer helpers.
2. The entry types, `defineProvider`, and the three helpers: template, path and condition.
3. The 17 entries, and the interpreters of the declared error, rate-limit and body-wait rules. Today's `./providers`
   is derived from the entries for this step only.
4. `catalogue.json`, the wildcard export and the exports test.
5. HTTP calls run on entries; the modules' own error readers give way to the declared rules.
6. Generic identify. Microsoft's identity is data, so no hook is needed.
7. OAuth, credentials and webhooks read entries; one revoke; `deliveryId`.
8. Entry-driven connect. `OAuthConnect`, `DirectConnect`, the module connect objects, then `./providers` go.
9. The paging walker; modules read their next cursors through their entries.
10. Recordings beside their entries, and the table test's replay of identify.
11. Declared operations and the inferred client; `./http` becomes internal.
12. Release with a migration list (0.13.0 was never published; it first shipped in 0.14.0).

**Stage B: expansion. Done.** Four pull requests. Each item arrived with a first provider that needs it, an entry citing
its docs, and engine tests as proof:

1. **Where a call can go. Done.** Keys in the query (SerpApi); field choices and defaults, and a base filled from a
   value with a host pattern (Intercom); a guarded `fetch` that refuses private addresses, for a host the person types
   (GitLab); retry of 5xx and network failures on reads, with jitter (Microsoft, Google).
2. **How a token is obtained. Done.** JSON token bodies, a second base for identify, a path segment and a saved value in
   the base (Jira); a separate refresh URL (Figma); one declared token request for client credentials and session
   sign-ins (Zoom, Metabase); a templated token URL (PayPal, Metabase).
3. **More webhook schemes. Done.** Timestamped `t=,v1=` headers (Stripe), SHA-1 (Intercom), Ed25519 and a header value
   template (Discord, Trello), shared tokens (Google), Standard Webhooks (GitLab), and a challenge handshake (Slack,
   Discord).
4. **The kit. Done.** A fake derived from any entry (`fakeProvider`), the recorder for an entry with no module, a
   scaffolder (`pnpm new <id>`, one key skeleton whose every unknown is `TODO`, which the table test refuses) and a
   five-step guide to adding a provider (`CONTRIBUTING.md`).

Arriving later, each when a provider needs it: token paths and a default expiry in the OAuth code flow; a nested `token` request body and an `expiresIn` path; a revoke for the `token` kind;
placeholders in `bases`; `{ value, title }` choices; retry of writes with an `Idempotency-Key`; second challenge shapes; webhook schemes that are code
(Twilio, HubSpot v3, PayPal, SendGrid); a recorder for webhooks and the OAuth exchange.

Cut from Stage B: a DNS pre-check for an app's own `fetch` (the guarded fetch is the default instead); typed arguments
and paging in the derived fake (an operation's function sees the raw request and answers each page itself); a
skeleton per sign-in kind (one key skeleton; the guide says how to change `auth`).

OAuth 1, JWT and service-account sign-in wait for the first provider that needs them; every other mechanism, multipart
bodies included, waits for three providers.

## Invariants this phase keeps

- No published `.d.ts` names zod.
- Errors carry no provider body and no secret. The six error codes and their status mapping stay.
- A credential never leaves its provider's origin: manual redirects, same origin, at most five hops; a download's
  redirect to another origin is followed carrying nothing the call set.
- Retries only where safe: reads, never with a caller's `signal`, waits capped.
- Refresh under a lock, re-read inside it, saved by compare-and-swap; the old refresh token is kept when none returns.
- The vault's formats and its key handling.
- Answers are parsed and undeclared keys are dropped; a download's bytes are handed over unread. One bad list entry is
  skipped and reported, never failing a page.
- Webhooks: raw bytes, constant-time compare, timestamp tolerance, a capped body.
- Every endpoint is https. Fixtures hold no real person's data.
- ESM only, Node 22 or later, three runtime dependencies pinned exactly.

## Left to the builder

- Whether a module's simplest calls move onto declared operations in this phase or stay hand-written.
- The names of internal helpers.
