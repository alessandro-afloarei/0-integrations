# SurveyMonkey

Generated from [`src/catalogue/surveymonkey.ts`](../../src/catalogue/surveymonkey.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.surveymonkey.com/v3/docs>
- Import: `import { surveymonkey } from '0-integrations/catalogue/surveymonkey'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{accessUrl}/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.surveymonkey` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://api.surveymonkey.com/oauth/authorize`; the code is exchanged at `https://api.surveymonkey.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- `{accessUrl}`: kept at sign-in from the token answer's `access_url`.

- Redirect URI: `<baseUrl>/callback/surveymonkey`.
- Scopes: none.
- Refresh: `https://api.surveymonkey.com/oauth/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.surveys.list(…)`

`GET /surveys` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | `integer` | no | Resources a page, at most 1000 unless otherwise specified. |

Yields `{ id: string; title?: string; nickname?: string; href?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.surveys.get(…)`

`GET /surveys/{id}` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-id->)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; title?: string; nickname?: string; href?: string; date_created?: string; date_modified?: string; response_count?: integer }` (or `null` on 404).

### `api.responses.list(…)`

`GET /surveys/{survey_id}/responses` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-survey_id-responses>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `survey_id` | path | `string` | yes |  |
| `per_page` | query | `integer` | no | Resources a page, at most 1000 unless otherwise specified. |

Yields `{ id: string; href?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.responses.get(…)`

`GET /surveys/{survey_id}/responses/{response_id}` · [docs](<https://api.surveymonkey.com/v3/docs#api-endpoints-get-surveys-survey_id-responses-response_id->)

| Parameter | In | Type | Required |
|---|---|---|---|
| `survey_id` | path | `string` | yes |
| `response_id` | path | `string` | yes |

Returns `{ id: string; survey_id?: string; collector_id?: string; date_created?: string; href?: string; pages?: unknown }` (or `null` on 404).

## Webhook

HMAC-SHA1 of the raw body (base64) in `sm-signature`.
Deduped on body `event_id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/surveymonkey`.
