# Tally

Generated from [`src/catalogue/tally.ts`](../../src/catalogue/tally.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.tally.so/api-reference/api-keys>
- Id: `tally`, imported from `0-integrations/catalogue/tally`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.tally.so`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings \> API keys. It is tied to your own user: it has your permissions and reaches all of your resources, and stops working if you leave the organization it was made in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.forms.list(…)`

`GET /forms` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | 50 by default, at most 500. |

Yields each record: an object with `id` (a string), `name` (a string), `workspaceId` (a string), `status` (a string), `numberOfSubmissions` (a number), `isClosed` (a boolean), `createdAt` (a string), `updatedAt` (a string).

Paged (`page`), read with `for await`.

### `api.forms.get(…)`

`GET /forms/{formId}` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `workspaceId` (a string), `status` (a string), `numberOfSubmissions` (a number), `isClosed` (a boolean), `createdAt` (a string), `updatedAt` (a string), or `null` when it is not found.

### `api.submissions.list(…)`

`GET /forms/{formId}/submissions` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/submissions/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | a string | yes |  |
| `limit` | query | an integer | no | 50 by default, at most 500. |

Yields each record: an object with `id` (a string), `formId?` (a string), `isCompleted?` (a boolean), `submittedAt?` (a string), `responses?` (any JSON value).

Paged (`page`), read with `for await`.

### `api.submissions.get(…)`

`GET /forms/{formId}/submissions/{submissionId}` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/submissions/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | a string | yes |  |
| `submissionId` | path | a string | yes |  |

Returns an object with `submission` (an object with `id` (a string), `formId?` (a string), `isCompleted?` (a boolean), `submittedAt?` (a string), `responses?` (any JSON value)), or `null` when it is not found.
