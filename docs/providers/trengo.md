# Trengo

Generated from [`src/catalogue/trengo.ts`](../../src/catalogue/trengo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.trengo.com/docs/rate-limiting>
- Id: `trengo`, imported from `0-integrations/catalogue/trengo`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.trengo.com/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Made in Trengo under Settings \> Integrations \> Rest API: a personal API key (trpat\_), which acts as you with your permissions, or a service account key (trsa\_), a separate user for an integration. Keys without either prefix stop working after 31 January 2027. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://developers.trengo.com/reference/list-all-tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | OPEN, ASSIGNED, CLOSED or INVALID. |
| `contact_id` | query | an integer | no |  |
| `sort` | query | a string | no | Orders by the last message; date orders oldest first. -date by default. |
| `updated_at_gt` | query | a string | no | Only tickets updated after this date and time. |
| `page` | query | a string | no | The page number, 1 by default. |

Returns an object with `data` (a list, each an object with `id` (an integer), `status?` (a string), `subject?` (a string), `contact_id?` (an integer), `user_id?` (an integer), `team_id?` (an integer), `created_at?` (a string), `closed_at?` (a string)).

### `api.tickets.get(…)`

`GET /tickets/{ticket_id}` · [docs](<https://developers.trengo.com/reference/get-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `status?` (a string), `subject?` (a string), `contact_id?` (an integer), `user_id?` (an integer), `team_id?` (an integer), `created_at?` (a string), `closed_at?` (a string).

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://developers.trengo.com/reference/create-a-ticket>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `channel_id` | body | an integer | yes |  |
| `contact_id` | body | a string | yes |  |
| `subject` | body | a string | no |  |

Returns an object with `id` (an integer), `status?` (a string), `subject?` (a string), `contact_id?` (an integer), `user_id?` (an integer), `team_id?` (an integer), `created_at?` (a string), `closed_at?` (a string).

### `api.messages.list(…)`

`GET /tickets/{ticket_id}/messages` · [docs](<https://developers.trengo.com/reference/list-all-messages>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |

Yields each record: an object with `id` (an integer), `ticket_id?` (an integer), `type?` (a string), `body_type?` (a string), `message?` (any JSON value), `created_at?` (a string), `contact?` (an object with `id?` (an integer), `full_name?` (a string), `email?` (a string)), `agent?` (an object with `id?` (an integer), `full_name?` (a string), `email?` (a string)).

Paged (`nextUrl`), read with `for await`.

### `api.messages.create(…)`

`POST /tickets/{ticket_id}/messages` · [docs](<https://developers.trengo.com/reference/send-a-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | an integer | yes |  |
| `message` | body | a string | yes | May contain HTML when sending emails. |
| `internal_note` | body | a boolean | no | true keeps the message an internal note: the customer does not get it. |
| `subject` | body | a string | no | Emails only; Trengo prepends Re: when replying to a ticket. |

Returns an object with `message` (an object with `id` (an integer), `message?` (any JSON value), `ticket?` (an object with `id?` (an integer))).

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.trengo.com/reference/list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | a string | no | Finds a contact by email, phone number or name. |
| `page` | query | a string | no | The page number, 1 by default. |

Returns the answer as the provider sends it, or `null` when it is empty.
