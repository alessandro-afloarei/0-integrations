# Zettle

Generated from [`src/catalogue/zettle.ts`](../../src/catalogue/zettle.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zettle`, imported from `0-integrations/catalogue/zettle`
- Categories: ecommerce
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.zettle.com/docs/api/oauth/api-reference
- Base URL: `https://purchase.izettle.com`

## Sign-in

### OAuth 2

The person consents at `https://oauth.zettle.com/authorize`; the code is exchanged at `https://oauth.zettle.com/token`.

Before consenting, the person reads: “The grant only reads the merchant's purchases (READ:PURCHASE): their amounts, products and payments (a masked card number), the staff member who took each and where it was made. A connection unused for 180 days ends. Only a merchant in a market Zettle's APIs support can connect: the United States, the United Kingdom, Sweden, Norway, Denmark, Finland, Germany, Mexico, the Netherlands, France, Spain and Italy.”

- Scopes asked: `READ:PURCHASE`.
- Refresh: a grant with a refresh token is refreshed at `https://oauth.zettle.com/token`.
- Revoke: none declared.

```ts
import { zettle } from '0-integrations/catalogue/zettle';

// In integrations({ ... }):
entries: [zettle],
oauth: { zettle: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/zettle; the person starts with a form posted to https://app.example.com/api/integrations/connect/zettle.
const api = await app.open(zettle, connectionId, owner);
const answer = await api?.purchases.list();
```

### Token

What the person enters is posted to `https://oauth.zettle.com/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | The client ID Zettle created together with the API key. |
| `apiKey` | API key | the person, secret |  |  | For your own Zettle account (Zettle's self-hosted app: one you run, or a developer you hire runs for you): an API key the Zettle merchant account owner creates at my.zettle.com (Integrations, then API Keys under Integration tools) with the READ:PURCHASE scope alone, which reads purchases with their payments (a masked card number), the staff member who took each and where it was made: a key reaches all the scopes chosen when it was made. It stays valid until the merchant revokes it there. Only a merchant in a market Zettle's APIs support can connect: the United States, the United Kingdom, Sweden, Norway, Denmark, Finland, Germany, Mexico, the Netherlands, France, Spain and Italy. |

```ts
import { zettle } from '0-integrations/catalogue/zettle';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(zettle, 'token')],

// The person's form posts { secret: { apiKey }, values: { clientId } } to https://app.example.com/api/integrations/connect/zettle.
const api = await app.open(zettle, connectionId, owner);
const answer = await api?.purchases.list();
```

## Operations

A key ending in `?` may be missing or null.

### `purchases.list`

`GET /purchases/v2` · [docs](https://developer.zettle.com/docs/api/purchase/api-reference-md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `startDate` | query | a string | no | UTC, inclusive (2020-01-01 or 2020-01-01T17:00); three years back by default. |
| `endDate` | query | a string | no | UTC, exclusive. |
| `limit` | query | an integer | no | 1 to 1000. |
| `descending` | query | a boolean | no | The most recent purchases first; false by default. |
| `lastPurchaseHash` | query | a string | no | The lastPurchaseHash of a previous answer, for the next page. |

Returns an object with `purchases` (a list, each an object with `purchaseUUID1` (a string), `purchaseNumber?` (an integer), `amount?` (an integer), `currency?` (a string), `created?` (a string), `refund?` (a boolean), `products?` (a list, each an object with `productUuid?` (a string), `name?` (a string), `quantity?` (a string), `unitPrice?` (a number))), `lastPurchaseHash?` (a string).

### `purchases.get`

`GET /purchases/v2/{purchaseUuid}` · [docs](https://developer.zettle.com/docs/api/purchase/api-reference-md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `purchaseUuid` | path | a string | yes |  |

Returns an object with `purchaseUUID1` (a string), `purchaseNumber?` (an integer), `amount?` (an integer), `currency?` (a string), `created?` (a string), `refund?` (a boolean), `products?` (a list, each an object with `productUuid?` (a string), `name?` (a string), `quantity?` (a string), `unitPrice?` (a number)), or null when it is not found.
