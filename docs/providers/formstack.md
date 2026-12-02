# Formstack

Generated from [`src/catalogue/formstack.ts`](../../src/catalogue/formstack.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `formstack`, imported from `0-integrations/catalogue/formstack`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.formstack.com/reference/authentication
- Base URL: `https://www.formstack.com/api/v2025`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | A Formstack Personal Access Token (it starts with fs_pat_). It is tied to your user and follows your Formstack permissions; its daily limit depends on your plan. |

```ts
import { formstack } from '0-integrations/catalogue/formstack';

// In integrations({ ... }):
entries: [formstack],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/formstack.
const api = await app.open(formstack, connectionId, owner);
const answer = await api?.forms.list();
```

## Operations

A key ending in `?` may be missing or null.

### `forms.list`

`GET /forms` · [docs](https://developers.formstack.com/reference/getformslist-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pageSize` | query | an integer | no | 50 by default, from 10 to 500. |
| `folder` | query | an integer | no | Only the forms of this folder. |

Returns an object with `page?` (an object with `pageNumber?` (an integer), `pageSize?` (an integer), `totalElements?` (an integer), `totalPages?` (an integer)), `forms?` (a list, each an object with `id` (an integer), `name?` (a string), `url?` (a string), `folder?` (an integer), `submissionsCount?` (an integer), `created?` (a string), `updated?` (a string)).

Paged (`page`): a walk reads the records at `forms`.

### `forms.get`

`GET /forms/{formId}` · [docs](https://developers.formstack.com/reference/getformdetails-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name?` (a string), `url?` (a string), `folder?` (an integer), `submissionsCount?` (an integer), `created?` (a string), `updated?` (a string), or null when it is not found.

### `submissions.list`

`GET /forms/{formId}/submissions` · [docs](https://developers.formstack.com/reference/getformsubmissionslist-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | an integer | yes |  |
| `pageSize` | query | an integer | no | 25 by default, at most 100. |
| `data` | query | a string | no | true includes each submission's field data. |
| `x-fs-encryption-password` | header | a string | no | Required when the form has encryption enabled and data is asked for: the password that decrypts it. |

Returns an object with `page?` (an object with `pageNumber?` (an integer), `pageSize?` (an integer), `totalElements?` (an integer), `totalPages?` (an integer)), `submissions?` (a list, each an object with `id` (an integer), `formId?` (an integer), `timestamp?` (a string), `data?` (any JSON value)).

Paged (`page`): a walk reads the records at `submissions`.

### `submissions.get`

`GET /submissions/{submissionId}` · [docs](https://developers.formstack.com/reference/getsubmissiondetails-1)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `submissionId` | path | an integer | yes |  |
| `x-fs-encryption-password` | header | a string | no | Required when the form has encryption enabled: the password that decrypts the submission. |

Returns an object with `id` (an integer), `formId?` (an integer), `timestamp?` (a string), `data?` (any JSON value), or null when it is not found.
