# Patreon

Generated from [`src/catalogue/patreon.ts`](../../src/catalogue/patreon.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.patreon.com/#oauth>
- Id: `patreon`, imported from `0-integrations/catalogue/patreon`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://www.patreon.com/api/oauth2/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.patreon` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://www.patreon.com/oauth2/authorize`; the code is exchanged at `https://www.patreon.com/api/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/patreon`.
- Scopes asked: `identity`, `campaigns`, `campaigns.members`.
- Refresh: a grant with a refresh token is refreshed at `https://www.patreon.com/api/oauth2/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(patreon, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Creator's Access Token | the person, secret |  |  | For your own campaign: the Creator's Access Token of the client you registered on the Clients \& API Keys page, which reads the creator account that registered it. An app for other creators connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://docs.patreon.com/#apiv2-resource-endpoints>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `fields[campaign]` | query | a string | no | The attributes to return, comma-separated: name, vanity. |

Returns an object with `data` (a list, each an object with `id` (a string), `type?` (a string), `attributes?` (an object with `name?` (a string), `vanity?` (a string))).

### `api.members.list(…)`

`GET /campaigns/{campaign_id}/members` · [docs](<https://docs.patreon.com/#apiv2-resource-endpoints>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | path | a string | yes | A campaign's id, from campaigns.list. |
| `fields[member]` | query | a string | no | The attributes to return, comma-separated: full\_name, email (with campaigns.members\[email\]), patron\_status, last\_charge\_status, last\_charge\_date, next\_charge\_date, currently\_entitled\_amount\_cents, pledge\_relationship\_start. |
| `page[count]` | query | an integer | no | At most 1000 for most endpoints. |

Yields each record: an object with `id` (a string), `type?` (a string), `attributes?` (an object with `full_name?` (a string), `email?` (a string), `patron_status?` (a string), `last_charge_status?` (a string), `last_charge_date?` (a string), `next_charge_date?` (a string), `currently_entitled_amount_cents?` (an integer)).

Paged (`cursor`), read with `for await`.

### `api.members.get(…)`

`GET /members/{member_id}` · [docs](<https://docs.patreon.com/#apiv2-resource-endpoints>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `member_id` | path | a string | yes | The member's id (a UUID), not the user's. |
| `fields[member]` | query | a string | no | The attributes to return, comma-separated: full\_name, email (with campaigns.members\[email\]), patron\_status, last\_charge\_status, last\_charge\_date, next\_charge\_date, currently\_entitled\_amount\_cents, pledge\_relationship\_start. |

Returns an object with `data` (an object with `id` (a string), `type?` (a string), `attributes?` (an object with `full_name?` (a string), `email?` (a string), `patron_status?` (a string), `last_charge_status?` (a string), `last_charge_date?` (a string), `next_charge_date?` (a string), `currently_entitled_amount_cents?` (an integer))).
