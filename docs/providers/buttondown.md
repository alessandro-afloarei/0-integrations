# Buttondown

Generated from [`src/catalogue/buttondown.ts`](../../src/catalogue/buttondown.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `buttondown`, imported from `0-integrations/catalogue/buttondown`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.buttondown.com/api-authentication
- Base URL: `https://api.buttondown.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Manage your keys under API, Keys. A key other than the primary one needs subscriber_access and email_access set to write; no call here needs sending_access. |

```ts
import { buttondown } from '0-integrations/catalogue/buttondown';

// In integrations({ ... }):
entries: [buttondown],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/buttondown.
const api = await app.open(buttondown, connectionId, owner);
const answer = await api?.tags.list();
```

## Operations

A key ending in `?` may be missing or null.

### `tags.list`

`GET /tags` · [docs](https://docs.buttondown.com/api-tags-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page_size` | query | an integer | no | Results a page, 100 by default. |

Returns an object with `results` (a list, each an object with `id` (a string), `name` (a string), `color` (a string), `creation_date` (a string), `description?` (a string)).

Paged (`nextUrl`): a walk reads the records at `results`.

### `subscribers.list`

`GET /subscribers` · [docs](https://docs.buttondown.com/api-subscribers-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | query | a string | no | Subscribers whose email address contains the given string. |
| `tag` | query | a string | no | Subscribers with this tag. |
| `type` | query | a string | no | Subscribers of this type (regular, unsubscribed, unactivated, …). |

Returns an object with `results` (a list, each an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string)).

Paged (`nextUrl`): a walk reads the records at `results`.

### `subscribers.get`

`GET /subscribers/{id_or_email}` · [docs](https://docs.buttondown.com/api-subscribers-retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | a string | yes | The ID or email address of the subscriber. |

Returns an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string), or null when it is not found.

### `subscribers.create`

`POST /subscribers` · [docs](https://docs.buttondown.com/api-subscribers-create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email_address` | body | a string | yes |  |
| `tags` | body | a list, each a string | no | Tag names; a tag that does not exist is created, which needs a plan with tags. |
| `notes` | body | a string | no |  |
| `metadata` | body | any JSON value | no |  |
| `type` | body | `regular` | no | Skips the confirmation email: "disable it on a per-subscriber basis by providing a type of regular". |

Returns an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string).

### `subscribers.update`

`PATCH /subscribers/{id_or_email}` · [docs](https://docs.buttondown.com/api-subscribers-update)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id_or_email` | path | a string | yes | The ID or email address of the subscriber. |
| `email_address` | body | a string | no |  |
| `tags` | body | a list, each a string | no |  |
| `notes` | body | a string | no |  |
| `metadata` | body | any JSON value | no |  |
| `type` | body | a string, one of `regular`, `unsubscribed` | no | regular reactivates an unsubscribed subscriber with no confirmation email; unsubscribed applies only to an active subscriber and cancels a premium one's Stripe subscription. |

Returns an object with `id` (a string), `email_address` (a string), `type` (a string), `tags` (a list, each a string), `creation_date` (a string), `notes?` (a string), `metadata?` (any JSON value), `unsubscription_date?` (a string).

### `emails.list`

`GET /emails` · [docs](https://docs.buttondown.com/api-emails-list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | Emails with this status (draft, scheduled, sent, …). |

Returns an object with `results` (a list, each an object with `id` (a string), `subject` (a string), `status` (a string), `creation_date` (a string), `modification_date` (a string), `absolute_url` (a string), `publish_date?` (a string), `slug?` (a string)).

Paged (`nextUrl`): a walk reads the records at `results`.

### `emails.get`

`GET /emails/{id}` · [docs](https://docs.buttondown.com/api-emails-retrieve)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `subject` (a string), `status` (a string), `creation_date` (a string), `modification_date` (a string), `absolute_url` (a string), `publish_date?` (a string), `slug?` (a string), or null when it is not found.

### `emails.create`

`POST /emails` · [docs](https://docs.buttondown.com/api-emails-create)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `subject` | body | a string | yes |  |
| `status` | body | `draft` | yes |  |
| `body` | body | a string | no | Markdown or HTML. |

Returns an object with `id` (a string), `subject` (a string), `status` (a string), `creation_date` (a string), `modification_date` (a string), `absolute_url` (a string), `publish_date?` (a string), `slug?` (a string).

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-buttondown-signature` header after `sha256=`.
Each delivery is deduped on `id`.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/buttondown` once `webhooks: { secrets: { buttondown: secret } }` holds the secret.
