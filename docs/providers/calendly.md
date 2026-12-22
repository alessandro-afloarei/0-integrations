# Calendly

Generated from [`src/catalogue/calendly.ts`](../../src/catalogue/calendly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.calendly.com/docs/authentication/creating-an-oauth-app>
- Import: `import { calendly } from '0-integrations/catalogue/calendly'`
- Categories: calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.calendly.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.calendly` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://auth.calendly.com/oauth/authorize`; the code is exchanged at `https://auth.calendly.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/calendly`.
- Scopes: `users:read`, `event_types:read`, `scheduled_events:write`.
- Refresh: `https://auth.calendly.com/oauth/token`.
- Revoke: client-authenticated `POST https://auth.calendly.com/oauth/revoke` with refresh token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(calendly, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own or your company's Calendly account: an app for other Calendly users connects with the OAuth 2 sign-in, as Calendly asks. Give it the scopes users:read, event\_types:read and scheduled\_events:write. An organization admin's token reaches everyone in the organization. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.eventTypes.list(…)`

`GET /event_types` · [docs](<https://developer.calendly.com/api-docs/calendly-api/event-types/list-event-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization` | query | `string` | no | The organization's URI. |
| `user` | query | `string` | no | The user's URI. |
| `active` | query | `boolean` | no |  |
| `count` | query | `integer` | no | 20 by default, at most 100. |

Require at least one set: `organization`; or `user`.

Yields `{ uri: string; name?: string; active: boolean; slug?: string; scheduling_url: string; duration: number; created_at: string; updated_at: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.scheduledEvents.list(…)`

`GET /scheduled_events` · [docs](<https://developer.calendly.com/api-docs/calendly-api/scheduled-events/list-scheduled-events>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user` | query | `string` | no | The user's URI; alone, only your own events. |
| `organization` | query | `string` | no | The organization's URI (an admin or owner). |
| `invitee_email` | query | `string` | no |  |
| `status` | query | `string` (`active`, `canceled`) | no |  |
| `min_start_time` | query | `string` | no |  |
| `max_start_time` | query | `string` | no |  |
| `count` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ uri: string; name?: string; status: string; start_time: string; end_time: string; event_type: string; created_at: string; updated_at: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.scheduledEvents.get(…)`

`GET /scheduled_events/{uuid}` · [docs](<https://developer.calendly.com/api-docs/calendly-api/scheduled-events/get-scheduled-event>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `uuid` | path | `string` | yes |

Returns `{ resource: { uri: string; name?: string; status: string; start_time: string; end_time: string; event_type: string; created_at: string; updated_at: string } }` (or `null` on 404).

### `api.invitees.create(…)`

`POST /invitees` · [docs](<https://developer.calendly.com/api-docs/calendly-api/scheduled-events/create-event-invitee>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_type` | body | `string` | yes | The event type's URI. |
| `start_time` | body | `string` | yes | In UTC. |
| `invitee` | body | `{ email: string; timezone: string; name?: string; first_name?: string; last_name?: string }` | yes |  |
| `location` | body | `unknown` | no |  |
| `questions_and_answers` | body | `unknown[]` | no |  |
| `event_guests` | body | `string[]` | no | At most 10. |

Require at least one set: `invitee.name`; or `invitee.first_name`.

Returns `{ resource: { uri: string; email: string; name: string; status: string; event: string; timezone?: string; created_at: string; updated_at: string } }`.

## Webhook

HMAC-SHA256 of `{timestamp}.{body}` (hex) in `calendly-webhook-signature`, any `v1` piece.
Timestamp in `t` piece (checked for age).

Webhook endpoint: `<baseUrl>/webhooks/calendly`.
