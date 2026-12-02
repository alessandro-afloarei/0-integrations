# Calendly

Generated from [`src/catalogue/calendly.ts`](../../src/catalogue/calendly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `calendly`, imported from `0-integrations/catalogue/calendly`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.calendly.com/docs/authentication/creating-an-oauth-app
- Base URL: `https://api.calendly.com`

## Sign-in

### OAuth 2

The person consents at `https://auth.calendly.com/oauth/authorize`; the code is exchanged at `https://auth.calendly.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own or your company's Calendly account: an app for other Calendly users connects with the OAuth 2 sign-in, as Calendly asks. Give it the scopes users:read, event_types:read and scheduled_events:write. An organization admin's token reaches everyone in the organization. |

- Scopes asked: `users:read`, `event_types:read`, `scheduled_events:write`.
- Refresh: a grant with a refresh token is refreshed at `https://auth.calendly.com/oauth/token`.
- Revoke: none declared.

```ts
import { calendly } from '0-integrations/catalogue/calendly';

// In integrations({ ... }):
entries: [calendly],
oauth: { calendly: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/calendly; the person starts with a form posted to https://app.example.com/api/integrations/connect/calendly.
const api = await app.open(calendly, connectionId, owner);
const answer = await api?.eventTypes.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own or your company's Calendly account: an app for other Calendly users connects with the OAuth 2 sign-in, as Calendly asks. Give it the scopes users:read, event_types:read and scheduled_events:write. An organization admin's token reaches everyone in the organization. |

```ts
import { calendly } from '0-integrations/catalogue/calendly';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(calendly, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/calendly.
const api = await app.open(calendly, connectionId, owner);
const answer = await api?.eventTypes.list();
```

## Operations

A key ending in `?` may be missing or null.

### `eventTypes.list`

`GET /event_types` · [docs](https://developer.calendly.com/api-docs/calendly-api/event-types/list-event-types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `organization` | query | a string | no | The organization's URI. |
| `user` | query | a string | no | The user's URI. |
| `active` | query | a boolean | no |  |
| `count` | query | an integer | no | 20 by default, at most 100. |

Give every argument of at least one set: `organization`; or `user`.

Returns an object with `collection` (a list, each an object with `uri` (a string), `name?` (a string), `active` (a boolean), `slug?` (a string), `scheduling_url` (a string), `duration` (a number), `created_at` (a string), `updated_at` (a string)).

Paged (`nextUrl`): a walk reads the records at `collection`.

### `scheduledEvents.list`

`GET /scheduled_events` · [docs](https://developer.calendly.com/api-docs/calendly-api/scheduled-events/list-scheduled-events)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user` | query | a string | no | The user's URI; alone, only your own events. |
| `organization` | query | a string | no | The organization's URI (an admin or owner). |
| `invitee_email` | query | a string | no |  |
| `status` | query | a string, one of `active`, `canceled` | no |  |
| `min_start_time` | query | a string | no |  |
| `max_start_time` | query | a string | no |  |
| `count` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `collection` (a list, each an object with `uri` (a string), `name?` (a string), `status` (a string), `start_time` (a string), `end_time` (a string), `event_type` (a string), `created_at` (a string), `updated_at` (a string)).

Paged (`nextUrl`): a walk reads the records at `collection`.

### `scheduledEvents.get`

`GET /scheduled_events/{uuid}` · [docs](https://developer.calendly.com/api-docs/calendly-api/scheduled-events/get-scheduled-event)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `uuid` | path | a string | yes |  |

Returns an object with `resource` (an object with `uri` (a string), `name?` (a string), `status` (a string), `start_time` (a string), `end_time` (a string), `event_type` (a string), `created_at` (a string), `updated_at` (a string)), or null when it is not found.

### `invitees.create`

`POST /invitees` · [docs](https://developer.calendly.com/api-docs/calendly-api/scheduled-events/create-event-invitee)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_type` | body | a string | yes | The event type's URI. |
| `start_time` | body | a string | yes | In UTC. |
| `invitee` | body | an object with `email` (a string), `timezone` (a string), `name?` (a string), `first_name?` (a string), `last_name?` (a string) | yes |  |
| `location` | body | any JSON value | no |  |
| `questions_and_answers` | body | a list, each any JSON value | no |  |
| `event_guests` | body | a list, each a string | no | At most 10. |

Give every argument of at least one set: `invitee.name`; or `invitee.first_name`.

Returns an object with `resource` (an object with `uri` (a string), `email` (a string), `name` (a string), `status` (a string), `event` (a string), `timezone?` (a string), `created_at` (a string), `updated_at` (a string)).

## Webhook

HMAC-SHA256 of `{timestamp}.{body}`, hex, in the `calendly-webhook-signature` header, any of its `v1` pieces.
The timestamp, in the `t` piece, is checked for age.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/calendly` once `webhooks: { secrets: { calendly: secret } }` holds the secret.
