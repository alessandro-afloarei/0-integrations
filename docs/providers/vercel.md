# Vercel

Generated from [`src/catalogue/vercel.ts`](../../src/catalogue/vercel.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://vercel.com/docs/rest-api#authentication>
- Id: `vercel`, imported from `0-integrations/catalogue/vercel`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.vercel.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | Create it on the Account Tokens page with the Full Account scope: a project-scoped token cannot read your user, so sign-in fails. It expires on the date you choose when you create it. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.deployments.list(…)`

`GET /v7/deployments` · [docs](<https://vercel.com/docs/rest-api/deployments/list-deployments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `projectId` | query | a string | no |  |
| `limit` | query | a number | no |  |
| `teamId` | query | a string | no | The team to act on. By default, a request with a full-account token targets your default team. |

Yields each record: an object with `uid` (a string), `name` (a string), `readyState` (a string), `projectId` (a string), `url?` (a string), `inspectorUrl?` (a string), `createdAt` (a number).

Paged (`cursor`), read with `for await`.

### `api.deployments.get(…)`

`GET /v13/deployments/{idOrUrl}` · [docs](<https://vercel.com/docs/rest-api/deployments/get-a-deployment-by-id-or-url>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `idOrUrl` | path | a string | yes |  |
| `teamId` | query | a string | no | The team to act on. By default, a request with a full-account token targets your default team. |

Returns an object with `id` (a string), `readyState` (a string), `name?` (a string), `projectId?` (a string), `url?` (a string), `inspectorUrl?` (a string), `createdAt?` (a number).

### `api.deployments.create(…)`

`POST /v13/deployments` · [docs](<https://vercel.com/docs/rest-api/deployments/create-a-new-deployment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | body | a string | yes |  |
| `project` | body | a string | no |  |
| `target` | body | a string | no |  |
| `deploymentId` | body | a string | no |  |
| `gitSource` | body | any JSON value | no |  |
| `teamId` | query | a string | no | The team to act on. By default, a request with a full-account token targets your default team. |

Returns an object with `id` (a string), `readyState` (a string), `name?` (a string), `projectId?` (a string), `url?` (a string), `inspectorUrl?` (a string), `createdAt?` (a number).

### `api.projects.list(…)`

`GET /v10/projects` · [docs](<https://vercel.com/docs/rest-api/projects/retrieve-a-list-of-projects>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a string | no |  |
| `teamId` | query | a string | no | The team to act on. By default, a request with a full-account token targets your default team. |

Returns the answer as the provider sends it, or `null` when it is empty.

## Webhook

HMAC-SHA1 of the raw body, hex, in the `x-vercel-signature` header.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/vercel`.
