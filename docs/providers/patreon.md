# Patreon

Generated from [`src/catalogue/patreon.ts`](../../src/catalogue/patreon.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.patreon.com/#oauth>
- Import: `import { patreon } from '0-integrations/catalogue/patreon'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://www.patreon.com/api/oauth2/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.patreon` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://www.patreon.com/oauth2/authorize`; the code is exchanged at `https://www.patreon.com/api/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/patreon`.
- Scopes: `identity`, `campaigns`, `campaigns.members`.
- Refresh: `https://www.patreon.com/api/oauth2/token`.
- Revoke: none declared.

### Key

Use `signInWith(patreon, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Creator's Access Token | the user, secret | For your own campaign: the Creator's Access Token of the client you registered on the Clients \& API Keys page, which reads the creator account that registered it. An app for other creators connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://docs.patreon.com/#apiv2-resource-endpoints>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields[campaign]` | query | `string` | no | The attributes to return, comma-separated: name, vanity. |

Returns `{ data: { id: string; type?: string; attributes?: { name?: string; vanity?: string } }[] }`.

### `api.members.list(…)`

`GET /campaigns/{campaign_id}/members` · [docs](<https://docs.patreon.com/#apiv2-resource-endpoints>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | `string` | yes | A campaign's id, from campaigns.list. |
| `fields[member]` | query | `string` | no | The attributes to return, comma-separated: full\_name, email (with campaigns.members\[email\]), patron\_status, last\_charge\_status, last\_charge\_date, next\_charge\_date, currently\_entitled\_amount\_cents, pledge\_relationship\_start. |
| `page[count]` | query | `integer` | no | At most 1000 for most endpoints. |

Yields `{ id: string; type?: string; attributes?: { full_name?: string; email?: string; patron_status?: string; last_charge_status?: string; last_charge_date?: string; next_charge_date?: string; currently_entitled_amount_cents?: integer } }`.

Paged (`cursor`), read with `for await`.

### `api.members.get(…)`

`GET /members/{member_id}` · [docs](<https://docs.patreon.com/#apiv2-resource-endpoints>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `member_id` | path | `string` | yes | The member's id (a UUID), not the user's. |
| `fields[member]` | query | `string` | no | The attributes to return, comma-separated: full\_name, email (with campaigns.members\[email\]), patron\_status, last\_charge\_status, last\_charge\_date, next\_charge\_date, currently\_entitled\_amount\_cents, pledge\_relationship\_start. |

Returns `{ data: { id: string; type?: string; attributes?: { full_name?: string; email?: string; patron_status?: string; last_charge_status?: string; last_charge_date?: string; next_charge_date?: string; currently_entitled_amount_cents?: integer } } }`.
