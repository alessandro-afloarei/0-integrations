# Formstack

Generated from [`src/catalogue/formstack.ts`](../../src/catalogue/formstack.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.formstack.com/reference/authentication>
- Id: `formstack`, imported from `0-integrations/catalogue/formstack`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://www.formstack.com/api/v2025`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | A Formstack Personal Access Token (it starts with fs\_pat\_). It is tied to your user and follows your Formstack permissions; its daily limit depends on your plan. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.forms.list(…)`

`GET /forms` · [docs](<https://developers.formstack.com/reference/getformslist-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 50 by default, from 10 to 500. |
| `folder` | query | an integer | no | Only the forms of this folder. |

Yields each record: an object with `id` (an integer), `name?` (a string), `url?` (a string), `folder?` (an integer), `submissionsCount?` (an integer), `created?` (a string), `updated?` (a string).

Paged (`page`), read with `for await`.

### `api.forms.get(…)`

`GET /forms/{formId}` · [docs](<https://developers.formstack.com/reference/getformdetails-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `url?` (a string), `folder?` (an integer), `submissionsCount?` (an integer), `created?` (a string), `updated?` (a string), or `null` when it is not found.

### `api.submissions.list(…)`

`GET /forms/{formId}/submissions` · [docs](<https://developers.formstack.com/reference/getformsubmissionslist-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | an integer | yes |  |
| `pageSize` | query | an integer | no | 25 by default, at most 100. |
| `data` | query | a string | no | true includes each submission's field data. |
| `x-fs-encryption-password` | header | a string | no | Required when the form has encryption enabled and data is asked for: the password that decrypts it. |

Yields each record: an object with `id` (an integer), `formId?` (an integer), `timestamp?` (a string), `data?` (any JSON value).

Paged (`page`), read with `for await`.

### `api.submissions.get(…)`

`GET /submissions/{submissionId}` · [docs](<https://developers.formstack.com/reference/getsubmissiondetails-1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `submissionId` | path | an integer | yes |  |
| `x-fs-encryption-password` | header | a string | no | Required when the form has encryption enabled: the password that decrypts the submission. |

Returns an object with `id` (an integer), `formId?` (an integer), `timestamp?` (a string), `data?` (any JSON value), or `null` when it is not found.
