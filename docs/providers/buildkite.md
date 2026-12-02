# Buildkite

Generated from [`src/catalogue/buildkite.ts`](../../src/catalogue/buildkite.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://buildkite.com/docs/apis/rest-api#authentication>
- Id: `buildkite`, imported from `0-integrations/catalogue/buildkite`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.buildkite.com/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | API access token | the person, secret |  |  | Give it the read\_user, read\_builds, write\_builds and read\_pipelines scopes, and a Token Expiry: it defaults to seven days. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.builds.list(…)`

`GET /organizations/{org}/pipelines/{pipeline}/builds` · [docs](<https://buildkite.com/docs/apis/rest-api/builds#list-builds-for-a-pipeline>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `pipeline` | path | a string | yes |  |
| `per_page` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `number?` (an integer), `state?` (a string), `message?` (a string), `web_url?` (a string), `created_at?` (a string), `pipeline?` (an object with `id?` (a string)).

Paged (`linkHeader`), read with `for await`.

### `api.builds.get(…)`

`GET /organizations/{org}/pipelines/{pipeline}/builds/{number}` · [docs](<https://buildkite.com/docs/apis/rest-api/builds#get-a-build>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `pipeline` | path | a string | yes |  |
| `number` | path | an integer | yes |  |

Returns an object with `id` (a string), `number?` (an integer), `state?` (a string), `message?` (a string), `web_url?` (a string), `created_at?` (a string), `pipeline?` (an object with `id?` (a string)).

### `api.builds.create(…)`

`POST /organizations/{org}/pipelines/{pipeline}/builds` · [docs](<https://buildkite.com/docs/apis/rest-api/builds#create-a-build>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `pipeline` | path | a string | yes |  |
| `commit` | body | a string | yes |  |
| `branch` | body | a string | yes |  |
| `message` | body | a string | no |  |

Returns an object with `id` (a string), `number?` (an integer), `state?` (a string), `message?` (a string), `web_url?` (a string), `created_at?` (a string), `pipeline?` (an object with `id?` (a string)).

### `api.pipelines.list(…)`

`GET /organizations/{org}/pipelines` · [docs](<https://buildkite.com/docs/apis/rest-api/pipelines#list-pipelines>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `per_page` | query | an integer | no |  |

Yields each record: an object with `id` (a string), `name?` (a string), `slug?` (a string), `web_url?` (a string), `created_at?` (a string).

Paged (`linkHeader`), read with `for await`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-buildkite-signature` header, any of its `signature` pieces.
The timestamp, in the `timestamp` piece, is checked for age.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/buildkite`.
