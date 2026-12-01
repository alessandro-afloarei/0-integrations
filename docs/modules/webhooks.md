# `webhooks`

`webhooks` verifies HMAC, Ed25519 and RSA signatures, shared tokens, HTTP Basic credentials and Standard Webhooks with
`verifyWebhook(entry.webhook, request, secret)` over the exact raw body bytes, and answers URL challenges with
`challengeAnswer` ([below](#receiving-a-delivery)). Use `readCappedBody(request, maxBytes)` before verification: it gives
the raw bytes, or null past `maxBytes`, starting the stream's cancel without waiting on it. `rawBody` is a `Uint8Array`
(a `Buffer` is one): in TypeScript, `new Uint8Array(await request.arrayBuffer())`. At run time, as an app in JavaScript
may pass them, an `ArrayBuffer` and a string (read as UTF-8) are read too. The body is copied into memory of its own as
the call begins, so a buffer the app shares and rewrites later changes nothing checked; memory another thread may change
(a `SharedArrayBuffer`, or a view over one) and anything else is `false`, null for `challengeAnswer` and `eventIds`,
and null for `deliveryId` where it reads the body: a delivery id declared from a header is answered from the header,
the body unread.
`deliveryId(entry.webhook, request)` reads what the entry declares an app dedupes on: a header, or body paths joined
with `:`, null when one is missing or is no id (a body id is a non-empty string, or a non-negative safe integer as its
digits: a number past 2^53 would round into another event's). A delivery that holds a list of events declares `deliveryId.each` (the list's path,
or `true` when the body is the list: EmailOctopus's `{ each: true, body: ['id'] }`), and `eventIds(entry.webhook,
request)` gives each event's id in the list's order, null for an event without one (null when the list is missing or
no list); `deliveryId` is then null, and the app dedupes event by event. A catalogue entry on a signed scheme (`hmac`, `ed25519`, `publicKey`) declares a body path,
never a header (the table refuses a header id there): its signature covers no header, so a replay could rename one.
Read it only after `verifyWebhook` accepted the request: a
body id such as Stripe's event `id` is no secret, so deduplicating before verifying lets a forged post that copies it
suppress the real delivery.
Routing, replay protection, dedupe and the inbox remain in the app, unless it mounts the [handler](handler.md), which
routes, verifies and dedupes each delivery before handing it to the app.

An entry's `webhook` declares the scheme: the header, what is signed, SHA-256 or SHA-1 (`hash: 'sha1'`, Intercom), and
for a header of `name=value` pieces such as Stripe's `t=…,v1=…` the piece that holds a signature (`part`) and the one
that holds the timestamp (`timestamp: { part }`). Any `v1` may match, so Stripe's rolling secrets pass, and other pieces
are ignored. The pieces are split on `between`: `,` by default, a space for Orb's `v1=… v1=…` during a secret rotation,
`;` for Paddle's `ts=…;h1=…`. With `between` and no `part`, every piece is a signature (a comma-separated list of
digests), trimmed of spaces and tabs. A header sent as several lines is read as the platform joins them, with `, `; with
another separator only what that separator splits is compared. A timestamp outside its tolerance (five minutes by
default) and a signature header over 8 KiB are
`false`. `{timestamp}` is signed exactly when a timestamp is declared, and `{body}` is always signed: the catalogue's
table test refuses an entry that breaks either, and `verifyWebhook` is `false` for an app's own declaration whose
`signed` lacks `{body}`, or lacks `{timestamp}` beside a declared timestamp. A timestamp is epoch seconds unless its
`unit` says `epochMs` (whole milliseconds), `iso8601` (an instant with its zone, as Zendesk's
`2021-03-25T05:09:27Z`, read as a `Wait` reads one) or, on a header, `httpDate` (`Thu, 04 Jan 2024 18:05:25 GMT`, read as
`Retry-After` reads one); a value in another unit, a date alone or an instant with no zone
is `false`, and so are epoch digits that begin with `0` (other than `0` itself) or run past 15; the header's text as
sent is what is signed. Zendesk states no window, so the five minutes apply.
Where a page signs a timestamp and asks no check of it (Qonto's and Dixa's `t`), the entry declares
`timestamp: { part: 't', unchecked: true }`: the timestamp is signed as sent and its age never compared, so a delivery
of any age verifies; a missing one, or one that is not epoch digits, is `false`. Only `deliveryId` tells a replay apart
there (Dixa's `event_id`; Qonto names none).

Where the page puts the time inside the signed body and asks a check of it (Toggl Track's `timestamp`, renewed on each
retry, "some margin of a minute"), the entry declares `timestamp: { path: 'timestamp', unit: 'iso8601',
toleranceSeconds: 60 }`: after the signature matches, the body is parsed as the app's own `JSON.parse` reads it and the
value at that path is checked like any timestamp, a JSON number for epoch seconds or `epochMs`, a string for `iso8601`;
anything else is `false`. `{timestamp}` is then not in `signed`, and a body time is never `unchecked`. `fakeDelivery`
writes its `at` there before it signs the body.

`secret: 'base64'` or `'hex'` keys the HMAC with the secret's decoding instead of its text: pass the secret as the
provider gives it, never decoded. The decoding is strict: base64 must encode back to exactly the secret (the `+` and `/`
alphabet, no whitespace; its `=` padding may be left out), and hex must be pairs of hex digits, in either case. A
secret that does not decode exactly, or whose key is only zero bytes (HMAC pads a key with zeros, so that key is the
empty one anyone can sign with), is `false`, never read another way. Airtable passes the webhook's `macSecretBase64`
(base64), Chatwork the webhook's token (base64), Close the subscription's `signature_key` (hex).

Close signs `close-sig-timestamp` and the body, asks no check of the timestamp, and retries a failed delivery for up
to 72 hours, so the entry declares it `unchecked`: a retry verifies whatever its timestamp, and so does a replay of the
same bytes. Close signs the timestamp directly before the body, so a body that begins with a digit is `false`: the
timestamp is digits only, and the two cannot trade bytes. Where a separator stands between them (Qonto's `.`), nothing
can trade. Any other place with only digits between an unchecked timestamp and the body, the URL or the method
(`{body}{timestamp}`, `{body}0{timestamp}`, `{timestamp}0{body}`, `{url}{timestamp}`) is `false`, and so is the URL or
the method after the body with only digits between (`{timestamp}{body}{url}`, where an empty body puts the URL directly
after the timestamp), since what comes with the request could trade bytes with it. Beside any timestamp, checked or
not, one of them on each of its sides is `false` (`{url}.{timestamp}.{body}`, `{url}{timestamp}{body}`): bytes could
move across the timestamp and still read as a time inside the window. Beside a checked timestamp `{body}{timestamp}` stands: epoch digits never begin with `0`, so a digit moved across the
boundary moves the time far outside the window, and an ISO 8601 value that gains or loses a byte at its start is no
instant.
Close names no delivery id, so nothing here tells a replay apart: read what you missed, or need to check, from Close's
event log, which keeps events for 30 days.

`kind: 'ed25519'` (Discord) checks a hex Ed25519 signature of the filled `signed` (`'{timestamp}{body}'`) against the
provider's public key, passed as `secret` in 64 hex characters, as the provider's dashboard shows it. A signature that is
not 128 hex characters, a key that is not 64, a key that is no Ed25519 point and a wrong signature are all `false`; the
timestamp rule is the same as `hmac`'s. Discord asks for a `401` when the check fails.

`kind: 'publicKey'` (Lexware Office, Freshchat, ShipStation) checks a base64 RSA signature (PKCS #1 v1.5) of the filled `signed` with SHA-256 or
SHA-512, as the entry's `algorithm` says, never as the delivery says. Pass the provider's public key as `secret`, SPKI as
PEM (`-----BEGIN PUBLIC KEY-----`), as you copy it from the provider's page or the account's settings. An entry with
`keyId` names the request header that picks the key: pass the provider's key set (a JSON Web Key Set, `{ "keys": [...] }`)
as you last fetched it from the URL the entry's comment names, and the key is the one RSA key whose `kid` equals that
header. The library fetches no key, ever: fetch the set from that fixed URL yourself, keep it, and fetch it again when a
delivery names a key you do not hold (with a cooldown, since anyone can send a delivery naming a new key). A key that is
not RSA (EC, Ed25519, RSA-PSS), is shorter than 2048 bits, or is no public key (a private key, a certificate, a JSON Web
Key holding `d`: Node would read a public key out of each, the library does not), a key id that matches no key or two,
and a signature that is not strict base64 (the `+` and `/` alphabet with its `=` padding) are all `false`. A file that
begins `-----BEGIN RSA PUBLIC KEY-----` is PKCS #1 and is refused: convert it to SPKI first
(`openssl rsa -RSAPublicKey_in -in key.pem -pubout`). When a provider with one key changes it, pass the new key: the
library fetches none and remembers none. Lexware Office signs the body alone and sends no timestamp header and no id
(its body's `eventDate` no page asks to check), so a replay of the same bytes verifies: dedupe on what the body holds,
if it holds anything that tells events apart.

Slack's entry signs `v0:{timestamp}:{body}` with the app's signing secret: `X-Slack-Signature: v0=<hex>` and an
`X-Slack-Request-Timestamp` within five minutes.

`kind: 'token'` (Google Calendar push) signs nothing: the header (`x-goog-channel-token`) must equal the secret, the
channel `token` the app set when it opened the channel. The two are compared as SHA-256 digests, so their lengths leak
nothing; a missing header is `false`.

`kind: 'standard'` follows [Standard Webhooks](https://www.standardwebhooks.com/) (GitLab's signing token). It reads
`webhook-id`, `webhook-timestamp` (seconds, five minutes of tolerance) and `webhook-signature`, a space-separated list of
`v1,<base64>` of which any may match (other versions are ignored), over `<webhook-id>.<webhook-timestamp>.<raw body>`.
The secret is the base64 key, with or without its `whsec_` prefix, decoded as strictly as `secret: 'base64'` (padding
optional); one that decodes loosely, or whose key is only zero bytes, is `false`, as is an empty secret of any HMAC
scheme. GitLab's entry declares `webhook-id`, the same across retries, as its delivery id. A GitLab hook set up with
only the older secret token (`X-Gitlab-Token`) sends no signature, and this entry refuses it. An id
holding a `.` is `false`: the specification says the message id must "not be allowed to include any `.`", since the
signed content joins id, timestamp and body with dots (GitLab's ids are UUIDs).

A request with no `webhook-signature` is read under Svix's names instead, `svix-id`, `svix-timestamp` and
`svix-signature`: Svix, the reference implementation, sends these, as AgentMail's, Resend's and Fellow's webhooks do.
One set is read whole. A `standard` entry that dedupes on a header reads only that header's set and is `false` for the
other (a header that is neither `webhook-id` nor `svix-id` accepts nothing), so on every request it accepts the id
header it dedupes on is the one the signature covers: a delivery renamed to the other set's names cannot replay without
its id, or with a fresh one. An entry that dedupes on the body, or on nothing, reads either set. AgentMail's entry
declares the body's `event_id` as its delivery id: its `svix-id` differs between webhooks registered for the
organization, a pod and an inbox, and `event_id` does not.

`kind: 'basic'` (Mailjet, Pipedrive, Postmark) signs nothing: the app gives the provider a user and password, in the URL
it registers (`https://user:password@…`) or in fields of their own (Pipedrive's `http_auth_user` and
`http_auth_password`), and the provider sends them as HTTP Basic. Pass `user:password` as the secret. Where they sit in
a URL, use a user and password of letters, digits, `-` and `_`: no page says how a reserved character there is escaped.
The request passes when `authorization` is `Basic` (in any case), one space and exactly the base64 of the secret's UTF-8
bytes, compared as SHA-256 digests as `token` is; the password runs from the first `:`. A secret with no `:` or an
empty password, a missing header, two spaces, base64 without its `=` padding and the credentials in clear are all
`false`.

[Breakcold](breakcold.md) declares a delivery id (its timestamp is `unchecked`, so the id is what tells a replay
apart), and Stripe's entry the event's `id`. [Fireflies](fireflies.md)
declares none (a resend after a meeting's notes change carries the same event and meeting id); its module parses the
event.

## Declaring a webhook

One declaration per kind, as the library's entries write them:

```ts
import type { Webhook } from '0-integrations/catalogue';

// `hmac` with a timestamp header, its age unchecked, deduped on the signed body's id (Breakcold)
const timestamped: Webhook = { kind: 'hmac', header: 'x-webhook-signature', signed: '{timestamp}.{body}', prefix: 'sha256=',
  timestamp: { header: 'x-webhook-timestamp', unchecked: true }, deliveryId: { body: ['eventId'] } };
// `hmac` with `part`: `t=…,v1=…` pieces in one header (Stripe)
const pieces: Webhook = { kind: 'hmac', header: 'stripe-signature', signed: '{timestamp}.{body}', part: 'v1',
  timestamp: { part: 't' }, deliveryId: { body: ['id'] } };
// `ed25519`: the secret is the provider's public key (Discord)
const signedWithKey: Webhook = { kind: 'ed25519', header: 'x-signature-ed25519', signed: '{timestamp}{body}',
  timestamp: { header: 'x-signature-timestamp' } };
// `publicKey`: the secret is the provider's RSA public key, SPKI as PEM (Lexware Office)
const signedWithRsa: Webhook = { kind: 'publicKey', header: 'x-lxo-signature', algorithm: 'rsa-sha512' };
// `publicKey` with `keyId`: the secret is the key set the app fetched (ShipStation)
const keySet: Webhook = { kind: 'publicKey', header: 'x-shipengine-rsa-sha256-signature', algorithm: 'rsa-sha256',
  signed: '{timestamp}.{body}', timestamp: { header: 'x-shipengine-timestamp', unit: 'iso8601' },
  keyId: 'x-shipengine-rsa-sha256-key-id', deliveryId: { body: ['data.event_id'] } };
// `token`: the header is the secret itself (Google Calendar push)
const sharedToken: Webhook = { kind: 'token', header: 'x-goog-channel-token' };
// `hmac` over an ISO 8601 timestamp header and the body, base64 (Zendesk)
const instant: Webhook = { kind: 'hmac', header: 'x-zendesk-webhook-signature', signed: '{timestamp}{body}', encoding: 'base64',
  timestamp: { header: 'x-zendesk-webhook-signature-timestamp', unit: 'iso8601' } };
// `hmac` keyed with the secret's hex decoding, over the timestamp header's text and the body, its age unchecked (Close)
const decoded: Webhook = { kind: 'hmac', header: 'close-sig-hash', signed: '{timestamp}{body}', secret: 'hex',
  timestamp: { header: 'close-sig-timestamp', unchecked: true } };
// `basic`: `authorization` holds HTTP Basic of the secret, `user:password` (Mailjet)
const credentials: Webhook = { kind: 'basic' };
// `standard`: Standard Webhooks fixes the headers and what is signed (GitLab)
const standard: Webhook = { kind: 'standard', deliveryId: { header: 'webhook-id' } };
// A `challenge` beside any kind: echo the body's `challenge` when its `type` is `url_verification` (Slack)
const challenged: Webhook = { kind: 'hmac', header: 'x-slack-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=',
  timestamp: { header: 'x-slack-request-timestamp' },
  challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } };
// A `challenge` read from a GET's query and answered as text, unsigned: the secret comes after it (Nylas)
const queried: Webhook = { kind: 'hmac', header: 'x-nylas-signature',
  challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } };
// A `challenge` read from a request header and answered as text, after the request verifies (Front)
const headed: Webhook = { kind: 'hmac', header: 'x-front-signature', signed: '{timestamp}:{body}', encoding: 'base64',
  timestamp: { header: 'x-front-request-timestamp', unit: 'epochMs' }, deliveryId: { body: ['payload.id'] },
  challenge: { when: { path: 'type', equals: 'sync' }, echo: { header: 'x-front-challenge' }, text: true } };
// `hmac` of the body alone, its time read from the signed body and checked within a minute (Toggl Track)
const bodyTime: Webhook = { kind: 'hmac', header: 'x-webhook-signature-256', prefix: 'sha256=',
  timestamp: { path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 } };
```

## Receiving a delivery

Answer a challenge first, then verify, then dedupe and handle. `challengeAnswer(entry.webhook, request, secret)`
answers a URL handshake the entry declares (`challenge`) and is null for every other request. It verifies the request
with `verifyWebhook` first, unless the entry marks the challenge `unsigned`: Slack's `url_verification` is answered
`{ "challenge": … }` and Discord's PING `{ "type": 1 }`, each a JSON `200`, only under a valid signature (Discord also
sends PINGs with invalid signatures, and expects the `401`). Nylas' check is a `GET` with `?challenge=…`, sent before
Nylas makes the webhook's secret, so it is unsigned; it is answered with the value alone, as
`text/plain; charset=utf-8` with `x-content-type-options: nosniff` and its `content-length`: Nylas refuses an answer
sent with chunked encoding, so keep that header when your server sends the `Response`. Front's validation request,
sent when the app saves its webhook's URL, is signed like a delivery (a millisecond timestamp) with a body whose `type`
is `sync`; it is answered with its `x-front-challenge` header's value alone, as text.

A challenge read from the body is answered only where its `when` holds; one read from a query parameter only on a
request with an empty body (a delivery to a URL holding the parameter is an event, verified as one), and one read from
a header on any request, where its `when` holds or, with none, wherever the value is present, and both only as text
(`text: true`). The value comes from
whoever sent the request, so it is answered only when it is 1 to 512 printable ASCII characters with no space, `<` or
`>` (in a JSON answer, a finite number too): never markup, never a header. The answer copies nothing else of the
request, changes nothing and holds nothing secret; anyone may receive one for an unsigned challenge. Verify every
request it does not answer.

```ts
import type { Webhook } from '0-integrations/catalogue';
import { challengeAnswer, deliveryId, readCappedBody, verifyWebhook } from '0-integrations/webhooks';

async function receive(webhook: Webhook, request: Request, secret: string,
  handle: (id: string | null, rawBody: Buffer) => Promise<Response>): Promise<Response> {
  const rawBody = await readCappedBody(request, 1024 * 1024);
  if (rawBody === null) return new Response(null, { status: 413 });
  const delivery = { method: request.method, url: request.url, headers: request.headers, rawBody };
  const answer = challengeAnswer(webhook, delivery, secret); // a handshake, verified unless the entry marks it unsigned
  if (answer !== null) return answer;
  if (!verifyWebhook(webhook, delivery, secret)) return new Response(null, { status: 401 }); // Discord requires a 401
  return handle(deliveryId(webhook, delivery), rawBody); // the app dedupes on the id, when the entry declares one
}
// receive(slack.webhook, request, signingSecret, …), receive(discord.webhook, request, publicKey, …),
// receive(lexware.webhook, request, publicKeyPem, …), or receive(nylas.webhook, request, webhookSecret, …)
```

To test the route, [`fakeDelivery`](testing.md#a-delivery-for-a-webhook-route) signs a delivery as the entry declares:

```ts
import { slack } from '0-integrations/catalogue/slack';
import { fakeDelivery } from '0-integrations/testing';

const { secret, request } = fakeDelivery(slack.webhook, { url: 'https://app.example.test/webhooks/slack', body: { type: 'event_callback' } });
const response = await receive(slack.webhook, request, secret, handle); // verified, so handled
```
