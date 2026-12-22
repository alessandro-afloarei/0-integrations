# Checkr

Generated from [`src/catalogue/checkr.ts`](../../src/catalogue/checkr.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.checkr.com/partners/getting-started>
- Import: `import { checkr } from '0-integrations/catalogue/checkr'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.checkr.com/v1`
- Base `oauth`: `https://api.checkr.com/oauth`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.checkr` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://partners.checkr.com/authorize/{clientId}`; the code is exchanged at `https://api.checkr.com/oauth/tokens`; the access token is sent by HTTP Basic, user `{token}` and an empty password.

Before consenting, the user reads: “Only a Checkr user with the Admin role can connect an existing Checkr account. Its token is an account-level key for your whole Checkr account, valid until revoked: it can read candidates' birth dates, the last four digits of their SSNs, their driver licence numbers, postal addresses, mothers' maiden names and adjudications, read reports with their results, and order new background checks.”

- Redirect URI: `<baseUrl>/callback/checkr`.
- Scopes: none.
- Refresh: `https://api.checkr.com/oauth/tokens`.
- Revoke: `POST /deauthorize` with the access token on the `oauth` base (`https://api.checkr.com/oauth`).

### Key

Use `signInWith(checkr, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Checkr account: its Customer Agreement bars sharing API keys with your service providers unless Checkr approves it in writing. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://docs.checkr.com/apis/openapi/candidates/listofcandidates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | 25 by default, at most 100. |
| `custom_id` | query | `string` | no |  |

Yields `{ id: string; custom_id?: string; report_ids?: string[]; uri?: string }`.

Paged (`page`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://docs.checkr.com/apis/openapi/candidates/getcandidate>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; custom_id?: string; report_ids?: string[]; uri?: string }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-checkr-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/checkr`.
