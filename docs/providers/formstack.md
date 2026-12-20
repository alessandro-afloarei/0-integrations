# Formstack

Generated from [`src/catalogue/formstack.ts`](../../src/catalogue/formstack.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.formstack.com/reference/authentication>
- Import: `import { formstack } from '0-integrations/catalogue/formstack'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://www.formstack.com/api/v2025`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | A Formstack Personal Access Token (it starts with fs\_pat\_). It is tied to your user and follows your Formstack permissions; its daily limit depends on your plan. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.forms.list(…)`

`GET /forms` · [docs](<https://developers.formstack.com/reference/getformslist-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | `integer` | no | 50 by default, from 10 to 500. |
| `folder` | query | `integer` | no | Only the forms of this folder. |

Yields `{ id: integer; name?: string; url?: string; folder?: integer; submissionsCount?: integer; created?: string; updated?: string }`.

Paged (`page`), read with `for await`.

### `api.forms.get(…)`

`GET /forms/{formId}` · [docs](<https://developers.formstack.com/reference/getformdetails-1>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `formId` | path | `integer` | yes |

Returns `{ id: integer; name?: string; url?: string; folder?: integer; submissionsCount?: integer; created?: string; updated?: string }` (or `null` on 404).

### `api.submissions.list(…)`

`GET /forms/{formId}/submissions` · [docs](<https://developers.formstack.com/reference/getformsubmissionslist-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | `integer` | yes |  |
| `pageSize` | query | `integer` | no | 25 by default, at most 100. |
| `data` | query | `string` | no | true includes each submission's field data. |
| `x-fs-encryption-password` | header | `string` | no | Required when the form has encryption enabled and data is asked for: the password that decrypts it. |

Yields `{ id: integer; formId?: integer; timestamp?: string; data?: unknown }`.

Paged (`page`), read with `for await`.

### `api.submissions.get(…)`

`GET /submissions/{submissionId}` · [docs](<https://developers.formstack.com/reference/getsubmissiondetails-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `submissionId` | path | `integer` | yes |  |
| `x-fs-encryption-password` | header | `string` | no | Required when the form has encryption enabled: the password that decrypts the submission. |

Returns `{ id: integer; formId?: integer; timestamp?: string; data?: unknown }` (or `null` on 404).
