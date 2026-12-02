# Krisp

Generated from [`src/catalogue/krisp.ts`](../../src/catalogue/krisp.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `krisp`, imported from `0-integrations/catalogue/krisp`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://meeting-api-docs.krisp.ai/reference/get_me
- Base URL: `https://meeting-api.krisp.ai/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | A personal API key from Settings, Integrations, API (krsp_u_…) with the Read scope. It acts as you, can expire after 90 days, and needs a paid plan (Core, Advanced or Trial). |

```ts
import { krisp } from '0-integrations/catalogue/krisp';

// In integrations({ ... }):
entries: [krisp],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/krisp.
const api = await app.open(krisp, connectionId, owner);
const answer = await api?.meetings.list();
```

## Operations

A key ending in `?` may be missing or null.

### `meetings.list`

`GET /meetings` · [docs](https://meeting-api-docs.krisp.ai/reference/get_meetings)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ownership` | query | a string, one of `all`, `mine`, `shared` | no | all by default. |
| `from` | query | a string | no |  |
| `to` | query | a string | no |  |
| `limit` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `meetings` (a list, each an object with `id` (a string), `title?` (a string), `started_at?` (a string), `duration?` (an integer), `status?` (a string), `source?` (a string), `ownership?` (a string), `transcript?` (any JSON value)).

Paged (`cursor`): a walk reads the records at `meetings`.

### `meetings.get`

`GET /meetings/{id}` · [docs](https://meeting-api-docs.krisp.ai/reference/get_meetings-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `fields` | query | a string | no | Comma-separated; transcript and notes come only when named. |

Returns an object with `id` (a string), `title?` (a string), `started_at?` (a string), `duration?` (an integer), `status?` (a string), `source?` (a string), `ownership?` (a string), `transcript?` (any JSON value), or null when it is not found.

## Webhook

The `authorization` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/krisp` once `webhooks: { secrets: { krisp: secret } }` holds the secret.
