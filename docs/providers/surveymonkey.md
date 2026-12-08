# SurveyMonkey

Generated from [`src/catalogue/surveymonkey.ts`](../../src/catalogue/surveymonkey.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api.surveymonkey.com/v3/docs>
- Id: `surveymonkey`, imported from `0-integrations/catalogue/surveymonkey`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{accessUrl}/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.surveymonkey` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.surveymonkey.com/oauth/authorize`; the code is exchanged at `https://api.surveymonkey.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- `{accessUrl}`: kept at sign-in from the token answer's `access_url`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/surveymonkey`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.surveymonkey.com/oauth/token`.
- Revoke: none declared.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.surveys.list(…)`

`GET /surveys` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | Resources a page, at most 1000 unless otherwise specified. |

Yields each record: an object with `id` (a string), `title?` (a string), `nickname?` (a string), `href?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.surveys.get(…)`

`GET /surveys/{id}` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-id->)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `title?` (a string), `nickname?` (a string), `href?` (a string), `date_created?` (a string), `date_modified?` (a string), `response_count?` (an integer), or `null` when it is not found.

### `api.responses.list(…)`

`GET /surveys/{survey_id}/responses` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-survey_id-responses>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `survey_id` | path | a string | yes |  |
| `per_page` | query | an integer | no | Resources a page, at most 1000 unless otherwise specified. |

Yields each record: an object with `id` (a string), `href?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.responses.get(…)`

`GET /surveys/{survey_id}/responses/{response_id}` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-survey_id-responses-response_id->)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `survey_id` | path | a string | yes |  |
| `response_id` | path | a string | yes |  |

Returns an object with `id` (a string), `survey_id?` (a string), `collector_id?` (a string), `date_created?` (a string), `href?` (a string), `pages?` (any JSON value), or `null` when it is not found.

## Webhook

HMAC-SHA1 of the raw body, base64, in the `sm-signature` header.
Each delivery is deduped on the body's `event_id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/surveymonkey`.
