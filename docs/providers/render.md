# Render

Generated from [`src/catalogue/render.ts`](../../src/catalogue/render.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `render`, imported from `0-integrations/catalogue/render`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api-docs.render.com/reference/authentication
- Base URL: `https://api.render.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Create it in Account Settings for the workspace the app works on, with Read on services and Run on deploys. Your member role caps what the key can do: a Viewer or Billing member cannot trigger deploys. |

```ts
import { render } from '0-integrations/catalogue/render';

// In integrations({ ... }):
entries: [render],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/render.
const api = await app.open(render, connectionId, owner);
const answer = await api?.deploys.list({ serviceId: … });
```

## Operations

A key ending in `?` may be missing or null.

### `deploys.list`

`GET /services/{serviceId}/deploys` · [docs](https://api-docs.render.com/reference/list-deploys)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceId` | path | a string | yes |  |
| `limit` | query | an integer | no |  |

Returns a list, each an object with `deploy?` (an object with `id` (a string), `status?` (a string), `commit?` (an object with `id?` (a string), `message?` (a string)), `createdAt?` (a string), `updatedAt?` (a string)), `cursor?` (a string).

Paged (`last`): a walk reads each answer.

### `deploys.get`

`GET /services/{serviceId}/deploys/{deployId}` · [docs](https://api-docs.render.com/reference/retrieve-deploy)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceId` | path | a string | yes |  |
| `deployId` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `commit?` (an object with `id?` (a string), `message?` (a string)), `createdAt?` (a string), `updatedAt?` (a string).

### `deploys.create`

`POST /services/{serviceId}/deploys` · [docs](https://api-docs.render.com/reference/create-deploy)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceId` | path | a string | yes |  |
| `commitId` | body | a string | no |  |

Returns the answer as the provider sends it: the entry declares no shape.

### `services.list`

`GET /services` · [docs](https://api-docs.render.com/reference/list-services)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Returns a list, each an object with `service` (an object with `id` (a string), `name` (a string), `type` (a string), `ownerId` (a string), `suspended` (a string), `dashboardUrl` (a string), `createdAt` (a string), `updatedAt` (a string)), `cursor` (a string).

Paged (`last`): a walk reads each answer.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/render` once `webhooks: { secrets: { render: secret } }` holds the secret.
