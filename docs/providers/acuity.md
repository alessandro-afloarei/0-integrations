# Acuity Scheduling

Generated from [`src/catalogue/acuity.ts`](../../src/catalogue/acuity.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `acuity`, imported from `0-integrations/catalogue/acuity`
- Categories: calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.acuityscheduling.com/docs/oauth2
- Base URL: `https://acuityscheduling.com/api/v1`

## Sign-in

### OAuth 2

The person consents at `https://acuityscheduling.com/oauth2/authorize`; the code is exchanged at `https://acuityscheduling.com/oauth2/token`.

- Scopes asked: `api-v1`.
- Refresh: a grant with a refresh token is refreshed at `https://acuityscheduling.com/oauth2/token`.
- Revoke: a request the app's OAuth client signs, `POST https://acuityscheduling.com/oauth2/disconnect`, with the access token.

```ts
import { acuity } from '0-integrations/catalogue/acuity';

// In integrations({ ... }):
entries: [acuity],
oauth: { acuity: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/acuity; the person starts with a form posted to https://app.example.com/api/integrations/connect/acuity.
const api = await app.open(acuity, connectionId, owner);
const answer = await api?.appointmentTypes.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `userId` | User ID | the person |  |  | Your numeric User ID, under Integrations in Acuity. |
| `apiKey` | API key | the person, secret |  |  | Under Integrations in Acuity: for one Acuity account. An app that many Acuity users connect to uses the OAuth 2 sign-in, as Acuity recommends. |

```ts
import { acuity } from '0-integrations/catalogue/acuity';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(acuity, 'key')],

// The person's form posts { secret: { apiKey }, values: { userId } } to https://app.example.com/api/integrations/connect/acuity.
const api = await app.open(acuity, connectionId, owner);
const answer = await api?.appointmentTypes.list();
```

## Operations

A key ending in `?` may be missing or null.

### `appointmentTypes.list`

`GET /appointment-types` · [docs](https://developers.acuityscheduling.com/reference/appointment-types)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `includeDeleted` | query | a boolean | no |  |

Returns a list, each an object with `id` (an integer), `name?` (a string), `active?` (a string), `duration?` (an integer), `type?` (a string), `private?` (a boolean), `category?` (a string), `calendarIDs?` (a list, each an integer).

### `appointments.list`

`GET /appointments` · [docs](https://developers.acuityscheduling.com/reference/get-appointments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `max` | query | an integer | no | The most appointments answered: 100 by default (one answer, unpaged). |
| `minDate` | query | a string | no |  |
| `maxDate` | query | a string | no |  |
| `calendarID` | query | an integer | no |  |
| `appointmentTypeID` | query | an integer | no |  |
| `canceled` | query | a boolean | no | Canceled appointments only; left out by default. |

Returns a list, each an object with `id` (an integer), `datetime?` (a string), `endTime?` (a string), `type?` (a string), `appointmentTypeID?` (an integer), `calendarID?` (an integer), `email?` (a string), `confirmationPage?` (a string).

### `appointments.get`

`GET /appointments/{id}` · [docs](https://developers.acuityscheduling.com/reference/get-appointments-id)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `datetime?` (a string), `endTime?` (a string), `type?` (a string), `appointmentTypeID?` (an integer), `calendarID?` (an integer), `email?` (a string), `confirmationPage?` (a string), or null when it is not found.

### `appointments.create`

`POST /appointments` · [docs](https://developers.acuityscheduling.com/reference/post-appointments)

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

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/acuity` once `webhooks: { secrets: { acuity: secret } }` holds the secret.
