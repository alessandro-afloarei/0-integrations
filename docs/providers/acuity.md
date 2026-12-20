# Acuity Scheduling

Generated from [`src/catalogue/acuity.ts`](../../src/catalogue/acuity.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.acuityscheduling.com/docs/oauth2>
- Import: `import { acuity } from '0-integrations/catalogue/acuity'`
- Categories: calendar
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://acuityscheduling.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.acuity` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://acuityscheduling.com/oauth2/authorize`; the code is exchanged at `https://acuityscheduling.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/acuity`.
- Scopes: `api-v1`.
- Refresh: `https://acuityscheduling.com/oauth2/token`.
- Revoke: client-authenticated `POST https://acuityscheduling.com/oauth2/disconnect` with access token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(acuity, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call by HTTP Basic, user `{userId}` and password `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `userId` | User ID | the user | Your numeric User ID, under Integrations in Acuity. |
| `apiKey` | API key | the user, secret | Under Integrations in Acuity: for one Acuity account. An app that many Acuity users connect to uses the OAuth 2 sign-in, as Acuity recommends. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.appointmentTypes.list(…)`

`GET /appointment-types` · [docs](<https://developers.acuityscheduling.com/reference/appointment-types>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `includeDeleted` | query | `boolean` | no |

Returns `{ id: integer; name?: string; active?: string; duration?: integer; type?: string; private?: boolean; category?: string; calendarIDs?: integer[] }[]`.

### `api.appointments.list(…)`

`GET /appointments` · [docs](<https://developers.acuityscheduling.com/reference/get-appointments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | `integer` | no | The most appointments answered: 100 by default (one answer, unpaged). |
| `minDate` | query | `string` | no |  |
| `maxDate` | query | `string` | no |  |
| `calendarID` | query | `integer` | no |  |
| `appointmentTypeID` | query | `integer` | no |  |
| `canceled` | query | `boolean` | no | Canceled appointments only; left out by default. |

Returns `{ id: integer; datetime?: string; endTime?: string; type?: string; appointmentTypeID?: integer; calendarID?: integer; email?: string; confirmationPage?: string }[]`.

### `api.appointments.get(…)`

`GET /appointments/{id}` · [docs](<https://developers.acuityscheduling.com/reference/get-appointments-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; datetime?: string; endTime?: string; type?: string; appointmentTypeID?: integer; calendarID?: integer; email?: string; confirmationPage?: string }` (or `null` on 404).

### `api.appointments.create(…)`

`POST /appointments` · [docs](<https://developers.acuityscheduling.com/reference/post-appointments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `datetime` | body | `string` | yes |  |
| `appointmentTypeID` | body | `integer` | yes |  |
| `firstName` | body | `string` | yes |  |
| `lastName` | body | `string` | yes |  |
| `email` | body | `string` | yes |  |
| `calendarID` | body | `integer` | no |  |
| `phone` | body | `string` | no |  |
| `timezone` | body | `string` | no |  |
| `certificate` | body | `string` | no |  |
| `fields` | body | `unknown[]` | no |  |
| `noEmail` | query | `boolean` | no | true sends no confirmation email or SMS. |

Returns `{ id: integer; datetime?: string; endTime?: string; type?: string; appointmentTypeID?: integer; calendarID?: integer; email?: string; confirmationPage?: string }`.

## Webhook

HMAC-SHA256 of the raw body (base64) in `x-acuity-signature`.

Webhook endpoint: `<baseUrl>/webhooks/acuity`.
