# `oauth`

`oauth` builds consent URLs with `authorizeUrl(entry, …)` and handles `exchangeCode`, `refreshGrant` and `revokeGrant`
on `oauth4webapi`, each driven by a catalogue entry whose sign-in is OAuth 2. `pkcePair` supplies PKCE where the entry
uses it. The app owns the state nonce. The scopes asked are joined by the entry's `scopeSeparator` (a space by
default); none asked sends no `scope` parameter. `exchangeCode` returns only the token-answer fields the entry reads
(`identify`, `save`, and `scope` when every scope must be granted), never the rest. An exchange's and a refresh's
2xx answer is read as RFC 6749 §5.1 reads it: no `token_type` is Bearer, an `id_token` is ignored (the engine asks no
`openid`), a `null` scope is none (granted as asked) and a list of strings is those scopes. A code exchange the server
refuses is classified as a `token` sign-in's first request is (no grant existed): a 400, 401 or 403, and a 200 the
entry's `failed` marks, are `rejected`, their detail the answer's `error` only when that is one of RFC 6749's codes; any
other answer is classified as a call's is (a 404 `not_found`, a 429 `rate_limited` with its wait, a 408 or 5xx
`unavailable`, the rest `request_failed`), never `GrantRevoked`, which means a grant that existed (a refresh, a call).
A refresh and an RFC 7009 revoke answered 429 are `rate_limited` with the answer's wait (its `Retry-After`, the header
the entry's `retry.wait` names, or a `rateLimit.when` rule's that holds on the headers), and a 5xx `unavailable` with
its wait, whatever the body says, which is never read; neither is retried.
An exchange answer whose body breaks while it is read, refused or a 200, is `unavailable`. A refusal is read from its
body even beside a `WWW-Authenticate` challenge, as Doorkeeper sends on every error. An entry's `authorizeParams` never
replace a parameter the engine sends (`client_id`, `scope`, `redirect_uri`, `state`, `code_challenge`,
`code_challenge_method`), and its `exchangeParams` (Shopify's `expiring: '1'`) go on the code exchange alone, beside the
engine's own: one naming a value the engine sends, in any letter case, holding anything but letters, digits, `_`,
`.` and `-` in its name, or whose value is not a string, and `exchangeParams` that are no plain object (an array, a
`Map`), are `exchange_param_refused: <entry id>` before the code or a secret is read and before anything is sent.
Each read of the declaration is validated before it is used, and the exchange sends its own read. The client's
secret, the code and the verifier are each read once, so the value checked is the value sent and redacted.

Every OAuth 2 URL (authorize, token, refresh, an RFC 7009 revoke) is filled from the plain fields in `values` (the
refresh URL also from a host the token answer named, below) and checked as a base is, and a URL that names a value not
given is `template_missing` before anything is sent. Each function types `values` by the entry, as `startConnect` and
`finishConnect` do. `authorizeUrl(entry, { …, values })`
and `exchangeCode(entry, client, { …, values })` take the plain fields, since nothing is saved before the exchange;
`refreshGrant(entry, client, refreshToken, { values, redirectUri?, fetch? })`, `revokeGrant(entry, { …, values })` and `tokenSource`
take the connection's `values` as `finishConnect` returned them, plain and saved. `values` is required when the entry
declares a plain field that is not `optional`; optional when it declares only optional fields or `save` keys (for the
three that take a connection's values) or when the entry is typed `Entry`; and otherwise empty, so a connection's own
empty `values` may be handed back. A key the
entry does not declare is a compile error. A wrapper generic over the entry is typed as one over `startConnect` is: it
takes `Entry` and `Values` and passes the app's redirect URI on every refresh, as in `(entry: Entry, values: Values) =>
refreshGrant(entry, client, refreshToken, { values, redirectUri })`. An entry that repeats it (`repeat:
['redirect_uri']`) needs it, and the type of `Entry` cannot say so; an entry that does not ignores it. The values are
checked at run time. An entry whose OAuth 2 URLs, base or
`http.bases` mix a typed host with another host is refused with `TypeError('host_split: <entry id>')` before anything
is built or sent, unless one plain field fills every typed host under the domain `http.host` names (never `*`), no host
the token answer names stands beside it, and no token a host that is not typed issues, at the token URL or the refresh
URL, reaches a typed one: Kustomer (user)'s two hosts typed from one value, and Lightspeed Retail (X-Series)'s typed
token host beside its fixed authorize host. A host chosen from a field's
`choices` (Intercom's `appHost`, its authorize host per region) is no typed host and may sit beside fixed URLs; a
refresh and a revoke read it wherever an OAuth 2 URL names it (every OAuth 2 URL is filled, the authorize URL too), so Intercom's
`refreshGrant` and `revokeGrant` take `values: { appHost }`; wherever such a value fills a URL, one that is not exactly
one of the choices is `base_host_refused` before the client secret or a token is read (Intercom declares no revoke: its
`revokeGrant` sends nothing). Such a chosen host may also stand beside the API host the token answer names: Zoho Books'
`accountsHost` fills its token URL (its consent is on accounts.zoho.com), and its `apiDomain`, read from the token
answer, its base; a refresh takes `values: { accountsHost, apiDomain }` and posts to the kept data centre. An entry's
`send` (`Zoho-oauthtoken {token}`, or Basic) is how a call and a request revoke carry the access token; the exchange, a
refresh and an RFC 7009 revoke never carry it. `exchangeCode`, `refreshGrant` and
`revokeGrant` default `fetch` to `guardedFetch` for an entry whose host is typed, else the global one. The exchange, a
refresh and an RFC 7009 revoke never follow a redirect (a 3xx is `request_failed`); a revoke by request is an ordinary
call, which follows a redirect only on the same origin, never to another host. A `client` revoke (GitHub's
`DELETE /applications/{clientId}/token`, Basic, the access token in a JSON body) is one request the app's client signs:
its templates name `{token}` (the grant's token its `token` names; a list, `['refresh', 'access']`, is read as an RFC 7009
revoke's is, the first kind the grant holds), `{clientId}`, `{clientSecret}` and the plain fields; `basic` sends two of
them by HTTP Basic as given, and `clientAuth: 'basic'` the client's id and secret, each form-encoded first (RFC 6749
section 2.3.1, Buffer's, Lever's, ShipBob's, Factorial's and Trello's), as the token requests' `'basic'` does; `{clientId}` is one encoded segment
of its URL (as of an authorize URL's path: Checkr's `/authorize/{clientId}`, filled from `authorizeUrl`'s `clientId`), it is sent once with the entry's `http.headers` and never redirected, and no error detail holds the secret,
the token or the client's Basic value, raw or form-encoded, whether it is sent or not; `revokeGrant` needs `client` for
it.

`refreshGrant` posts to the entry's `refreshUrl` when it names one (Figma), else to `tokenUrl`; an entry whose
`repeat` names `'redirect_uri'` needs the app's `redirectUri`, the one the connection was made with (another is
answered `invalid_grant`, a `GrantRevoked`), and one that names `'scope'` sends the scopes the consent asked; a refresh answer
without a `refresh_token` keeps the one sent. The refresh URL alone may be on the host the token answer named (Wrike's
data centre, `https://{host}/oauth2/token`, the base's whole host): it is filled from the connection's kept `values`
and checked against the entry's pattern as the base is when the refresh is sent, before the refresh token is, and a
refresh answer's host is never read. The engine cannot verify that a kept value is the one the token answer named (it
keeps no state): an app passes back the `values` it stored with the grant, unchanged. The other OAuth 2
URLs never name one, since no token answer exists before them (`template_missing`). With `json: true` (Atlassian) the exchange, the refresh and an RFC 7009
revoke send their parameters as one JSON object (`content-type: application/json`); Basic client authentication stays a
header.

The client sends its id and secret in the body unless the entry's `clientAuth` says otherwise: `'basic'` sends them by
HTTP Basic on every request, each form-encoded first (RFC 6749 section 2.3.1), and `'basicRaw'` sends them by HTTP
Basic as given (Remote's). Under `'basicRaw'` a client id holding `:` is refused before the client secret is read
(`TypeError('client_id_invalid: <entry id>')`): Basic splits the user from the password at the first colon. An id or
a secret holding a lone surrogate, which UTF-8 cannot carry, is `header_value_invalid`, and an empty secret
`template_missing`, before anything is sent, where `'basic'` refuses them too. No error
detail echoes the secret or its Basic value, raw or encoded, whichever a request sent.

`clientAuth: 'none'` is a public client (Firecrawl's): the exchange, the refresh and an RFC 7009 revoke send its
`client_id` in the body and no secret, even one an untyped caller passes. The app obtains its `client_id` itself (Dynamic
Client Registration, or the URL of a client ID metadata document); nothing here registers one. Each function types its
client by the entry, `OAuthClient<typeof firecrawl>` being `{ clientId }`, so a typed caller is never asked for a secret
(one passed anyway is not sent), and a confidential entry's client must have one (`OAuthClient` alone, for an entry
typed `Entry`, has one too). A public client needs PKCE: an entry that declares `'none'` beside `pkce: false` is refused
before anything is built or sent, a revoke by request included (`TypeError('pkce_required: <entry id>')`).

`revokeGrant(entry, { accessToken?, refreshToken?, client?, values, fetch?, signal? })` is the one revoke: an RFC 7009 revoke of the
first token the entry's `revoke.token` names (it needs `client`, else `oauth_client_required`), or the entry's
`revoke.request` sent with the access token, to the `http.bases` entry its `base` names, if any. A 2xx,
`invalid_grant`, a revoked code and the entry's `goneErrors` are done, and so is an RFC 7009 revoke's 404, an entry
with no `revoke` or a grant without the token it names once its URLs pass: the revoke's URLs (an RFC 7009 revoke's, a
request revoke's base) are filled from `values` and checked before a token is read, so one given no token is
`template_missing`, `base_value_invalid` or `base_host_refused` when its `values` are missing or refused. A request revoke's answer is read as any JSON call's: its 404
is `not_found` (a missing route, not a gone token), an empty 2xx (Zendesk's, Kustomer's and Zettle's 204 No Content) is
done, and any other 2xx without JSON is `invalid_response`; a 3xx it does not
follow, a 429 and a 5xx are read by their status alone, before the body, as a `client` revoke's are. A `client` revoke
counts `invalid_grant` (its `error` or the entry's own code) as done only on a 400 or a 401, and a 2xx naming an RFC
6749 error is `request_failed` with that code, never done, whatever the entry's `errors` rules make of it. A `signal`
ends every request the revoke sends, as `unavailable`; a request revoke's call carries it, so, as any call with a
caller's signal, it is sent once and never again after a wait (`disconnect` passes its 10-second budget this way).

## A `token` entry: `tokenSource`

A `token` entry (Zoom's Server-to-Server OAuth) turns what the person entered into a short-lived token with one declared
request. `tokenSource(entry, { secret, values, appKey?, fetch? })` is the token function `client()` takes for it (`appKey`
where the entry names `{appKey}`, as `client` and `revokeGrant` take it too):

```ts
import { zoom } from '0-integrations/catalogue/zoom';
import { client } from '0-integrations/client';
import { tokenSource } from '0-integrations/oauth';

// One source per connection, built outside any request handler and kept for the process's life.
const api = client(zoom, { token: tokenSource(zoom, { secret, values }), values });

export async function handler() {
  return api.json('/users/me'); // every request reuses the kept token
}
```

Build one source per connection and keep it for the process's life: a new source requests a new token (for Metabase,
a new session; each process signs in its own). Building it reads `values` once and checks them against the entry, as
`client()` does: a refusal (a value the entry does not declare, hosts that split) is thrown there, before any request.

`secret` is the entry's secret field by name (`{ clientSecret }`), `values` the plain ones (`{ accountId, clientId }`):
pass the connection's, as `finishConnect` returned them, since neither `tokenSource` nor `client` applies a field's
`default` (PayPal's `apiHost`).
The source requests a token on its first call. It renews nothing by itself: the first call that comes within 60
seconds of the answer's `expires_in` running out, or after it, requests a new token (an answer with no positive
`expires_in` keeps it until it is refused; a caller that requested a token, or joined that request, gets it however
short its life). Concurrent calls share one request; a failed request is not kept, so the next
call tries again. When the API refuses the token with a 401, the client passes it back and the source requests a new
one. A client asks its source when it first needs a token and again only after a refused call, so a client kept for
hours renews on the first 401 (the call is sent once more), and a client built per job, asking within 60 seconds of the
expiry, gets a new token before it calls.

The request posts the entry's body as a form (or as one JSON object with `json: true`), with Basic client
authentication when the entry says `basic`, and the entry's `http.headers`. Its URL is filled by the base's rule: a host
from a field (PayPal's `'https://{apiHost}/v1/oauth2/token'`) must match `http.host`, and a typed host (Metabase's,
`http.host: '*'`) is sent through `guardedFetch` unless the app passes its own `fetch`, which still never reaches an
address literal the guard blocks. It is sent once: never retried, since it is no read of the provider's API, and never
redirected (a 3xx is `request_failed`). A 400, 401 or 403 is `rejected`, its detail the answer's `error` when that is
one of RFC 6749's codes (`invalid_client`, `invalid_grant`, …), else none; a 2xx without a non-empty token is
`invalid_response` (`missing_fields`); any other answer is classified as usual. No detail holds a secret field, a body
value filled from one, or the Basic value sent. A template naming a value that is missing or blank is
`TypeError('template_missing: <entry id> {<name>}')` before anything is sent. The token lives in the process; the vault
keeps only the long-lived secret fields.
