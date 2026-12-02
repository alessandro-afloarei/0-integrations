# SurveyMonkey

Generated from [`src/catalogue/surveymonkey.ts`](../../src/catalogue/surveymonkey.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `surveymonkey`, imported from `0-integrations/catalogue/surveymonkey`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.surveymonkey.com/v3/docs
- Base URL: `https://{accessUrl}/v3`

## Sign-in

### OAuth 2

The person consents at `https://api.surveymonkey.com/oauth/authorize`; the code is exchanged at `https://api.surveymonkey.com/oauth/token`.

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.surveymonkey.com/oauth/token`.
- Revoke: none declared.

```ts
import { surveymonkey } from '0-integrations/catalogue/surveymonkey';

// In integrations({ ... }):
entries: [surveymonkey],
oauth: { surveymonkey: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/surveymonkey; the person starts with a form posted to https://app.example.com/api/integrations/connect/surveymonkey.
const api = await app.open(surveymonkey, connectionId, owner);
const answer = await api?.surveys.list();
```

## Operations

A key ending in `?` may be missing or null.

### `surveys.list`

`GET /surveys` · [docs](https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Resources a page, at most 1000 unless otherwise specified. |

Returns an object with `data` (a list, each an object with `id` (a string), `title?` (a string), `nickname?` (a string), `href?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `surveys.get`

`GET /surveys/{id}` · [docs](https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-id-)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `nickname?` (a string), `href?` (a string), `date_created?` (a string), `date_modified?` (a string), `response_count?` (an integer), or null when it is not found.

### `responses.list`

`GET /surveys/{survey_id}/responses` · [docs](https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-survey_id-responses)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `survey_id` | path | a string | yes |  |
| `per_page` | query | an integer | no | Resources a page, at most 1000 unless otherwise specified. |

Returns an object with `data` (a list, each an object with `id` (a string), `href?` (a string)).

Paged (`nextUrl`): a walk reads the records at `data`.

### `responses.get`

`GET /surveys/{survey_id}/responses/{response_id}` · [docs](https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-survey_id-responses-response_id-)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `survey_id` | path | a string | yes |  |
| `response_id` | path | a string | yes |  |

Returns an object with `id` (a string), `survey_id?` (a string), `collector_id?` (a string), `date_created?` (a string), `href?` (a string), `pages?` (any JSON value), or null when it is not found.

## Webhook

HMAC-SHA1 of the raw body, base64, in the `sm-signature` header.
Each delivery is deduped on `event_id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/surveymonkey` once `webhooks: { secrets: { surveymonkey: secret } }` holds the secret.
