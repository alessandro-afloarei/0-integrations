# Wistia

Generated from [`src/catalogue/wistia.ts`](../../src/catalogue/wistia.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.wistia.com/docs/authenticating-with-oauth2>
- Id: `wistia`, imported from `0-integrations/catalogue/wistia`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.wistia.com/modern`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.wistia` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://app.wistia.com/oauth/authorize`; the code is exchanged at `https://api.wistia.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

Before consenting, the person reads: “Only an account's Managers and Owners can authorize it.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/wistia`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.wistia.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.wistia.com/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(wistia, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | An API token the Account Owner makes in Account Settings \> API, with the Read all folder and media data permission. It reaches every folder and media of the account. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.medias.list(…)`

`GET /medias` · [docs](<https://docs.wistia.com/reference/get_medias>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | At most 100, also the default. |
| `folder_id` | query | a string | no | A folder's hashed id: only its media. |

Yields each record: an object with `id` (an integer), `hashed_id?` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `created?` (a string), `updated?` (a string), `duration?` (a number).

Paged (`page`), read with `for await`.

### `api.medias.get(…)`

`GET /medias/{mediaHashedId}` · [docs](<https://docs.wistia.com/reference/get_medias-mediahashedid>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `mediaHashedId` | path | a string | yes |  |

Returns an object with `id` (an integer), `hashed_id?` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `created?` (a string), `updated?` (a string), `duration?` (a number).

### `api.folders.list(…)`

`GET /folders` · [docs](<https://docs.wistia.com/reference/get_folders>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | At most 100, also the default. |

Yields each record: an object with `id` (an integer), `hashed_id?` (a string), `name?` (a string), `description?` (a string), `media_count?` (an integer), `created?` (a string), `updated?` (a string), `public?` (a boolean).

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-wistia-signature` header.
Each delivery is deduped on the body's `uuid`, each event of `events` on its own; an event without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/wistia`.
