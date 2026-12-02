# Pinpoint

Generated from [`src/catalogue/pinpoint.ts`](../../src/catalogue/pinpoint.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.pinpointhq.com/docs/authentication>
- Id: `pinpoint`, imported from `0-integrations/catalogue/pinpoint`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.pinpointhq.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Subdomain | the person |  |  | The subdomain you see when you sign in to Pinpoint: the acme of acme.pinpointhq.com. |
| `vendorName` | Vendor name | the person |  |  | The name of the app calling Pinpoint for the company (Pinpoint asks third parties to send it on every request), such as awesome-hris. |
| `apiKey` | API key | the person, secret |  |  | From Settings \> API \& Webhooks \> API Keys in Pinpoint, with the Pinpoint API toggle on: a key with Read on jobs, candidates, applications, hiring workflows and users. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.jobs.list(…)`

`GET /jobs` · [docs](<https://developers.pinpointhq.com/reference/get-jobs>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `visibility?` (a string), `opened_at?` (a string), `closed_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`), read with `for await`.

### `api.jobs.get(…)`

`GET /jobs/{id}` · [docs](<https://developers.pinpointhq.com/reference/get-job>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `visibility?` (a string), `opened_at?` (a string), `closed_at?` (a string), `created_at?` (a string), `updated_at?` (a string))), or `null` when it is not found.

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://developers.pinpointhq.com/reference/get-candidates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[updated_at][gt]` | query | a string | no | Only those updated after this time. |
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `first_name?` (a string), `last_name?` (a string), `full_name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://developers.pinpointhq.com/reference/get-candidate>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `first_name?` (a string), `last_name?` (a string), `full_name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string))), or `null` when it is not found.

### `api.applications.list(…)`

`GET /applications` · [docs](<https://developers.pinpointhq.com/reference/get-applications>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[job_id]` | query | a string | no |  |
| `filter[candidate_id]` | query | a string | no |  |
| `filter[stage_id]` | query | a string | no |  |
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `candidate_id?` (an integer), `job_id?` (an integer), `stage_id?` (an integer), `hired_at?` (a string), `rejected_at?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`), read with `for await`.

### `api.hiringWorkflows.list(…)`

`GET /hiring_workflows` · [docs](<https://developers.pinpointhq.com/reference/get-hiring-workflows>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `name?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`), read with `for await`.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.pinpointhq.com/reference/get-users>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Yields each record: an object with `id` (a string), `attributes?` (an object with `first_name?` (a string), `last_name?` (a string), `email?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `pinpoint-hmac-sha256` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/pinpoint`.
