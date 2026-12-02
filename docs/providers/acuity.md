# Acuity Scheduling

Generated from [`src/catalogue/acuity.ts`](../../src/catalogue/acuity.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.acuityscheduling.com/docs/oauth2>
- Id: `acuity`, imported from `0-integrations/catalogue/acuity`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://acuityscheduling.com/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.acuity` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://acuityscheduling.com/oauth2/authorize`; the code is exchanged at `https://acuityscheduling.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/acuity`.
- Scopes asked: `api-v1`.
- Refresh: a grant with a refresh token is refreshed at `https://acuityscheduling.com/oauth2/token`.
- Revoke: a request the app's OAuth client signs, `POST https://acuityscheduling.com/oauth2/disconnect`, with the access token; `{clientId}` is the app's OAuth client id.

### Key

Offered in place of the first sign-in by `signInWith(acuity, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, user `{userId}` and password `{apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `userId` | User ID | the person |  |  | Your numeric User ID, under Integrations in Acuity. |
| `apiKey` | API key | the person, secret |  |  | Under Integrations in Acuity: for one Acuity account. An app that many Acuity users connect to uses the OAuth 2 sign-in, as Acuity recommends. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.appointmentTypes.list(…)`

`GET /appointment-types` · [docs](<https://developers.acuityscheduling.com/reference/appointment-types>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `includeDeleted` | query | a boolean | no |  |

Returns a list, each an object with `id` (an integer), `name?` (a string), `active?` (a string), `duration?` (an integer), `type?` (a string), `private?` (a boolean), `category?` (a string), `calendarIDs?` (a list, each an integer).

### `api.appointments.list(…)`

`GET /appointments` · [docs](<https://developers.acuityscheduling.com/reference/get-appointments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | an integer | no | The most appointments answered: 100 by default (one answer, unpaged). |
| `minDate` | query | a string | no |  |
| `maxDate` | query | a string | no |  |
| `calendarID` | query | an integer | no |  |
| `appointmentTypeID` | query | an integer | no |  |
| `canceled` | query | a boolean | no | Canceled appointments only; left out by default. |

Returns a list, each an object with `id` (an integer), `datetime?` (a string), `endTime?` (a string), `type?` (a string), `appointmentTypeID?` (an integer), `calendarID?` (an integer), `email?` (a string), `confirmationPage?` (a string).

### `api.appointments.get(…)`

`GET /appointments/{id}` · [docs](<https://developers.acuityscheduling.com/reference/get-appointments-id>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `datetime?` (a string), `endTime?` (a string), `type?` (a string), `appointmentTypeID?` (an integer), `calendarID?` (an integer), `email?` (a string), `confirmationPage?` (a string), or `null` when it is not found.

### `api.appointments.create(…)`

`POST /appointments` · [docs](<https://developers.acuityscheduling.com/reference/post-appointments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `datetime` | body | a string | yes |  |
| `appointmentTypeID` | body | an integer | yes |  |
| `firstName` | body | a string | yes |  |
| `lastName` | body | a string | yes |  |
| `email` | body | a string | yes |  |
| `calendarID` | body | an integer | no |  |
| `phone` | body | a string | no |  |
| `timezone` | body | a string | no |  |
| `certificate` | body | a string | no |  |
| `fields` | body | a list, each any JSON value | no |  |
| `noEmail` | query | a boolean | no | true sends no confirmation email or SMS. |

Returns an object with `id` (an integer), `datetime?` (a string), `endTime?` (a string), `type?` (a string), `appointmentTypeID?` (an integer), `calendarID?` (an integer), `email?` (a string), `confirmationPage?` (a string).

## Webhook

HMAC-SHA256 of the raw body, base64, in the `x-acuity-signature` header.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/acuity`.
