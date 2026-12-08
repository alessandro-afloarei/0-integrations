# PagerDuty

Generated from [`src/catalogue/pagerduty.ts`](../../src/catalogue/pagerduty.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.pagerduty.com/developer/authentication>
- Id: `pagerduty`, imported from `0-integrations/catalogue/pagerduty`
- Categories: monitoring
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.pagerduty.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.pagerduty` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://identity.pagerduty.com/oauth/authorize`; the code is exchanged at `https://identity.pagerduty.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/pagerduty`.
- Scopes asked: `write`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://identity.pagerduty.com/oauth/token`.
- Revoke: none declared.

### Key

Offered in place of the first sign-in by `signInWith(pagerduty, 'key')` in `entries`.

The person enters a key, sent on every call in the `authorization` header as `Token token={token}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | For your own PagerDuty account: an account API token with full access (a read-only one cannot create or update incidents; only account admins make one) or a user API token. An app for other people connects with the OAuth 2 sign-in. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.incidents.list(…)`

`GET /incidents` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/list-incidents>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `service_ids[]` | query | a string | no |  |
| `limit` | query | an integer | no | Results per page, at most 100. |

Yields each record: an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string)).

Paged (`offset`), read with `for await`.

### `api.incidents.get(…)`

`GET /incidents/{id}` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/get-incident>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `incident` (an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string))), or `null` when it is not found.

### `api.incidents.create(…)`

`POST /incidents` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/create-incident>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | header | a string | yes | The email address of a valid user associated with the account making the request. |
| `incident` | body | an object with `type` (a string), `title` (a string), `service` (an object with `id` (a string), `type` (a string)) | yes | `type` is `incident`, `service.type` is `service_reference`. |

Returns an object with `incident` (an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string))).

### `api.incidents.update(…)`

`PUT /incidents/{id}` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/incidents/update-incident>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `from` | header | a string | yes | The email address of a valid user associated with the account making the request. |
| `incident` | body | an object with `type` (a string), `status?` (a string), `title?` (a string), `service?` (an object with `id` (a string), `type` (a string)) | yes | `type` is `incident` or `incident_reference`; `status` is `triggered`, `acknowledged` or `resolved`; `service.type` is `service_reference`. |

Returns an object with `incident` (an object with `id` (a string), `title?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string), `updated_at?` (a string), `service?` (an object with `id?` (a string))).

### `api.services.list(…)`

`GET /services` · [docs](<https://docs.pagerduty.com/developer/api/reference/rest/services/list-services>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results per page, at most 100. |

Yields each record: an object with `id` (a string), `name?` (a string), `status?` (a string), `html_url?` (a string), `created_at?` (a string).

Paged (`offset`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-pagerduty-signature` header, any of its `v1` pieces.
Each delivery is deduped on the body's `event.id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/pagerduty`.
