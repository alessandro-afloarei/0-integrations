# `webhooks`

`webhooks` verifies incoming webhook signatures over raw request bytes, extracts deduplication IDs, and answers URL verification challenges.

> If you mount [`handler`](handler.md), it routes, verifies, and deduplicates deliveries for you. Use `webhooks` directly when wiring your own endpoint.

## Exports

| Export | Purpose |
|---|---|
| `readCappedBody(request, maxBytes)` | Reads raw request bytes into a `Uint8Array`, returning `null` if over `maxBytes`. |
| `challengeAnswer(webhook, delivery, secret)` | Returns a `Response` for declared handshake challenges (verified unless `unsigned: true`), or `null`. A body `echo` is answered under its path's last key; with `hmac`, the answer also carries that key's hex HMAC-SHA256 of the value, keyed with the secret that verified the request. `secret` accepts `string` or `readonly string[]`. |
| `verifyWebhook(webhook, delivery, secret)` | Verifies signature and timestamp tolerance over raw bytes against one or more candidate secrets (`string \| readonly string[]` for zero-downtime rotation); returns `boolean`. |
| `deliveryId(webhook, delivery)` | Reads the declared delivery ID (`:`-joined body paths for signed schemes, or header for `standard`/unsigned), or `null`. **Call only after `verifyWebhook` succeeds.** |
| `eventIds(webhook, delivery)` | Returns per-event IDs in order for multi-event payloads declaring `deliveryId.each`, or `null`. |

`rawBody` is copied immediately (`SharedArrayBuffer` views return `false`/`null`).

## Supported schemes

| `kind` | Verification | Secret format | Examples |
|---|---|---|---|
| `hmac` | HMAC-SHA256 (or `hash: 'sha1'`) over `signed` template (`{body}`, optional `{timestamp}`) | Raw string, or `'base64'` / `'hex'` decoded | Stripe, Slack, Breakcold, Zendesk, Close, Paddle, Orb, Toggl |
| `ed25519` | Hex Ed25519 signature (128 hex chars) | 64-char hex public key | Discord |
| `publicKey` | Base64 RSA PKCS #1 v1.5 (`rsa-sha256` / `rsa-sha512`, ≥ 2048-bit) | SPKI PEM (`-----BEGIN PUBLIC KEY-----`), or JWKS JSON when `keyId` is set | Lexware Office, Freshchat, ShipStation |
| `jwt` | Pinned JWT / detached JWS (`hs256`, `rs256`, `es256`) with optional `prefix`, `detached: true \| 'raw'` (RFC 7515 base64url or RFC 7797 `b64: false` raw body), `issuer`, `bodyHash: { claim }`, `toleranceSeconds`, `keyId: true`, or body-as-JWT (omit `header`) | Shared secret (`hs256`), SPKI PEM, or JWKS JSON (`keyId: true`) | Netlify, Saleor, Wix |
| `standard` | [Standard Webhooks](https://www.standardwebhooks.com/) (`webhook-*` or `svix-*` headers) | Base64 key (with or without `whsec_`) | GitLab, Resend, AgentMail, Fellow |
| `token` | Constant-time SHA-256 comparison of one header | Shared token string | Google Calendar push |
| `basic` | HTTP Basic `authorization` header (`Basic <base64>`) | `user:password` | Mailjet, Pipedrive, Postmark |

### Key rules

- **Timestamps:** Checked within 5 minutes by default (`toleranceSeconds` overrides). Units: epoch seconds (default), `epochMs`, `iso8601`, or `httpDate`. Can also be verified from a signed JSON body path (`timestamp: { path }`). Set `unchecked: true` only when a provider signs a timestamp without enforcing a window (dedupe on `deliveryId` instead).
- **Multi-piece headers:** `part` + `between` (default `,`, or space / `;`) parses headers like Stripe's `t=...,v1=...` and matches any signature piece (supporting secret rotation).
- **No network fetching:** For `publicKey` or `jwt` with `keyId`, fetch and cache the provider's JWKS yourself and pass the JSON string as `secret`.
- **Replay & dedupe:** Always call `deliveryId`/`eventIds` **after** `verifyWebhook` passes so forged requests cannot suppress real deliveries. For `hmac`, `ed25519`, `publicKey`, and `jwt`, always derive `deliveryId` from the **signed body** (or decoded JWT payload for body-JWT schemes; never a separate header, which a replay could rename); only `standard` signs its own ID header (`webhook-id` / `svix-id`).

## Declaring a webhook

```ts
import type { Webhook } from '0-integrations/catalogue';

// `hmac` with unchecked timestamp header and body delivery ID (Breakcold)
const timestamped: Webhook = { kind: 'hmac', header: 'x-webhook-signature', signed: '{timestamp}.{body}', prefix: 'sha256=',
  timestamp: { header: 'x-webhook-timestamp', unchecked: true }, deliveryId: { body: ['eventId'] } };
// `hmac` with `t=…,v1=…` pieces (Stripe)
const pieces: Webhook = { kind: 'hmac', header: 'stripe-signature', signed: '{timestamp}.{body}', part: 'v1',
  timestamp: { part: 't' }, deliveryId: { body: ['id'] } };
// `ed25519` public key (Discord)
const signedWithKey: Webhook = { kind: 'ed25519', header: 'x-signature-ed25519', signed: '{timestamp}{body}',
  timestamp: { header: 'x-signature-timestamp' } };
// `publicKey` RSA SPKI PEM (Lexware Office)
const signedWithRsa: Webhook = { kind: 'publicKey', header: 'x-lxo-signature', algorithm: 'rsa-sha512' };
// `publicKey` with `keyId` JWKS (ShipStation)
const keySet: Webhook = { kind: 'publicKey', header: 'x-shipengine-rsa-sha256-signature', algorithm: 'rsa-sha256',
  signed: '{timestamp}.{body}', timestamp: { header: 'x-shipengine-timestamp', unit: 'iso8601' },
  keyId: 'x-shipengine-rsa-sha256-key-id', deliveryId: { body: ['data.event_id'] } };
// `token` shared header (Google Calendar push)
const sharedToken: Webhook = { kind: 'token', header: 'x-goog-channel-token' };
// `hmac` with ISO 8601 timestamp, base64 (Zendesk)
const instant: Webhook = { kind: 'hmac', header: 'x-zendesk-webhook-signature', signed: '{timestamp}{body}', encoding: 'base64',
  timestamp: { header: 'x-zendesk-webhook-signature-timestamp', unit: 'iso8601' } };
// `hmac` with hex-decoded secret (Close)
const decoded: Webhook = { kind: 'hmac', header: 'close-sig-hash', signed: '{timestamp}{body}', secret: 'hex',
  timestamp: { header: 'close-sig-timestamp', unchecked: true } };
// `basic` HTTP Basic (Mailjet)
const credentials: Webhook = { kind: 'basic' };
// `standard` Standard Webhooks (GitLab)
const standard: Webhook = { kind: 'standard', deliveryId: { header: 'webhook-id' } };
// Signed JSON challenge (Slack)
const challenged: Webhook = { kind: 'hmac', header: 'x-slack-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=',
  timestamp: { header: 'x-slack-request-timestamp' },
  challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' } };
// Signed JSON challenge answered with the value and its HMAC-SHA256 under the secret, hex (Zoom: `{ plainToken, encryptedToken }`)
const hashed: Webhook = { kind: 'hmac', header: 'x-zm-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=',
  timestamp: { header: 'x-zm-request-timestamp' },
  challenge: { when: { path: 'event', equals: 'endpoint.url_validation' }, echo: 'payload.plainToken', hmac: 'encryptedToken' } };
// Unsigned GET query challenge answered as plain text (Nylas)
const queried: Webhook = { kind: 'hmac', header: 'x-nylas-signature',
  challenge: { echo: { query: 'challenge' }, text: true, unsigned: true } };
// Signed header challenge answered as plain text (Front)
const headed: Webhook = { kind: 'hmac', header: 'x-front-signature', signed: '{timestamp}:{body}', encoding: 'base64',
  timestamp: { header: 'x-front-request-timestamp', unit: 'epochMs' }, deliveryId: { body: ['payload.id'] },
  challenge: { when: { path: 'type', equals: 'sync' }, echo: { header: 'x-front-challenge' }, text: true } };
// `hmac` with timestamp inside signed JSON body (Toggl Track)
const bodyTime: Webhook = { kind: 'hmac', header: 'x-webhook-signature-256', prefix: 'sha256=',
  timestamp: { path: 'timestamp', unit: 'iso8601', toleranceSeconds: 60 } };
// `jwt` HS256 with issuer and body SHA-256 claim (Netlify)
const jwtHs: Webhook = { kind: 'jwt', header: 'x-webhook-signature', algorithm: 'hs256', issuer: 'netlify', bodyHash: { claim: 'sha256' } };
// `jwt` RS256 RFC 7797 unencoded detached JWS with JWKS `kid` lookup (Saleor)
const jwtDetached: Webhook = { kind: 'jwt', header: 'saleor-signature', algorithm: 'rs256', detached: 'raw', keyId: true };
// `jwt` RS256 where the raw body itself is the JWT (Wix)
const jwtBody: Webhook = { kind: 'jwt', algorithm: 'rs256' };
```

## Receiving a delivery

Order: **read capped bytes → answer challenge → verify signature → dedupe & handle**.

```ts
import type { Webhook } from '0-integrations/catalogue';
import { challengeAnswer, deliveryId, readCappedBody, verifyWebhook } from '0-integrations/webhooks';

async function receive(webhook: Webhook, request: Request, secret: string,
  handle: (id: string | null, rawBody: Buffer) => Promise<Response>): Promise<Response> {
  const rawBody = await readCappedBody(request, 1024 * 1024);
  if (rawBody === null) return new Response(null, { status: 413 });
  const delivery = { method: request.method, url: request.url, headers: request.headers, rawBody };
  const answer = challengeAnswer(webhook, delivery, secret); // verified unless entry marks it unsigned
  if (answer !== null) return answer;
  if (!verifyWebhook(webhook, delivery, secret)) return new Response(null, { status: 401 }); // Discord requires 401
  return handle(deliveryId(webhook, delivery), rawBody);
}
```

When serving `challengeAnswer` for plain-text handshakes (such as Nylas), keep its `Content-Length` header intact — Nylas rejects chunked responses.

Test your route with [`fakeDelivery`](testing.md#a-delivery-for-a-webhook-route):

```ts
import { slack } from '0-integrations/catalogue/slack';
import { fakeDelivery } from '0-integrations/testing';

const { secret, request } = fakeDelivery(slack.webhook, { url: 'https://app.example.test/webhooks/slack', body: { type: 'event_callback' } });
const response = await receive(slack.webhook, request, secret, handle);
```
