# `webhooks`

`webhooks` verifies incoming webhook signatures over raw request bytes, extracts deduplication IDs, and answers URL verification challenges.

> If you mount [`handler`](handler.md), it routes, verifies, and deduplicates deliveries for you. Use `webhooks` directly when wiring your own endpoint.

## Exports

| Export | Purpose |
|---|---|
| `readCappedBody(request, maxBytes)` | Reads raw request bytes into a `Uint8Array`, returning `null` if over `maxBytes`. |
| `challengeAnswer(webhook, delivery, secret)` | Returns a `Response` for declared handshake challenges (verified unless `unsigned: true`), or `null`. `secret` accepts `string` or `readonly string[]`. |
| `verifyWebhook(webhook, delivery, secret)` | Verifies signature and timestamp tolerance over raw bytes against one or more candidate secrets (`string \| readonly string[]` for rotation). |
| `deliveryId(webhook, delivery)` | Reads the declared delivery ID (`:`-joined body paths for signed schemes, or header for `standard`/unsigned), or `null`. **Call only after `verifyWebhook` succeeds.** |
| `eventIds(webhook, delivery)` | Returns per-event IDs in order for multi-event payloads declaring `deliveryId.each`, or `null`. |
| `webhookAccount(webhook, body)` | Reads the account a delivery's parsed body names, for a `basic` webhook that declares `account`, or `null`. **Trust it only after `verifyWebhook` succeeds.** |
| `accountSecret(secret, account)` | Makes the `user:password` of one account's webhooks from the entry's `user:password`: the same user, and a password that is an HMAC-SHA256 of the account. |

`rawBody` is copied immediately (`SharedArrayBuffer` views return `false`/`null`).

## Supported schemes

| `kind` | Verification | Secret format | Examples |
|---|---|---|---|
| `hmac` | HMAC-SHA256 (or `hash: 'sha1'`) over `signed` template (`{body}`, optional `{timestamp}`) | Raw string, or `'base64'` / `'hex'` decoded | Stripe, Slack, Breakcold, Zendesk, Close, Paddle, Orb, Toggl |
| `ed25519` | Hex Ed25519 signature (128 hex chars) | 64-char hex public key | Discord |
| `publicKey` | Base64 RSA PKCS #1 v1.5 (`rsa-sha256` / `rsa-sha512`, ≥ 2048-bit) | SPKI PEM, or JWKS JSON when `keyId` is set | Lexware Office, Freshchat, ShipStation |
| `jwt` | Pinned JWT / detached JWS (`hs256`, `rs256`, `es256`) with optional `prefix`, `detached: true \| 'raw'`, `issuer`, `bodyHash: { claim }`, `toleranceSeconds`, `keyId: true`, or body-as-JWT (omit `header`) | Shared secret (`hs256`), SPKI PEM, or JWKS JSON (`keyId: true`) | Netlify, Saleor, Wix |
| `standard` | [Standard Webhooks](https://www.standardwebhooks.com/) (`webhook-*` or `svix-*` headers) | Base64 key (with or without `whsec_`) | GitLab, Resend, AgentMail, Fellow |
| `token` | Constant-time SHA-256 comparison of one header | Shared token string | Google Calendar push |
| `basic` | HTTP Basic `authorization` header. With `account`, a delivery that names its account is also let in with [that account's own password](#a-password-per-account). | `user:password` | Mailjet, Pipedrive, Postmark |

### Key rules

- **Timestamps:** Checked within 5 minutes by default (`toleranceSeconds` overrides). Units: epoch seconds (default), `epochMs`, `iso8601`, or `httpDate`, from a header, piece, or signed JSON body path (`timestamp: { path }`). Set `unchecked: true` only when a provider signs a timestamp without enforcing a window.
- **Multi-piece headers:** `part` + `between` (default `,`) parses headers like Stripe's `t=...,v1=...` and matches any signature piece.
- **No network fetching:** For `publicKey` or `jwt` with `keyId`, fetch and cache the provider's JWKS yourself and pass the JSON string as `secret`.
- **Replay & dedupe:** Always call `deliveryId`/`eventIds` **after** `verifyWebhook` passes. For `hmac`, `ed25519`, `publicKey`, and `jwt`, derive `deliveryId` from the signed body (never an unsigned header); only `standard` signs its ID header (`webhook-id` / `svix-id`).

### A password per account

A provider that signs with HTTP Basic shows a webhook's password to the account the webhook is in. Put the same password in every customer's account, and each of them can send your app a delivery that names another customer's account.

So a `basic` webhook can declare `account`, the body fields that name the account a delivery is from, and each account's webhook gets `accountSecret(secret, account)`. `verifyWebhook` lets that password in only for a delivery that names that account. Begin the entry's `deliveryId` with the same fields, so that one account cannot have another's delivery counted as seen. `verifyWebhook` lets in no password per account for a webhook whose `deliveryId` does not begin with them (one in a header, or one with `each`), or one with `deauthorize`, whose account is read elsewhere in the body. The entry's own `user:password` is let in for every account: keep it out of your customers' accounts.

### A secret per customer

Where each customer creates the webhook in their own account, and so can read its secret, give each connection [an address and a secret of its own](handler.md#a-webhook-address-for-each-connection). That works for every kind above.

## Declaring a webhook

```ts
import type { Webhook } from '0-integrations/catalogue';

// HMAC with timestamp header, delivery ID, and signed JSON challenge (Slack):
const slackWebhook: Webhook = {
  kind: 'hmac', header: 'x-slack-signature', signed: 'v0:{timestamp}:{body}', prefix: 'v0=',
  timestamp: { header: 'x-slack-request-timestamp' }, deliveryId: { body: ['event_id'] },
  challenge: { when: { path: 'type', equals: 'url_verification' }, echo: 'challenge' },
};

// Standard Webhooks (GitLab):
const standardWebhook: Webhook = { kind: 'standard', deliveryId: { header: 'webhook-id' } };

// Detached RS256 JWS with JWKS `kid` lookup (Saleor):
const jwtWebhook: Webhook = { kind: 'jwt', header: 'saleor-signature', algorithm: 'rs256', detached: 'raw', keyId: true };
```

## Receiving a delivery

Order: **read capped bytes → answer challenge → verify signature → dedupe & handle**.

```ts
import type { Webhook } from '0-integrations/catalogue';
import { challengeAnswer, deliveryId, readCappedBody, verifyWebhook } from '0-integrations/webhooks';

async function receive(webhook: Webhook, request: Request, secret: string,
  handle: (id: string | null, rawBody: Uint8Array) => Promise<Response>): Promise<Response> {
  const rawBody = await readCappedBody(request, 1024 * 1024);
  if (rawBody === null) return new Response(null, { status: 413 });
  const delivery = { method: request.method, url: request.url, headers: request.headers, rawBody };
  const answer = challengeAnswer(webhook, delivery, secret);
  if (answer !== null) return answer;
  if (!verifyWebhook(webhook, delivery, secret)) return new Response(null, { status: 401 });
  return handle(deliveryId(webhook, delivery), rawBody);
}
```

Keep `Content-Length` intact when serving plain-text `challengeAnswer` responses (providers like Nylas reject chunked handshakes). Test routes with [`fakeDelivery`](testing.md#a-delivery-for-a-webhook-route).
