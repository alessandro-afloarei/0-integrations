# Recruitee

Generated from [`src/catalogue/recruitee.ts`](../../src/catalogue/recruitee.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `recruitee`, imported from `0-integrations/catalogue/recruitee`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.recruitee.com/reference/getting-started
- Base URL: `https://api.recruitee.com/c/{companyId}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `companyId` | Company ID | the person |  |  | Shown on the Personal API Tokens page (Settings > Apps and plugins); the company subdomain also works. |
| `apiToken` | Personal API token | the person, secret |  |  | From Settings > Apps and plugins > Personal API Tokens, made while signed in to this company. It acts in your name with your role in the company; its access level cannot be narrowed. |

```ts
import { recruitee } from '0-integrations/catalogue/recruitee';

// In integrations({ ... }):
entries: [recruitee],

// The person's form posts { secret: { apiToken }, values: { companyId } } to https://app.example.com/api/integrations/connect/recruitee.
const api = await app.open(recruitee, connectionId, owner);
const answer = await api?.offers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `offers.list`

`GET /offers` · [docs](https://apidocs.recruitee.com/#offer.web.offer-offer.web.offer-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1000 by default. |

Returns an object with `offers` (a list, each an object with `id` (an integer), `title?` (a string), `status?` (a string), `slug?` (a string), `department_id?` (an integer), `pipeline_template_id?` (an integer), `published_at?` (a string), `closed_at?` (a string)).

Paged (`page`): a walk reads the records at `offers`.

### `offers.get`

`GET /offers/{id}` · [docs](https://docs.recruitee.com/reference/offersid-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The job's (or talent pool's) id. |

Returns an object with `offer` (an object with `id` (an integer), `title?` (a string), `status?` (a string), `slug?` (a string), `department_id?` (an integer), `pipeline_template_id?` (an integer), `published_at?` (a string), `closed_at?` (a string)), or null when it is not found.

### `candidates.list`

`GET /candidates` · [docs](https://apidocs.recruitee.com/#candidate.web.candidate-candidate.web.candidate-get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `offer_id` | query | a string | no | Only the candidates of this job. |
| `query` | query | a string | no | Searches the candidate's name or job. |
| `created_after` | query | a string | no | Only the candidates created after this date. |
| `limit` | query | an integer | no | 100 by default, 1000 at most. |

Returns an object with `candidates` (a list, each an object with `id` (an integer), `name?` (a string), `emails?` (a list, each a string), `phones?` (a list, each a string), `source?` (a string), `is_hired?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

Paged (`offset`): a walk reads the records at `candidates`.

### `candidates.get`

`GET /candidates/{id}` · [docs](https://apidocs.recruitee.com/#candidate.web.candidate-candidate.web.candidate-get-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `candidate` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each a string), `phones?` (a list, each a string), `source?` (a string), `is_hired?` (a boolean), `created_at?` (a string), `updated_at?` (a string)), or null when it is not found.

### `candidates.create`

`POST /candidates` · [docs](https://docs.recruitee.com/reference/candidates-post)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `candidate` | body | an object with `name` (a string), `emails?` (a list, each a string), `phones?` (a list, each a string), `links?` (a list, each a string), `cover_letter?` (a string), `sources?` (a list, each a string) | yes | sources: source tags. The profile says the candidate was added by the token's user. |

Returns an object with `candidate` (an object with `id` (an integer), `name?` (a string), `emails?` (a list, each a string), `phones?` (a list, each a string), `source?` (a string), `is_hired?` (a boolean), `created_at?` (a string), `updated_at?` (a string)).

### `placements.list`

`GET /offers/{offer_id}/stages/{stage_id}/placements` · [docs](https://apidocs.recruitee.com/#pipeline.web.placement-pipeline.web.placement-get-2)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `offer_id` | path | a string | yes | The job's id or slug. |
| `stage_id` | path | an integer | yes | A stage of the job's pipeline. |
| `limit` | query | an integer | no | 20 by default, 1000 at most. |

Returns an object with `placements` (a list, each an object with `id` (an integer), `candidate_id?` (an integer), `offer_id?` (an integer), `stage_id?` (an integer), `hired_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`): a walk reads the records at `placements`.

### `stages.list`

`GET /pipeline_templates/{pipeline_template_id}` · [docs](https://apidocs.recruitee.com/#pipeline.web.pipelinetemplate-pipeline.web.pipelinetemplate-get-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pipeline_template_id` | path | an integer | yes | A job's pipeline_template_id. |

Returns an object with `pipeline_template` (an object with `id` (an integer), `title?` (a string), `stages?` (a list, each an object with `id` (an integer), `name?` (a string), `category?` (a string), `group?` (a string), `position?` (an integer))).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-recruitee-signature` header.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/recruitee` once `webhooks: { secrets: { recruitee: secret } }` holds the secret.
