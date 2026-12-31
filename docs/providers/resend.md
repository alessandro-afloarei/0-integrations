# Resend

Generated from [`src/catalogue/resend.ts`](../../src/catalogue/resend.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://resend.com/docs/api-reference/introduction>
- Import: `import { resend } from '0-integrations/catalogue/resend'`
- Categories: mail
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.resend.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.resend` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.resend.com/oauth/authorize`; the code is exchanged at `https://api.resend.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/resend`.
- Scopes: `full_access`.
- Refresh: `https://api.resend.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.resend.com/oauth/revoke`, sending refresh token.

### Key

Use `signInWith(resend, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Resend team: a Full access key (a Sending access key cannot read emails or domains). It sends mail from the team's verified domains, and every send counts toward the plan's email quotas. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.emails.list(…)`

`GET /emails` · [docs](<https://resend.com/docs/api-reference/emails/list-emails>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; message_id?: string; from?: string; to?: string[]; subject?: string; created_at?: string; last_event?: string }`.

Paged (`last`), read with `for await`.

### `api.emails.get(…)`

`GET /emails/{id}` · [docs](<https://resend.com/docs/api-reference/emails/retrieve-email>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; message_id?: string; from?: string; to?: string[]; subject?: string; created_at?: string; last_event?: string }` (or `null` on 404).

### `api.domains.list(…)`

`GET /domains` · [docs](<https://resend.com/docs/api-reference/domains/list-domains>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | At most 100; without it every domain is returned in one page. |

Yields `{ id: string; name?: string; status?: string; created_at?: string; region?: string }`.

Paged (`last`), read with `for await`.

### `api.emails.create(…)`

`POST /emails` · [docs](<https://resend.com/docs/api-reference/emails/send-email>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | body | `string` | yes | The sender, an address or "Name \<address\>". |
| `to` | body | `string[]` | yes | A list of recipient addresses, one to 50. |
| `subject` | body | `string` | yes |  |
| `html` | body | `string` | no |  |
| `text` | body | `string` | no |  |
| `idempotency-key` | header | `string` | no | Up to 256 characters, unique per send: within 24 hours a repeat of a finished send answers as the first did; a 409 if the body differs or the first is in progress. |

Returns `{ id: string }`.

Takes an [`idempotencyKey`](../modules/client.md#a-write-that-is-made-once) of up to 256 characters, sent as `idempotency-key`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `svix-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/resend`.
