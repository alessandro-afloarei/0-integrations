# Customer.io

Generated from [`src/catalogue/customerio.ts`](../../src/catalogue/customerio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.customer.io/accounts/settings/managing-credentials>
- Id: `customerio`, imported from `0-integrations/catalogue/customerio`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.customer.io` | `api.customer.io`, `api-eu.customer.io` | Where the account's data is: api.customer.io for the US, api-eu.customer.io for the EU (a key starting sk\_eu\_). |
| `apiKey` | Private API key | the person, secret |  |  | A private key (sk\_) from Account Settings, API Credentials, which needs the Manage API credentials permission; not one limited to audit logs. It is shown once, and reaches its one workspace. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.segments.list(…)`

`GET /segments` · [docs](<https://docs.customer.io/integrations/api/app/tag/segments/listSegments>)

Returns an object with `segments` (a list, each an object with `id` (an integer), `name?` (a string), `description?` (a string), `type?` (a string), `state?` (a string), `created_at?` (an integer), `updated_at?` (an integer)).

### `api.customers.search(…)`

`POST /customers` · [docs](<https://docs.customer.io/integrations/api/app/tag/customers/getPeopleFilter>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | body | any JSON value | yes | One of and, or, not, segment ({ id }) or attribute ({ field, operator: eq or exists, value }), nested. |
| `limit` | query | an integer | no | 50 by default, at most 1000. |

Yields each record: an object with `cio_id` (a string), `email?` (a string), `id?` (a string).

Paged (`cursor`), read with `for await`.

### `api.customers.get(…)`

`GET /customers/{customer_id}/attributes` · [docs](<https://docs.customer.io/integrations/api/app/tag/customers/getPersonAttributes>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `customer_id` | path | a string | yes | The person's id, or with id\_type their email, phone or cio\_id. |
| `id_type` | query | a string, one of `id`, `email`, `phone`, `cio_id` | no | id by default; email and phone only where the workspace has them as identifiers. |

Returns an object with `customer` (an object with `id?` (a string), `identifiers?` (an object with `cio_id?` (a string), `email?` (a string), `id?` (a string)), `attributes?` (any JSON value)), or `null` when it is not found.

### `api.newsletters.list(…)`

`GET /newsletters` · [docs](<https://docs.customer.io/integrations/api/app/tag/newsletters/listNewsletters>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no |  |
| `sort` | query | a string, one of `asc`, `desc` | no |  |

Yields each record: an object with `id` (an integer), `name?` (a string), `type?` (a string), `send_state?` (a string), `created?` (an integer), `updated?` (an integer), `scheduled_at?` (an integer), `sent_at?` (an integer).

Paged (`cursor`), read with `for await`.

### `api.newsletters.get(…)`

`GET /newsletters/{newsletter_id}` · [docs](<https://docs.customer.io/integrations/api/app/tag/newsletters/getNewsletters>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `newsletter_id` | path | an integer | yes |  |

Returns an object with `newsletter` (an object with `id` (an integer), `name?` (a string), `type?` (a string), `send_state?` (a string), `created?` (an integer), `updated?` (an integer), `scheduled_at?` (an integer), `sent_at?` (an integer)), or `null` when it is not found.

## Webhook

HMAC-SHA256 of `v0:{timestamp}:{body}`, hex, in the `x-cio-signature` header.
The timestamp, in the `x-cio-timestamp` header, is signed, its age not compared.
Each delivery is deduped on the body's `event_id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/customerio`.
