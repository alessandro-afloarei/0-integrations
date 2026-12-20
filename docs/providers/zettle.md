# Zettle

Generated from [`src/catalogue/zettle.ts`](../../src/catalogue/zettle.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.zettle.com/docs/api/oauth/api-reference>
- Import: `import { zettle } from '0-integrations/catalogue/zettle'`
- Categories: ecommerce
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://purchase.izettle.com`
- Base `oauth`: `https://oauth.zettle.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zettle` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://oauth.zettle.com/authorize`; the code is exchanged at `https://oauth.zettle.com/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “The grant only reads the merchant's purchases (READ:PURCHASE): their amounts, products and payments (a masked card number), the staff member who took each and where it was made. A connection unused for 180 days ends. Only a merchant in a market Zettle's APIs support can connect: the United States, the United Kingdom, Sweden, Norway, Denmark, Finland, Germany, Mexico, the Netherlands, France, Spain and Italy.”

- Redirect URI: `<baseUrl>/callback/zettle`.
- Scopes: `READ:PURCHASE`.
- Refresh: `https://oauth.zettle.com/token`.
- Revoke: `DELETE /application-connections/self` with the access token on the `oauth` base (`https://oauth.zettle.com`).

### Token

Use `signInWith(zettle, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://oauth.zettle.com/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user | The client ID Zettle created together with the API key. |
| `apiKey` | API key | the user, secret | For your own Zettle account (Zettle's self-hosted app: one you run, or a developer you hire runs for you): an API key the Zettle merchant account owner creates at my.zettle.com (Integrations, then API Keys under Integration tools) with the READ:PURCHASE scope alone, which reads purchases with their payments (a masked card number), the staff member who took each and where it was made: a key reaches all the scopes chosen when it was made. It stays valid until the merchant revokes it there. Only a merchant in a market Zettle's APIs support can connect: the United States, the United Kingdom, Sweden, Norway, Denmark, Finland, Germany, Mexico, the Netherlands, France, Spain and Italy. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.purchases.list(…)`

`GET /purchases/v2` · [docs](<https://developer.zettle.com/docs/api/purchase/api-reference-md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `startDate` | query | `string` | no | UTC, inclusive (2020-01-01 or 2020-01-01T17:00); three years back by default. |
| `endDate` | query | `string` | no | UTC, exclusive. |
| `limit` | query | `integer` | no | 1 to 1000. |
| `descending` | query | `boolean` | no | The most recent purchases first; false by default. |
| `lastPurchaseHash` | query | `string` | no | The lastPurchaseHash of a previous answer, for the next page. |

Returns `{ purchases: { purchaseUUID1: string; purchaseNumber?: integer; amount?: integer; currency?: string; created?: string; refund?: boolean; products?: { productUuid?: string; name?: string; quantity?: string; unitPrice?: number }[] }[]; lastPurchaseHash?: string }`.

### `api.purchases.get(…)`

`GET /purchases/v2/{purchaseUuid}` · [docs](<https://developer.zettle.com/docs/api/purchase/api-reference-md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `purchaseUuid` | path | `string` | yes |

Returns `{ purchaseUUID1: string; purchaseNumber?: integer; amount?: integer; currency?: string; created?: string; refund?: boolean; products?: { productUuid?: string; name?: string; quantity?: string; unitPrice?: number }[] }` (or `null` on 404).
