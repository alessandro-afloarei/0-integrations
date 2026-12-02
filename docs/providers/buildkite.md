# Buildkite

Generated from [`src/catalogue/buildkite.ts`](../../src/catalogue/buildkite.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `buildkite`, imported from `0-integrations/catalogue/buildkite`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://buildkite.com/docs/apis/rest-api#authentication
- Base URL: `https://api.buildkite.com/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | API access token | the person, secret |  |  | Give it the read_user, read_builds, write_builds and read_pipelines scopes, and a Token Expiry: it defaults to seven days. |

```ts
import { buildkite } from '0-integrations/catalogue/buildkite';

// In integrations({ ... }):
entries: [buildkite],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/buildkite.
const api = await app.open(buildkite, connectionId, owner);
const answer = await api?.builds.list({ org: …, pipeline: … });
```

## Operations

A key ending in `?` may be missing or null.

### `builds.list`

`GET /organizations/{org}/pipelines/{pipeline}/builds` · [docs](https://buildkite.com/docs/apis/rest-api/builds#list-builds-for-a-pipeline)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `pipeline` | path | a string | yes |  |
| `per_page` | query | an integer | no |  |

Returns a list, each an object with `id` (a string), `number?` (an integer), `state?` (a string), `message?` (a string), `web_url?` (a string), `created_at?` (a string), `pipeline?` (an object with `id?` (a string)).

Paged (`linkHeader`): a walk reads each answer.

### `builds.get`

`GET /organizations/{org}/pipelines/{pipeline}/builds/{number}` · [docs](https://buildkite.com/docs/apis/rest-api/builds#get-a-build)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `pipeline` | path | a string | yes |  |
| `number` | path | an integer | yes |  |

Returns an object with `id` (a string), `number?` (an integer), `state?` (a string), `message?` (a string), `web_url?` (a string), `created_at?` (a string), `pipeline?` (an object with `id?` (a string)).

### `builds.create`

`POST /organizations/{org}/pipelines/{pipeline}/builds` · [docs](https://buildkite.com/docs/apis/rest-api/builds#create-a-build)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `pipeline` | path | a string | yes |  |
| `commit` | body | a string | yes |  |
| `branch` | body | a string | yes |  |
| `message` | body | a string | no |  |

Returns an object with `id` (a string), `number?` (an integer), `state?` (a string), `message?` (a string), `web_url?` (a string), `created_at?` (a string), `pipeline?` (an object with `id?` (a string)).

### `pipelines.list`

`GET /organizations/{org}/pipelines` · [docs](https://buildkite.com/docs/apis/rest-api/pipelines#list-pipelines)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `org` | path | a string | yes |  |
| `per_page` | query | an integer | no |  |

Returns a list, each an object with `id` (a string), `name?` (a string), `slug?` (a string), `web_url?` (a string), `created_at?` (a string).

Paged (`linkHeader`): a walk reads each answer.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `x-buildkite-signature` header, any of its `signature` pieces.
The timestamp, in the `timestamp` piece, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/buildkite` once `webhooks: { secrets: { buildkite: secret } }` holds the secret.
