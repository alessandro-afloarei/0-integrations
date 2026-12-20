# Zoom

Generated from [`src/catalogue/zoom.ts`](../../src/catalogue/zoom.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.zoom.us/docs/integrations/oauth/>
- Import: `import { zoom } from '0-integrations/catalogue/zoom'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.zoom.us/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.zoom` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://zoom.us/oauth/authorize`; the code is exchanged at `https://zoom.us/oauth/token`; the access token is sent as a Bearer token in `authorization`.

Before consenting, the user reads: “A Zoom account may require a Marketplace admin to pre-approve the app before you can authorize it.”

- Redirect URI: `<baseUrl>/callback/zoom`.
- Scopes: `meeting:write:meeting`, `meeting:update:meeting`, `user:read:user`.
- Optional scope sets (`withScopes`): `read` (`meeting:read:list_meetings`, `meeting:read:meeting`, `cloud_recording:read:list_user_recordings`); `delete` (`meeting:delete:meeting`).
- Refresh: `https://zoom.us/oauth/token`.
- Revoke: RFC 7009 at `https://zoom.us/oauth/revoke`, sending access token.

### Token

Use `signInWith(zoom, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://zoom.us/oauth/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by |
|---|---|---|
| `accountId` | Account ID | the user |
| `clientId` | Client ID | the user |
| `clientSecret` | Client secret | the user, secret |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.meetings.list(…)`

`GET /users/{userId}/meetings` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/GET/users/%7BuserId%7D/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | `string` | yes | `me` for a user-managed OAuth 2 app; a user ID or email address for an admin-managed app or the Server-to-Server token. |
| `type` | query | `string` (`scheduled`, `live`, `upcoming`, `upcoming_meetings`, `previous_meetings`) | no | scheduled by default. |
| `from` | query | `string` | no | yyyy-mm-dd. |
| `to` | query | `string` | no | yyyy-mm-dd. |
| `timezone` | query | `string` | no | The time zone of `from` and `to`. |
| `page_size` | query | `integer` | no |  |

Yields `{ id: integer; topic?: string; start_time?: string; duration?: integer; timezone?: string; join_url?: string; uuid?: string; type?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.meetings.get(…)`

`GET /meetings/{meetingId}` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/GET/meetings/%7BmeetingId%7D>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `meetingId` | path | `integer` | yes |

Returns `{ id: integer; topic?: string; start_time?: string; duration?: integer; timezone?: string; join_url?: string }`.

### `api.recordings.list(…)`

`GET /users/{userId}/recordings` · [docs](<https://developers.zoom.us/docs/api/meetings/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | `string` | yes | `me` for a user-managed OAuth 2 app; a user ID or email address for an admin-managed app or the Server-to-Server token. |
| `from` | query | `string` | no | yyyy-mm-dd UTC; today by default; at most a month before `to`. |
| `to` | query | `string` | no | yyyy-mm-dd. |
| `page_size` | query | `integer` | no |  |

Yields `{ uuid: string; id?: integer; topic?: string; start_time?: string; duration?: integer; recording_count?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.meetings.create(…)`

`POST /users/{userId}/meetings` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/POST/users/%7BuserId%7D/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | `string` | yes | `me` for a user-managed OAuth 2 app; a user ID or email address for an admin-managed app or the Server-to-Server token. |
| `topic` | body | `string` | no |  |
| `start_time` | body | `string` | no | yyyy-MM-ddTHH:mm:ssZ in GMT, or yyyy-MM-ddTHH:mm:ss in `timezone`. |
| `duration` | body | `integer` | no | Minutes, from 1 to 1440. |
| `timezone` | body | `string` | no | A Zoom time zone ID for `start_time`. |
| `settings` | body | `{ email_notification?: boolean }` | no | `email_notification: false` sends no email to alternative hosts and users with scheduling privileges; true by default. |
| `type` | body | `integer` | no | 2, a scheduled meeting, by default. |

Returns `{ id: integer; topic?: string; start_time?: string; duration?: integer; timezone?: string; join_url?: string }`.

### `api.meetings.update(…)`

`PATCH /meetings/{meetingId}` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/PATCH/meetings/%7BmeetingId%7D>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | `integer` | yes |  |
| `topic` | body | `string` | no |  |
| `start_time` | body | `string` | no | yyyy-MM-ddTHH:mm:ssZ in GMT, or yyyy-MM-ddTHH:mm:ss in `timezone`. |
| `duration` | body | `integer` | no | Minutes, from 1 to 1440. |
| `timezone` | body | `string` | no | A Zoom time zone ID for `start_time`. |
| `settings` | body | `{ email_notification?: boolean }` | no | `email_notification: false` sends no email to alternative hosts and users with scheduling privileges; true by default. |

Returns provider response as-is (or `null` when empty).

### `api.meetings.delete(…)`

`DELETE /meetings/{meetingId}` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/DELETE/meetings/%7BmeetingId%7D>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | `integer` | yes |  |
| `schedule_for_reminder` | query | `boolean` | no | `true` emails the host and alternative hosts that the meeting was cancelled; `false` sends no email. |

Returns provider response as-is (or `null` when empty) (or `null` on 404).

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}` (hex) in `x-zm-signature` after `v0=`.
Timestamp in `x-zm-request-timestamp` (checked for age).
Deduped on body `payload.signature`; deliveries without it are not deduped.
Handshake when the body's `event` is `endpoint.url_validation` echoes body `payload.plainToken` plus hex HMAC-SHA256 under `encryptedToken`.
Deauthorization when the body's `event` is `app_deauthorized`: removes matching OAuth 2 grants across owners before `onDelivery` by account `payload.user_id`, preserving grants authorized after `payload.deauthorization_time` (or first receipt if absent).

Webhook endpoint: `<baseUrl>/webhooks/zoom`.
