# Resend

Generated from [`src/catalogue/resend.ts`](../../src/catalogue/resend.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://resend.com/docs/api-reference/introduction>
- Id: `resend`, imported from `0-integrations/catalogue/resend`
- Categories: mail
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.resend.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.resend` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### OAuth 2

The person consents at `https://api.resend.com/oauth/authorize`; the code is exchanged at `https://api.resend.com/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/resend`.
- Scopes asked: `full_access`.
- Refresh: a grant with a refresh token is refreshed at `https://api.resend.com/oauth/token`.
- Revoke: RFC 7009 at `https://api.resend.com/oauth/revoke`, sending the refresh token.

### Key

Offered in place of the first sign-in by `signInWith(resend, 'key')` in `entries`.

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Resend team: a Full access key (a Sending access key cannot read emails or domains). It sends mail from the team's verified domains, and every send counts toward the plan's email quotas. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.emails.list(…)`

`GET /emails` · [docs](<https://resend.com/docs/api-reference/emails/list-emails>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |

Yields each record: an object with `id` (a string), `message_id?` (a string), `from?` (a string), `to?` (a list, each a string), `subject?` (a string), `created_at?` (a string), `last_event?` (a string).

Paged (`last`), read with `for await`.

### `api.emails.get(…)`

`GET /emails/{id}` · [docs](<https://resend.com/docs/api-reference/emails/retrieve-email>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `message_id?` (a string), `from?` (a string), `to?` (a list, each a string), `subject?` (a string), `created_at?` (a string), `last_event?` (a string), or `null` when it is not found.

### `api.domains.list(…)`

`GET /domains` · [docs](<https://resend.com/docs/api-reference/domains/list-domains>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | At most 100; without it every domain is returned in one page. |

Yields each record: an object with `id` (a string), `name?` (a string), `status?` (a string), `created_at?` (a string), `region?` (a string).

Paged (`last`), read with `for await`.

### `api.emails.create(…)`

`POST /emails` · [docs](<https://resend.com/docs/api-reference/emails/send-email>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | body | a string | yes | The sender, an address or "Name \<address\>". |
| `to` | body | a list, each a string | yes | A list of recipient addresses, one to 50. |
| `subject` | body | a string | yes |  |
| `html` | body | a string | no |  |
| `text` | body | a string | no |  |
| `idempotency-key` | header | a string | no | Up to 256 characters, unique per send: within 24 hours a repeat of a finished send answers as the first did; a 409 if the body differs or the first is in progress. |

Returns an object with `id` (a string).

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `svix-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/resend`.
