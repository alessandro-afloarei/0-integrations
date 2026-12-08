# Buttondown

Generated from [`src/catalogue/buttondown.ts`](../../src/catalogue/buttondown.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.buttondown.com/api-authentication>
- Id: `buttondown`, imported from `0-integrations/catalogue/buttondown`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.buttondown.com/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header as `Token {apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Manage your keys under API, Keys. A key other than the primary one needs subscriber\_access and email\_access set to write; no call here needs sending\_access. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tags.list(…)`

`GET /tags` · [docs](<https://docs.buttondown.com/api-tags-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | Results a page, 100 by default. |

Yields each record: an object with `id` (a string), `name` (a string), `color` (a string), `creation_date` (a string), `description?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.list(…)`

`GET /subscribers` · [docs](<https://docs.buttondown.com/api-subscribers-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | query | a string | no | Subscribers whose email address contains the given string. |
| `tag` | query | a string | no | Subscribers with this tag. |
| `type` | query | a string | no | Subscribers of this type (regular, unsubscribed, unactivated, …). |

Yields each record: an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.subscribers.get(…)`

`GET /subscribers/{id_or_email}` · [docs](<https://docs.buttondown.com/api-subscribers-retrieve>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | a string | yes | The ID or email address of the subscriber. |

Returns an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string), or `null` when it is not found.

### `api.subscribers.create(…)`

`POST /subscribers` · [docs](<https://docs.buttondown.com/api-subscribers-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | body | a string | yes |  |
| `tags` | body | a list, each a string | no | Tag names; a tag that does not exist is created, which needs a plan with tags. |
| `notes` | body | a string | no |  |
| `metadata` | body | any JSON value | no |  |
| `type` | body | `regular` | no | Skips the confirmation email: "disable it on a per-subscriber basis by providing a type of regular". |

Returns an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string).

### `api.subscribers.update(…)`

`PATCH /subscribers/{id_or_email}` · [docs](<https://docs.buttondown.com/api-subscribers-update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | a string | yes | The ID or email address of the subscriber. |
| `email_address` | body | a string | no |  |
| `tags` | body | a list, each a string | no |  |
| `notes` | body | a string | no |  |
| `metadata` | body | any JSON value | no |  |
| `type` | body | a string, one of `regular`, `unsubscribed` | no | regular reactivates an unsubscribed subscriber with no confirmation email; unsubscribed applies only to an active subscriber and cancels a premium one's Stripe subscription. |

Returns an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string).

### `api.emails.list(…)`

`GET /emails` · [docs](<https://docs.buttondown.com/api-emails-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | Emails with this status (draft, scheduled, sent, …). |

Yields each record: an object with `id` (a string), `subject` (a string), `status` (a string), `creation_date` (a string), `modification_date` (a string), `absolute_url` (a string), `publish_date?` (a string), `slug?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.emails.get(…)`

`GET /emails/{id}` · [docs](<https://docs.buttondown.com/api-emails-retrieve>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `subject` (a string), `status` (a string), `creation_date` (a string), `modification_date` (a string), `absolute_url` (a string), `publish_date?` (a string), `slug?` (a string), or `null` when it is not found.

### `api.emails.create(…)`

`POST /emails` · [docs](<https://docs.buttondown.com/api-emails-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | a string | yes |  |
| `status` | body | `draft` | yes |  |
| `body` | body | a string | no | Markdown or HTML. |

Returns an object with `id` (a string), `subject` (a string), `status` (a string), `creation_date` (a string), `modification_date` (a string), `absolute_url` (a string), `publish_date?` (a string), `slug?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-buttondown-signature` header after `sha256=`.
Each delivery is deduped on the body's `id`; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/buttondown`.
