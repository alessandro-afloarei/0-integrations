# Wistia

Generated from [`src/catalogue/wistia.ts`](../../src/catalogue/wistia.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.wistia.com/docs/authenticating-with-oauth2>
- Import: `import { wistia } from '0-integrations/catalogue/wistia'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.wistia.com/modern`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.wistia` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://app.wistia.com/oauth/authorize`; the code is exchanged at `https://api.wistia.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “Only an account's Managers and Owners can authorize it.”

- Redirect URI: `<baseUrl>/callback/wistia`.
- Scopes: none.
- Refresh: `https://api.wistia.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.wistia.com/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(wistia, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | An API token the Account Owner makes in Account Settings \> API, with the Read all folder and media data permission. It reaches every folder and media of the account. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.medias.list(…)`

`GET /medias` · [docs](<https://docs.wistia.com/reference/get_medias>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | At most 100, also the default. |
| `folder_id` | query | `string` | no | A folder's hashed id: only its media. |

Yields `{ id: integer; hashed_id?: string; name?: string; type?: string; status?: string; created?: string; updated?: string; duration?: number }`.

Paged (`page`), read with `for await`.

### `api.medias.get(…)`

`GET /medias/{mediaHashedId}` · [docs](<https://docs.wistia.com/reference/get_medias-mediahashedid>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `mediaHashedId` | path | `string` | yes |

Returns `{ id: integer; hashed_id?: string; name?: string; type?: string; status?: string; created?: string; updated?: string; duration?: number }`.

### `api.folders.list(…)`

`GET /folders` · [docs](<https://docs.wistia.com/reference/get_folders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | At most 100, also the default. |

Yields `{ id: integer; hashed_id?: string; name?: string; description?: string; media_count?: integer; created?: string; updated?: string; public?: boolean }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-wistia-signature`.
Deduped on body `uuid` (per item in `events`); events without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/wistia`.
