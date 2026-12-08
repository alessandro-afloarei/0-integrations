# Zoom

Generated from [`src/catalogue/zoom.ts`](../../src/catalogue/zoom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.zoom.us/docs/integrations/oauth/>
- Id: `zoom`, imported from `0-integrations/catalogue/zoom`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.zoom.us/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.zoom` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://zoom.us/oauth/authorize`; the code is exchanged at `https://zoom.us/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “A Zoom account may require a Marketplace admin to pre-approve the app before you can authorize it.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/zoom`.
- Scopes asked: `meeting:write:meeting`, `meeting:update:meeting`, `meeting:delete:meeting`, `user:read:user`.
- Refresh: a grant with a refresh token is refreshed at `https://zoom.us/oauth/token`.
- Revoke: RFC 7009 at `https://zoom.us/oauth/revoke`, sending the access token.

### Token

Offered in place of the first sign-in by `signInWith(zoom, 'token')` in `entries`.

What the person enters is posted to `https://zoom.us/oauth/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  |  |
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  |  |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.meetings.create(…)`

`POST /users/me/meetings` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/POST/users/%7BuserId%7D/meetings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `topic` | body | a string | no |  |
| `start_time` | body | a string | no | yyyy-MM-ddTHH:mm:ssZ in GMT, or yyyy-MM-ddTHH:mm:ss in `timezone`. |
| `duration` | body | an integer | no | Minutes, from 1 to 1440. |
| `timezone` | body | a string | no | A Zoom time zone ID for `start_time`. |
| `settings` | body | an object with `email_notification?` (a boolean) | no | `email_notification: false` sends no email to alternative hosts and users with scheduling privileges; true by default. |
| `type` | body | an integer | no | 2, a scheduled meeting, by default. |

Returns an object with `id` (an integer), `topic?` (a string), `start_time?` (a string), `duration?` (an integer), `timezone?` (a string), `join_url?` (a string).

### `api.meetings.update(…)`

`PATCH /meetings/{meetingId}` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/PATCH/meetings/%7BmeetingId%7D>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | an integer | yes |  |
| `topic` | body | a string | no |  |
| `start_time` | body | a string | no | yyyy-MM-ddTHH:mm:ssZ in GMT, or yyyy-MM-ddTHH:mm:ss in `timezone`. |
| `duration` | body | an integer | no | Minutes, from 1 to 1440. |
| `timezone` | body | a string | no | A Zoom time zone ID for `start_time`. |
| `settings` | body | an object with `email_notification?` (a boolean) | no | `email_notification: false` sends no email to alternative hosts and users with scheduling privileges; true by default. |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.meetings.delete(…)`

`DELETE /meetings/{meetingId}` · [docs](<https://developers.zoom.us/docs/api/meetings/#tag/meetings/DELETE/meetings/%7BmeetingId%7D>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `meetingId` | path | an integer | yes |  |
| `schedule_for_reminder` | query | a boolean | no | false sends no email; true emails the host and alternative hosts about the cancellation. |

Returns the answer as the provider sends it, or `null` when it is empty.

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}`, hex, in the `x-zm-signature` header after `v0=`.
The timestamp, in the `x-zm-request-timestamp` header, is signed, its age not compared.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/zoom`.
