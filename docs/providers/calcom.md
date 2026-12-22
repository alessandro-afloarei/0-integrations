# Cal.com

Generated from [`src/catalogue/calcom.ts`](../../src/catalogue/calcom.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://cal.com/docs/api-reference/v2/introduction>
- Import: `import { calcom } from '0-integrations/catalogue/calcom'`
- Categories: calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cal.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Under Settings, then Security (cal\_live\_… for live data, cal\_… in test mode). Cal.com recommends OAuth for an app other people use; its OAuth clients wait for Cal.com's review. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.eventTypes.list(…)`

`GET /v2/event-types` · [docs](<https://cal.com/docs/api-reference/v2/event-types/list-event-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cal-api-version` | header | `"2026-06-12"` | yes | The API version this operation is written for. |
| `username` | query | `string` | no | The user whose event types are listed. |

Returns `{ status: string; data: { id: number; title: string; slug: string; lengthInMinutes: number; hidden: boolean; ownerId: number; bookingUrl: string }[] }`.

### `api.bookings.list(…)`

`GET /v2/bookings` · [docs](<https://cal.com/docs/api-reference/v2/bookings/get-all-bookings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cal-api-version` | header | `"2026-05-01"` | yes | The API version this operation is written for. |
| `eventTypeId` | query | `string` | no | An event type's id. |
| `limit` | query | `number` | no | 50 by default, at most 100. |

Yields `{ uid: string; title: string; status: string; start: string; end: string; eventType: { id: number }; createdAt: string; updatedAt?: string }`.

Paged (`cursor`), read with `for await`.

### `api.bookings.get(…)`

`GET /v2/bookings/{bookingUid}` · [docs](<https://cal.com/docs/api-reference/v2/bookings/get-a-booking>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `bookingUid` | path | `string` | yes |

Returns `{ status: string; data: unknown }`.

### `api.bookings.create(…)`

`POST /v2/bookings` · [docs](<https://cal.com/docs/api-reference/v2/bookings/create-a-booking>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start` | body | `string` | yes | ISO 8601, in UTC. |
| `attendee` | body | `{ name: string; timeZone: string; email?: string; phoneNumber?: string; language?: string }` | yes |  |
| `eventTypeId` | body | `number` | no |  |
| `eventTypeSlug` | body | `string` | no |  |
| `username` | body | `string` | no |  |
| `teamSlug` | body | `string` | no |  |
| `organizationSlug` | body | `string` | no |  |
| `usernames` | body | `string[]` | no | A dynamic group booking: 2 to 20 hosts, no event type. |
| `guests` | body | `string[]` | no | Guest emails. |
| `lengthInMinutes` | body | `number` | no |  |
| `location` | body | `unknown` | no |  |
| `bookingFieldsResponses` | body | `unknown` | no |  |
| `emailVerificationCode` | body | `string` | no | Required when the event type has email verification on. |

Require at least one set: `eventTypeId`; or `eventTypeSlug` and `username`; or `eventTypeSlug` and `teamSlug`; or `usernames`.

Returns `{ status: string; data: unknown }`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-cal-signature-256`.

Webhook endpoint: `<baseUrl>/webhooks/calcom`.
