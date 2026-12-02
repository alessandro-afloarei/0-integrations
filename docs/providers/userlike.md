# Userlike

Generated from [`src/catalogue/userlike.ts`](../../src/catalogue/userlike.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.lime-connect.com/developers/api/json>
- Id: `userlike`, imported from `0-integrations/catalogue/userlike`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.userlike.com/api/um/v3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `authorization` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | Organization API token | the person, secret |  |  | For your own Lime Connect account, on the Enterprise plan: the organization authentication token under API in your Dashboard. It acts as the account's owner and can also change and delete conversations and contacts (a whole list at once included), add and delete notes, and change and delete operators. |
| `operatorId` | API operator id | the person, optional |  |  | Optional: the id of an operator whose role limits what the token may do (a dedicated API operator); left blank, calls run as the account owner. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.conversations.list(…)`

`GET /conversations/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results per page, at most 100. |

Yields each record: an object with `id` (an integer), `status?` (a string), `subject?` (a string), `organization_id?` (an integer), `operator_assigned_to?` (an integer), `um_widget?` (an object with `id?` (an integer), `name?` (a string)), `created_at?` (a string), `updated_at?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{id}/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `subject?` (a string), `organization_id?` (an integer), `operator_assigned_to?` (an integer), `um_widget?` (an object with `id?` (an integer), `name?` (a string)), `created_at?` (a string), `updated_at?` (a string), or `null` when it is not found.

### `api.messages.list(…)`

`GET /conversations/{id}/messages/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `limit` | query | an integer | no | Results per page, at most 100. |

Yields each record: an object with `id` (a string), `conversation_id?` (an integer), `type?` (a string), `body?` (any JSON value), `sender?` (an object with `id?` (an integer), `type?` (a string)), `sent_at?` (a string).

Paged (`nextUrl`), read with `for await`.

### `api.contacts.list(…)`

`GET /contact_identities/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Results per page, at most 100. |

Yields each record: an object with `id` (an integer), `name?` (a string), `email?` (a string), `phone_number?` (a string), `mobile_number?` (a string), `external_customer_id?` (a string), `created_at?` (a string).

Paged (`nextUrl`), read with `for await`.
