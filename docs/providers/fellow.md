# Fellow

Generated from [`src/catalogue/fellow.ts`](../../src/catalogue/fellow.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.fellow.ai/reference/authentication-1>
- Id: `fellow`, imported from `0-integrations/catalogue/fellow`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{subdomain}.fellow.app`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Workspace subdomain | the person |  |  | The part of your Fellow address before .fellow.app. |
| `apiKey` | API key | the person, secret |  |  | From User settings, Developer tools; it reads what you can see in Fellow. The Developer API needs a paid plan, and a workspace admin enables it. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.recordings.list(…)`

`POST /api/v1/recordings` · [docs](<https://developers.fellow.ai/reference/apps_developer_api_api_get_recordings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pagination` | body | an object with `page_size?` (an integer) | no | page\_size: 20 by default, 1 to 50. |
| `filters` | body | an object with `event_guid?` (a string), `created_at_start?` (a string), `created_at_end?` (a string), `updated_at_start?` (a string), `updated_at_end?` (a string), `channel_id?` (a string), `title?` (a string) | no |  |
| `include` | body | an object with `transcript?` (a boolean), `ai_notes?` (a boolean) | no |  |

Yields each record: an object with `id` (a string), `title?` (a string), `created_at?` (a string), `updated_at?` (a string), `started_at?` (a string), `ended_at?` (a string), `note_id?` (a string), `transcript?` (any JSON value).

Paged (`cursor`), read with `for await`.

### `api.recordings.get(…)`

`GET /api/v1/recording/{recording_id}` · [docs](<https://developers.fellow.ai/reference/apps_developer_api_api_get_recording_by_id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `recording_id` | path | a string | yes |  |

Returns an object with `recording` (an object with `id` (a string), `title?` (a string), `created_at?` (a string), `updated_at?` (a string), `started_at?` (a string), `ended_at?` (a string), `note_id?` (a string), `transcript?` (any JSON value)), or `null` when it is not found.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `svix-id` header; a delivery without it is not deduped.
A handshake when the body's `type` is `url_verification` is answered with the body's `challenge` as text; it carries no signature.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/fellow`.
