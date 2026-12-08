# Circleback

Generated from [`src/catalogue/circleback.ts`](../../src/catalogue/circleback.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://circleback.ai/docs/api>
- Id: `circleback`, imported from `0-integrations/catalogue/circleback`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://circleback.ai/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, API keys (cb\_…), shown once; it reads your Circleback account. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://circleback.ai/docs/api/meetings/list-meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ownership` | query | a string, one of `All`, `Mine`, `Shared` | no | Mine by default. |
| `createdAtGte` | query | a string | no |  |
| `createdAtLte` | query | a string | no |  |
| `folderId` | query | a string | no |  |

Yields each record: an object with `id` (a string), `name?` (a string), `createdAt` (a string), `updatedAt` (a string), `duration?` (a number), `url?` (a string), `recordingUrl?` (a string), `notes?` (any JSON value).

Paged (`linkHeader`), read with `for await`.

### `api.meetings.search(…)`

`GET /search` · [docs](<https://circleback.ai/docs/api/meetings/search-meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `searchTerm` | query | a string | no | Searched in meeting names and content. |

Yields each record: an object with `id` (a string), `name?` (a string), `createdAt` (a string), `updatedAt` (a string), `duration?` (a number), `url?` (a string), `recordingUrl?` (a string), `notes?` (any JSON value).

Paged (`linkHeader`), read with `for await`.

### `api.meetings.get(…)`

`GET /meeting/{meetingId}` · [docs](<https://circleback.ai/docs/api/meetings/get-meeting>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `createdAt` (a string), `updatedAt` (a string), `duration?` (a number), `url?` (a string), `recordingUrl?` (a string), `notes?` (any JSON value).

### `api.transcripts.get(…)`

`GET /meeting/{meetingId}/transcript` · [docs](<https://circleback.ai/docs/api/meetings/get-meeting-transcript>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | a string | yes |  |

Returns a list, each an object with `speaker?` (a string), `text` (a string), `timestamp` (a number).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-signature` header.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/circleback`.
