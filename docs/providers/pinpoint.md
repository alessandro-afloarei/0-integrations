# Pinpoint

Generated from [`src/catalogue/pinpoint.ts`](../../src/catalogue/pinpoint.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `pinpoint`, imported from `0-integrations/catalogue/pinpoint`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.pinpointhq.com/docs/authentication
- Base URL: `https://{subdomain}.pinpointhq.com/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Subdomain | the person |  |  | The subdomain you see when you sign in to Pinpoint: the acme of acme.pinpointhq.com. |
| `vendorName` | Vendor name | the person |  |  | The name of the app calling Pinpoint for the company (Pinpoint asks third parties to send it on every request), such as awesome-hris. |
| `apiKey` | API key | the person, secret |  |  | From Settings > API & Webhooks > API Keys in Pinpoint, with the Pinpoint API toggle on: a key with Read on jobs, candidates, applications, hiring workflows and users. |

```ts
import { pinpoint } from '0-integrations/catalogue/pinpoint';

// In integrations({ ... }):
entries: [pinpoint],

// The person's form posts { secret: { apiKey }, values: { subdomain, vendorName } } to https://app.example.com/api/integrations/connect/pinpoint.
const api = await app.open(pinpoint, connectionId, owner);
const answer = await api?.jobs.list();
```

## Operations

A key ending in `?` may be missing or null.

### `jobs.list`

`GET /jobs` · [docs](https://developers.pinpointhq.com/reference/get-jobs)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `visibility?` (a string), `opened_at?` (a string), `closed_at?` (a string), `created_at?` (a string), `updated_at?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `jobs.get`

`GET /jobs/{id}` · [docs](https://developers.pinpointhq.com/reference/get-job)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `title?` (a string), `status?` (a string), `visibility?` (a string), `opened_at?` (a string), `closed_at?` (a string), `created_at?` (a string), `updated_at?` (a string))), or null when it is not found.

### `candidates.list`

`GET /candidates` · [docs](https://developers.pinpointhq.com/reference/get-candidates)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[updated_at][gt]` | query | a string | no | Only those updated after this time. |
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `first_name?` (a string), `last_name?` (a string), `full_name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `candidates.get`

`GET /candidates/{id}` · [docs](https://developers.pinpointhq.com/reference/get-candidate)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes?` (an object with `first_name?` (a string), `last_name?` (a string), `full_name?` (a string), `email?` (a string), `phone?` (a string), `created_at?` (a string), `updated_at?` (a string))), or null when it is not found.

### `applications.list`

`GET /applications` · [docs](https://developers.pinpointhq.com/reference/get-applications)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter[job_id]` | query | a string | no |  |
| `filter[candidate_id]` | query | a string | no |  |
| `filter[stage_id]` | query | a string | no |  |
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `candidate_id?` (an integer), `job_id?` (an integer), `stage_id?` (an integer), `hired_at?` (a string), `rejected_at?` (a string), `created_at?` (a string), `updated_at?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `hiringWorkflows.list`

`GET /hiring_workflows` · [docs](https://developers.pinpointhq.com/reference/get-hiring-workflows)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `name?` (a string), `created_at?` (a string), `updated_at?` (a string))).

Paged (`page`): a walk reads the records at `data`.

### `users.list`

`GET /users` · [docs](https://developers.pinpointhq.com/reference/get-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 100 by default, 1000 at most. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes?` (an object with `first_name?` (a string), `last_name?` (a string), `email?` (a string), `created_at?` (a string), `updated_at?` (a string))).

Paged (`page`): a walk reads the records at `data`.

## Webhook

HMAC-SHA256 of the raw body, base64, in the `pinpoint-hmac-sha256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/pinpoint` once `webhooks: { secrets: { pinpoint: secret } }` holds the secret.
