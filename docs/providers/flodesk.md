# Flodesk

Generated from [`src/catalogue/flodesk.ts`](../../src/catalogue/flodesk.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.flodesk.com/#section/Authentication>
- Id: `flodesk`, imported from `0-integrations/catalogue/flodesk`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.flodesk.com/v1`
- The `oauth2` base: `https://api.flodesk.com/oauth2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.flodesk` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.flodesk.com/oauth2/authorize`; the code is exchanged at `https://api.flodesk.com/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Flodesk issues this app's client once it accepts the app as a partner integration. Approving gives the app full access to all API resources of your Flodesk account (its one scope, all).”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/flodesk`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.flodesk.com/oauth2/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(flodesk, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Flodesk account: Flodesk requires OAuth 2 of a partner integration that other members authorize. Create it under My Account, Integrations, API keys, on a paid plan; it is shown once and grants full access to your Flodesk account. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://developers.flodesk.com/#tag/segment/operation/listSegments>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `segment_type?` (a string), `total_active_subscribers?` (an integer), `color?` (a string), `created_at?` (a string).

Paged (`page`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://developers.flodesk.com/#tag/subscriber/operation/listSubscribers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 20 by default, at most 100. |
| `status` | query | a string, one of `active`, `unsubscribed`, `unconfirmed`, `bounced`, `complained`, `cleaned`, `archived` | no |  |
| `segment_id` | query | a string | no | Only subscribers added to this segment. |

Yields each record: an object with `id` (a string), `email?` (a string), `status?` (a string), `first_name?` (a string), `last_name?` (a string), `source?` (a string), `segments?` (a list, each an object with `id?` (a string), `name?` (a string)), `created_at?` (a string).

Paged (`page`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id_or_email}` · [docs](<https://developers.flodesk.com/#tag/subscriber/operation/retrieveSubscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | a string | yes | The subscriber's id or email address. |

Returns an object with `id` (a string), `email?` (a string), `status?` (a string), `first_name?` (a string), `last_name?` (a string), `source?` (a string), `segments?` (a list, each an object with `id?` (a string), `name?` (a string)), `created_at?` (a string), or `null` when it is not found.

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://developers.flodesk.com/#tag/subscriber/operation/createOrUpdateSubscriber>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | body | a string | no |  |
| `id` | body | a string | no |  |
| `first_name` | body | a string | no |  |
| `last_name` | body | a string | no |  |
| `custom_fields` | body | any JSON value | no | Text values keyed by each custom field's key. |
| `double_optin` | body | `false` | no | Fixed to false: "Whether or not to require the subscriber to confirm subscription via email". |

Give every argument of at least one set: `email`; or `id`.

Returns an object with `id` (a string), `email?` (a string), `status?` (a string), `first_name?` (a string), `last_name?` (a string), `source?` (a string), `segments?` (a list, each an object with `id?` (a string), `name?` (a string)), `created_at?` (a string).
