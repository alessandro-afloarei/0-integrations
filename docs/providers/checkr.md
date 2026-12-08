# Checkr

Generated from [`src/catalogue/checkr.ts`](../../src/catalogue/checkr.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.checkr.com/partners/getting-started>
- Id: `checkr`, imported from `0-integrations/catalogue/checkr`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.checkr.com/v1`
- The `oauth` base: `https://api.checkr.com/oauth`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.checkr` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://partners.checkr.com/authorize/{clientId}`; the code is exchanged at `https://api.checkr.com/oauth/tokens`; the access token is sent on every call by HTTP Basic, user `{token}` and an empty password.

Before consenting, the person reads: “Only a Checkr user with the Admin role can connect an existing Checkr account. Its token is an account-level key for your whole Checkr account, valid until revoked: it can read candidates' birth dates, the last four digits of their SSNs, their driver licence numbers, postal addresses, mothers' maiden names and adjudications, read reports with their results, and order new background checks.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/checkr`.
- Scopes asked: none.
- Refresh: a grant with a refresh token is refreshed at `https://api.checkr.com/oauth/tokens`.
- Revoke: a call carrying the access token, `POST /deauthorize` on the `oauth` base (`https://api.checkr.com/oauth`).

### Key

Offered in place of the first sign-in by `signInWith(checkr, 'key')` in `entries`.

The person enters a key, sent on every call by HTTP Basic, user `{apiKey}` and an empty password: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Checkr account: its Customer Agreement bars sharing API keys with your service providers unless Checkr approves it in writing. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.candidates.list(…)`

`GET /candidates` · [docs](<https://docs.checkr.com/apis/openapi/candidates/listofcandidates>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `per_page` | query | an integer | no | 25 by default, at most 100. |
| `custom_id` | query | a string | no |  |

Yields each record: an object with `id` (a string), `custom_id?` (a string), `report_ids?` (a list, each a string), `uri?` (a string).

Paged (`page`), read with `for await`.

### `api.candidates.get(…)`

`GET /candidates/{id}` · [docs](<https://docs.checkr.com/apis/openapi/candidates/getcandidate>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `custom_id?` (a string), `report_ids?` (a list, each a string), `uri?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-checkr-signature` header.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/checkr`.
