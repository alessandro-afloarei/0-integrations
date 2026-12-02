# Krisp

Generated from [`src/catalogue/krisp.ts`](../../src/catalogue/krisp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://meeting-api-docs.krisp.ai/reference/get_me>
- Id: `krisp`, imported from `0-integrations/catalogue/krisp`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://meeting-api.krisp.ai/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | A personal API key from Settings, Integrations, API (krsp\_u\_…) with the Read scope. It acts as you, can expire after 90 days, and needs a paid plan (Core, Advanced or Trial). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.list(…)`

`GET /meetings` · [docs](<https://meeting-api-docs.krisp.ai/reference/get_meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ownership` | query | a string, one of `all`, `mine`, `shared` | no | all by default. |
| `from` | query | a string | no |  |
| `to` | query | a string | no |  |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `title?` (a string), `started_at?` (a string), `duration?` (an integer), `status?` (a string), `source?` (a string), `ownership?` (a string), `transcript?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{id}` · [docs](<https://meeting-api-docs.krisp.ai/reference/get_meetings-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `fields` | query | a string | no | Comma-separated; transcript and notes come only when named. |

Returns an object with `id` (a string), `title?` (a string), `started_at?` (a string), `duration?` (an integer), `status?` (a string), `source?` (a string), `ownership?` (a string), `transcript?` (any JSON value), or `null` when it is not found.

## Webhook

The `authorization` header is the secret itself.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/krisp`.
