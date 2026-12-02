# Outreach

Generated from [`src/catalogue/outreach.ts`](../../src/catalogue/outreach.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `outreach`, imported from `0-integrations/catalogue/outreach`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.outreach.io/api/getting-started
- Base URL: `https://api.outreach.io/api/v2`

## Sign-in

### OAuth 2

The person consents at `https://api.outreach.io/oauth/authorize`; the code is exchanged at `https://api.outreach.io/oauth/token`.

- Scopes asked: `prospects.read`, `prospects.write`, `sequences.read`, `sequenceStates.write`.
- Refresh: a grant with a refresh token is refreshed at `https://api.outreach.io/oauth/token`.
- Revoke: none declared.

```ts
import { outreach } from '0-integrations/catalogue/outreach';

// In integrations({ ... }):
entries: [outreach],
oauth: { outreach: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/outreach; the person starts with a form posted to https://app.example.com/api/integrations/connect/outreach.
const api = await app.open(outreach, connectionId, owner);
const answer = await api?.sequences.list({ "page[size]": … });
```

## Operations

A key ending in `?` may be missing or null.

### `sequences.list`

`GET /sequences` · [docs](https://developers.outreach.io/api/reference/sequence/paths/~1sequences/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | yes | Records per page; it selects the cursor paging. |

Returns an object with `data` (a list, each an object with `id` (an integer), `attributes?` (an object with `name?` (a string), `enabled?` (a boolean), `createdAt?` (a string), `updatedAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `prospects.list`

`GET /prospects` · [docs](https://developers.outreach.io/api/reference/prospect/paths/~1prospects/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | yes | Records per page; it selects the cursor paging. |

Returns an object with `data` (a list, each an object with `id` (an integer), `attributes?` (an object with `name?` (a string), `emails?` (a list, each a string), `title?` (a string), `company?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `prospects.get`

`GET /prospects/{id}` · [docs](https://developers.outreach.io/api/reference/prospect/paths/~1prospects~1%7Bid%7D/get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `data` (an object with `id` (an integer), `attributes?` (an object with `name?` (a string), `emails?` (a list, each a string), `title?` (a string), `company?` (a string), `createdAt?` (a string), `updatedAt?` (a string))), or null when it is not found.

### `prospects.create`

`POST /prospects` · [docs](https://developers.outreach.io/api/reference/prospect/paths/~1prospects/post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (a string), `attributes?` (an object with `firstName?` (a string), `lastName?` (a string), `emails?` (a list, each a string), `title?` (a string), `company?` (a string)) | yes | The resource object: `type` is `prospect`. |

Returns an object with `data` (an object with `id` (an integer), `attributes?` (an object with `name?` (a string), `emails?` (a list, each a string), `title?` (a string), `company?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).

### `prospects.update`

`PATCH /prospects/{id}` · [docs](https://developers.outreach.io/api/reference/prospect/paths/~1prospects~1%7Bid%7D/patch)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `data` | body | an object with `type` (a string), `id` (an integer), `attributes?` (an object with `firstName?` (a string), `lastName?` (a string), `emails?` (a list, each a string), `title?` (a string), `company?` (a string)) | yes | The resource object: `type` is `prospect`, `id` the same as the path's. |

Returns an object with `data` (an object with `id` (an integer), `attributes?` (an object with `name?` (a string), `emails?` (a list, each a string), `title?` (a string), `company?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).

### `sequenceStates.create`

`POST /sequenceStates` · [docs](https://developers.outreach.io/api/common-patterns#add-prospects-to-sequences)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (a string), `relationships` (an object with `prospect` (an object with `data` (an object with `type` (a string), `id` (an integer))), `sequence` (an object with `data` (an object with `type` (a string), `id` (an integer))), `mailbox` (an object with `data` (an object with `type` (a string), `id` (an integer)))) | yes | The resource object: `type` is `sequenceState`; each relationship's `data.type` is its name. |

Returns an object with `data` (an object with `id` (an integer), `attributes?` (an object with `state?` (a string), `createdAt?` (a string), `updatedAt?` (a string))).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `outreach-webhook-signature` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/outreach` once `webhooks: { secrets: { outreach: secret } }` holds the secret.
