# Attentive

Generated from [`src/catalogue/attentive.ts`](../../src/catalogue/attentive.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.attentive.com/docs/authentication>
- Import: `import { attentive } from '0-integrations/catalogue/attentive'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.attentivemobile.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.attentive` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://ui.attentivemobile.com/integrations/oauth-install`; the code is exchanged at `https://api.attentivemobile.com/v1/authorization-codes/tokens`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/attentive`.
- Scopes: none.
- Refresh: `https://api.attentivemobile.com/v1/authorization-codes/tokens`.
- Revoke: none declared.

### Key

Use `signInWith(attentive, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Attentive account: the API key of a custom app you create in Attentive, with Write on Subscribers, Custom Events and Custom Attributes. An app for other Attentive accounts connects with the OAuth 2 sign-in, as Attentive requires of public apps. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.subscriptions.create(…)`

`POST /v1/subscriptions` · [docs](<https://docs.attentive.com/reference/addsubscriptions>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user` | body | `{ phone?: string; email?: string }` | yes | The phone number in E.164 format, or the email; no page says whether this re-subscribes a person who unsubscribed. |
| `signUpSourceId` | body | `string` | no | An API sign-up unit's id, from the Sign-up Units tab. |
| `locale` | body | `{ language: string; country: string }` | no | ISO 639-1 and ISO 3166-1 alpha-2 codes; with subscriptionType it must match exactly one API sign-up unit. |
| `subscriptionType` | body | `string` (`MARKETING`, `TRANSACTIONAL`) | no |  |
| `singleOptIn` | body | `boolean` | no | true opts the subscriber in silently: no "Reply Y" text; the mandatory legal message is still sent. |

Require at least one set: `signUpSourceId` and `user.phone`; or `signUpSourceId` and `user.email`; or `locale` and `subscriptionType` and `user.phone`; or `locale` and `subscriptionType` and `user.email`.

Returns `{ subscriptionResponses?: { subscription?: { type?: string; channel?: string }; subscriptionCreationStatus?: string }[] }`.

### `api.users.create(…)`

`POST /v2/user/attributes` · [docs](<https://docs.attentive.com/reference/postuserattributes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `identifiers` | body | `{ phone?: string; email?: string; clientUserId?: string }` | no |  |
| `attributes` | body | `{ firstName?: string; lastName?: string; custom?: unknown }` | no | custom: up to 100 custom attributes, each a number, boolean, string, date or enum value. |

Require at least one set: `identifiers.email`; or `identifiers.phone`; or `identifiers.clientUserId`.

Returns `{ success?: boolean; message?: string }`.

### `api.events.create(…)`

`POST /v1/events/custom` · [docs](<https://docs.attentive.com/reference/postcustomevents>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | `string` | yes | The event type, case sensitive. |
| `user` | body | `{ phone?: string; email?: string; externalIdentifiers?: { clientUserId?: string } }` | yes | An external identifier must already be associated with a phone or email. |
| `properties` | body | `unknown` | no |  |
| `externalEventId` | body | `string` | no |  |
| `occurredAt` | body | `string` | no | RFC 3339 with a UTC offset; an event older than 12 hours triggers no journey. |

Require at least one set: `user.phone`; or `user.email`; or `user.externalIdentifiers.clientUserId`.

Returns provider response as-is (or `null` when empty).

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-attentive-hmac-sha256`.

Webhook endpoint: `<baseUrl>/webhooks/attentive`.
