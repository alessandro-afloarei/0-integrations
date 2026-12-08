# Okta

Generated from [`src/catalogue/okta.ts`](../../src/catalogue/okta.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.okta.com/docs/guides/implement-oauth-for-okta/main/>
- Id: `okta`, imported from `0-integrations/catalogue/okta`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{domain}/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.okta` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://{domain}/oauth2/v1/authorize`; the code is exchanged at `https://{domain}/oauth2/v1/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Okta domain | the person |  |  | Your org's Okta domain, from the menu under your username in the Admin Console: example.okta.com, example.oktapreview.com or example.okta-emea.com. |

Before consenting, the person reads: “It needs an Okta admin role: it reads the users your role lets you see, their profiles (addresses and phone numbers included) and credentials, and the groups with their members.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/okta`.
- Scopes asked: `okta.users.read`, `okta.groups.read`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://{domain}/oauth2/v1/token`.
- Revoke: RFC 7009 at `https://{domain}/oauth2/v1/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(okta, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header as `SSWS {token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `domain` | Okta domain | the person |  |  | Your org's Okta domain, from the menu under your username in the Admin Console: example.okta.com, example.oktapreview.com or example.okta-emea.com. |
| `apiToken` | API token | the person, secret |  |  | An Okta API token. It acts with the privileges of the admin who created it, and expires after 30 days unused. Okta recommends OAuth 2.0 instead. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.users.list(…)`

`GET /users` · [docs](<https://developer.okta.com/docs/api/openapi/okta-management/management/tags/user/other/listusers>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The number of results in a page. |

Yields each record: an object with `id` (a string), `status?` (a string), `created?` (a string), `lastUpdated?` (a string), `profile?` (an object with `login?` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string)).

Paged (`linkHeader`), read with `for await`.

### `api.users.get(…)`

`GET /users/{id}` · [docs](<https://developer.okta.com/docs/api/openapi/okta-management/management/tags/user/other/getuser>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The user's id, login or login shortname. |

Returns an object with `id` (a string), `status?` (a string), `created?` (a string), `lastUpdated?` (a string), `profile?` (an object with `login?` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string)).

### `api.groups.list(…)`

`GET /groups` · [docs](<https://developer.okta.com/docs/api/openapi/okta-management/management/tags/group/other/listgroups>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | The number of results in a page. |

Yields each record: an object with `id` (a string), `type?` (a string), `created?` (a string), `lastUpdated?` (a string), `profile?` (an object with `name?` (a string), `description?` (a string)).

Paged (`linkHeader`), read with `for await`.

## Webhook

The `authorization` header is the secret itself.
Each delivery is deduped on the body's `eventId`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/okta`.
