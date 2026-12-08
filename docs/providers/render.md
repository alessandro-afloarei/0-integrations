# Render

Generated from [`src/catalogue/render.ts`](../../src/catalogue/render.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api-docs.render.com/reference/authentication>
- Id: `render`, imported from `0-integrations/catalogue/render`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.render.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Create it in Account Settings for the workspace the app works on, with Read on services and Run on deploys. Your member role caps what the key can do: a Viewer or Billing member cannot trigger deploys. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.deploys.list(…)`

`GET /services/{serviceId}/deploys` · [docs](<https://api-docs.render.com/reference/list-deploys>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceId` | path | a string | yes |  |
| `limit` | query | an integer | no |  |

Yields each record: an object with `deploy?` (an object with `id` (a string), `status?` (a string), `commit?` (an object with `id?` (a string), `message?` (a string)), `createdAt?` (a string), `updatedAt?` (a string)), `cursor?` (a string).

Paged (`last`), read with `for await`.

### `api.deploys.get(…)`

`GET /services/{serviceId}/deploys/{deployId}` · [docs](<https://api-docs.render.com/reference/retrieve-deploy>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceId` | path | a string | yes |  |
| `deployId` | path | a string | yes |  |

Returns an object with `id` (a string), `status?` (a string), `commit?` (an object with `id?` (a string), `message?` (a string)), `createdAt?` (a string), `updatedAt?` (a string).

### `api.deploys.create(…)`

`POST /services/{serviceId}/deploys` · [docs](<https://api-docs.render.com/reference/create-deploy>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `serviceId` | path | a string | yes |  |
| `commitId` | body | a string | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.services.list(…)`

`GET /services` · [docs](<https://api-docs.render.com/reference/list-services>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |

Yields each record: an object with `service` (an object with `id` (a string), `name` (a string), `type` (a string), `ownerId` (a string), `suspended` (a string), `dashboardUrl` (a string), `createdAt` (a string), `updatedAt` (a string)), `cursor` (a string).

Paged (`last`), read with `for await`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/render`.
