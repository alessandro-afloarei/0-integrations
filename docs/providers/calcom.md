# Cal.com

Generated from [`src/catalogue/calcom.ts`](../../src/catalogue/calcom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://cal.com/docs/api-reference/v2/introduction>
- Id: `calcom`, imported from `0-integrations/catalogue/calcom`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.cal.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Under Settings, then Security (cal\_live\_… for live data, cal\_… in test mode). Cal.com recommends OAuth for an app other people use; its OAuth clients wait for Cal.com's review. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.eventTypes.list(…)`

`GET /v2/event-types` · [docs](<https://cal.com/docs/api-reference/v2/event-types/list-event-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cal-api-version` | header | `2026-06-12` | yes | The API version this operation is written for. |
| `username` | query | a string | no | The user whose event types are listed. |

Returns an object with `status` (a string), `data` (a list, each an object with `id` (a number), `title` (a string), `slug` (a string), `lengthInMinutes` (a number), `hidden` (a boolean), `ownerId` (a number), `bookingUrl` (a string)).

### `api.bookings.list(…)`

`GET /v2/bookings` · [docs](<https://cal.com/docs/api-reference/v2/bookings/get-all-bookings>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `cal-api-version` | header | `2026-05-01` | yes | The API version this operation is written for. |
| `eventTypeId` | query | a string | no | An event type's id. |
| `limit` | query | a number | no | 50 by default, at most 100. |

Yields each record: an object with `uid` (a string), `title` (a string), `status` (a string), `start` (a string), `end` (a string), `eventType` (an object with `id` (a number)), `createdAt` (a string), `updatedAt?` (a string).

Paged (`cursor`), read with `for await`.

### `api.bookings.get(…)`

`GET /v2/bookings/{bookingUid}` · [docs](<https://cal.com/docs/api-reference/v2/bookings/get-a-booking>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `bookingUid` | path | a string | yes |  |

Returns an object with `status` (a string), `data` (any JSON value).

### `api.bookings.create(…)`

`POST /v2/bookings` · [docs](<https://cal.com/docs/api-reference/v2/bookings/create-a-booking>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start` | body | a string | yes | ISO 8601, in UTC. |
| `attendee` | body | an object with `name` (a string), `timeZone` (a string), `email?` (a string), `phoneNumber?` (a string), `language?` (a string) | yes |  |
| `eventTypeId` | body | a number | no |  |
| `eventTypeSlug` | body | a string | no |  |
| `username` | body | a string | no |  |
| `teamSlug` | body | a string | no |  |
| `organizationSlug` | body | a string | no |  |
| `usernames` | body | a list, each a string | no | A dynamic group booking: 2 to 20 hosts, no event type. |
| `guests` | body | a list, each a string | no | Guest emails. |
| `lengthInMinutes` | body | a number | no |  |
| `location` | body | any JSON value | no |  |
| `bookingFieldsResponses` | body | any JSON value | no |  |
| `emailVerificationCode` | body | a string | no | Required when the event type has email verification on. |

Give every argument of at least one set: `eventTypeId`; or `eventTypeSlug` and `username`; or `eventTypeSlug` and `teamSlug`; or `usernames`.

Returns an object with `status` (a string), `data` (any JSON value).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-cal-signature-256` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/calcom`.
