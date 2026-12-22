# Recruitee

Generated from [`src/catalogue/recruitee.ts`](../../src/catalogue/recruitee.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.recruitee.com/reference/getting-started>
- Import: `import { recruitee } from '0-integrations/catalogue/recruitee'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.recruitee.com/c/{companyId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `companyId` | Company ID | the user | Shown on the Personal API Tokens page (Settings \> Apps and plugins); the company subdomain also works. |
| `apiToken` | Personal API token | the user, secret | From Settings \> Apps and plugins \> Personal API Tokens, made while signed in to this company. It acts in your name with your role in the company; its access level cannot be narrowed. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.offers.list(…)`

`GET /offers` · [docs](<https://apidocs.recruitee.com/#offer.web.offer-offer.web.offer-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1000 by default. |

Yields `{ id: integer; title?: string; status?: string; slug?: string; department_id?: integer; pipeline_template_id?: integer; published_at?: string; closed_at?: string }`.

Paged (`page`), read with `for await`.

### `api.offers.get(…)`

`GET /offers/{id}` · [docs](<https://docs.recruitee.com/reference/offersid-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The job's (or talent pool's) id. |

Returns `{ offer: { id: integer; title?: string; status?: string; slug?: string; department_id?: integer; pipeline_template_id?: integer; published_at?: string; closed_at?: string } }` (or `null` on 404).

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://apidocs.recruitee.com/#candidate.web.candidate-candidate.web.candidate-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `offer_id` | query | `string` | no | Only the candidates of this job. |
| `query` | query | `string` | no | Searches the candidate's name or job. |
| `created_after` | query | `string` | no | Only the candidates created after this date. |
| `limit` | query | `integer` | no | 100 by default, 1000 at most. |

Yields `{ id: integer; name?: string; emails?: string[]; phones?: string[]; source?: string; is_hired?: boolean; created_at?: string; updated_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://apidocs.recruitee.com/#candidate.web.candidate-candidate.web.candidate-get-1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ candidate: { id: integer; name?: string; emails?: string[]; phones?: string[]; source?: string; is_hired?: boolean; created_at?: string; updated_at?: string } }` (or `null` on 404).

### `api.candidates.create(…)`

`POST /candidates` · [docs](<https://docs.recruitee.com/reference/candidates-post>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `candidate` | body | `{ name: string; emails?: string[]; phones?: string[]; links?: string[]; cover_letter?: string; sources?: string[] }` | yes | sources: source tags. The profile says the candidate was added by the token's user. |

Returns `{ candidate: { id: integer; name?: string; emails?: string[]; phones?: string[]; source?: string; is_hired?: boolean; created_at?: string; updated_at?: string } }`.

### `api.placements.list(…)`

`GET /offers/{offer_id}/stages/{stage_id}/placements` · [docs](<https://apidocs.recruitee.com/#pipeline.web.placement-pipeline.web.placement-get-2>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `offer_id` | path | `string` | yes | The job's id or slug. |
| `stage_id` | path | `integer` | yes | A stage of the job's pipeline. |
| `limit` | query | `integer` | no | 20 by default, 1000 at most. |

Yields `{ id: integer; candidate_id?: integer; offer_id?: integer; stage_id?: integer; hired_at?: string; created_at?: string; updated_at?: string }`.

Paged (`page`), read with `for await`.

### `api.stages.list(…)`

`GET /pipeline_templates/{pipeline_template_id}` · [docs](<https://apidocs.recruitee.com/#pipeline.web.pipelinetemplate-pipeline.web.pipelinetemplate-get-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pipeline_template_id` | path | `integer` | yes | A job's pipeline\_template\_id. |

Returns `{ pipeline_template: { id: integer; title?: string; stages?: { id: integer; name?: string; category?: string; group?: string; position?: integer }[] } }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-recruitee-signature`.
Deduped on body `id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/recruitee`.
