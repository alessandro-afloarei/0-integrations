# SavvyCal

Generated from [`src/catalogue/savvycal.ts`](../../src/catalogue/savvycal.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.savvycal.com/developers/authentication>
- Import: `import { savvycal } from '0-integrations/catalogue/savvycal'`
- Categories: calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.savvycal.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.savvycal` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://savvycal.com/oauth/authorize`; the code is exchanged at `https://savvycal.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/savvycal`.
- Scopes: none.
- Refresh: `https://savvycal.com/oauth/token`.
- Revoke: none declared.

### Key

Use `signInWith(savvycal, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For testing and controlling your own SavvyCal account (pt\_secret\_…, from Developer Settings): an app acting for other people connects with the OAuth 2 sign-in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.links.list(…)`

`GET /v1/links` · [docs](<https://docs.savvycal.com/developers/v1/api/list-scheduling-links>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `state` | query | `string` (`active`, `pending`, `disabled`, `archived`) | no | Active, pending and disabled links when left out. |
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; name: string; slug: string; state: string; default_duration: integer; private_name?: string; description?: string }`.

Paged (`cursor`), read with `for await`.

### `api.events.list(…)`

`GET /v1/events` · [docs](<https://docs.savvycal.com/developers/v1/api/list-events>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `link` | query | `string` | no | A link ID, or any (the default). |
| `period` | query | `string` (`past`, `upcoming`, `fixed`, `all`) | no | upcoming by default; fixed filters by time only with both from and until. |
| `from` | query | `string` | no | YYYY-MM-DD, the first day, with period fixed. |
| `until` | query | `string` | no | YYYY-MM-DD, the last day, with period fixed. |
| `time_zone` | query | `string` | no | An IANA zone for from and until; your own by default. |
| `state` | query | `string` (`all`, `any`, `confirmed`, `canceled`, `awaiting_reschedule`, `awaiting_checkout`, `checkout_expired`, `awaiting_approval`, `declined`, `tentative`) | no |  |
| `limit` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id: string; summary: string; state: string; start_at: string; end_at: string; url: string; created_at: string; link?: { id?: string } }`.

Paged (`cursor`), read with `for await`.

### `api.events.get(…)`

`GET /v1/events/{event_id}` · [docs](<https://docs.savvycal.com/developers/v1/api/get-event>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `event_id` | path | `string` | yes | The event's ID or UUID. |

Returns `{ id: string; summary: string; state: string; start_at: string; end_at: string; url: string; created_at: string; link?: { id?: string } }` (or `null` on 404).

### `api.events.create(…)`

`POST /v1/links/{link_id}/events` · [docs](<https://docs.savvycal.com/developers/v1/api/create-event>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `link_id` | path | `string` | yes |  |
| `email` | body | `string` | yes |  |
| `start_at` | body | `string` | yes |  |
| `end_at` | body | `string` | yes |  |
| `time_zone` | body | `string` | yes |  |
| `display_name` | body | `string` | no | The full name, on a link that asks for one name. |
| `first_name` | body | `string` | no | On a link that asks for first and last name separately; other links ignore it. |
| `last_name` | body | `string` | no | On a link that asks for first and last name separately; other links ignore it. |
| `phone_number` | body | `string` | no |  |
| `fields` | body | `unknown` | no | Answers to the link's custom fields. |

Require at least one set: `display_name`; or `first_name` and `last_name`.

Returns `{ id: string; summary: string; state: string; start_at: string; end_at: string; url: string; created_at: string; link?: { id?: string } }`.
