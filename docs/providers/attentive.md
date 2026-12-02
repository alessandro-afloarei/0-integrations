# Attentive

Generated from [`src/catalogue/attentive.ts`](../../src/catalogue/attentive.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `attentive`, imported from `0-integrations/catalogue/attentive`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.attentive.com/docs/authentication
- Base URL: `https://api.attentivemobile.com`

## Sign-in

### OAuth 2

The person consents at `https://ui.attentivemobile.com/integrations/oauth-install`; the code is exchanged at `https://api.attentivemobile.com/v1/authorization-codes/tokens`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Attentive account: the API key of a custom app you create in Attentive, with Write on Subscribers, Custom Events and Custom Attributes. An app for other Attentive accounts connects with the OAuth 2 sign-in, as Attentive requires of public apps. |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.attentivemobile.com/v1/authorization-codes/tokens`.
- Revoke: none declared.

```ts
import { attentive } from '0-integrations/catalogue/attentive';

// In integrations({ ... }):
entries: [attentive],
oauth: { attentive: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/attentive; the person starts with a form posted to https://app.example.com/api/integrations/connect/attentive.
const api = await app.open(attentive, connectionId, owner);
const answer = await api?.subscriptions.create({ user: … });
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Attentive account: the API key of a custom app you create in Attentive, with Write on Subscribers, Custom Events and Custom Attributes. An app for other Attentive accounts connects with the OAuth 2 sign-in, as Attentive requires of public apps. |

```ts
import { attentive } from '0-integrations/catalogue/attentive';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(attentive, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/attentive.
const api = await app.open(attentive, connectionId, owner);
const answer = await api?.subscriptions.create({ user: … });
```

## Operations

A key ending in `?` may be missing or null.

### `subscriptions.create`

`POST /v1/subscriptions` · [docs](https://docs.attentive.com/reference/addsubscriptions)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user` | body | an object with `phone?` (a string), `email?` (a string) | yes | The phone number in E.164 format, or the email; no page says whether this re-subscribes a person who unsubscribed. |
| `signUpSourceId` | body | a string | no | An API sign-up unit's id, from the Sign-up Units tab. |
| `locale` | body | an object with `language` (a string), `country` (a string) | no | ISO 639-1 and ISO 3166-1 alpha-2 codes; with subscriptionType it must match exactly one API sign-up unit. |
| `subscriptionType` | body | a string, one of `MARKETING`, `TRANSACTIONAL` | no |  |
| `singleOptIn` | body | a boolean | no | true opts the subscriber in silently: no "Reply Y" text; the mandatory legal message is still sent. |

Give every argument of at least one set: `signUpSourceId` and `user.phone`; or `signUpSourceId` and `user.email`; or `locale` and `subscriptionType` and `user.phone`; or `locale` and `subscriptionType` and `user.email`.

Returns an object with `subscriptionResponses?` (a list, each an object with `subscription?` (an object with `type?` (a string), `channel?` (a string)), `subscriptionCreationStatus?` (a string)).

### `users.create`

`POST /v2/user/attributes` · [docs](https://docs.attentive.com/reference/postuserattributes)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `identifiers` | body | an object with `phone?` (a string), `email?` (a string), `clientUserId?` (a string) | no |  |
| `attributes` | body | an object with `firstName?` (a string), `lastName?` (a string), `custom?` (any JSON value) | no | custom: up to 100 custom attributes, each a number, boolean, string, date or enum value. |

Give every argument of at least one set: `identifiers.email`; or `identifiers.phone`; or `identifiers.clientUserId`.

Returns an object with `success?` (a boolean), `message?` (a string).

### `events.create`

`POST /v1/events/custom` · [docs](https://docs.attentive.com/reference/postcustomevents)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | a string | yes | The event type, case sensitive. |
| `user` | body | an object with `phone?` (a string), `email?` (a string), `externalIdentifiers?` (an object with `clientUserId?` (a string)) | yes | An external identifier must already be associated with a phone or email. |
| `properties` | body | any JSON value | no |  |
| `externalEventId` | body | a string | no |  |
| `occurredAt` | body | a string | no | RFC 3339 with a UTC offset; an event older than 12 hours triggers no journey. |

Give every argument of at least one set: `user.phone`; or `user.email`; or `user.externalIdentifiers.clientUserId`.

Returns the answer as the provider sends it: the entry declares no shape.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-attentive-hmac-sha256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/attentive` once `webhooks: { secrets: { attentive: secret } }` holds the secret.
