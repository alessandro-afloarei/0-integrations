# Trengo

Generated from [`src/catalogue/trengo.ts`](../../src/catalogue/trengo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.trengo.com/docs/rate-limiting>
- Import: `import { trengo } from '0-integrations/catalogue/trengo'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://app.trengo.com/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Made in Trengo under Settings \> Integrations \> Rest API: a personal API key (trpat\_), which acts as you with your permissions, or a service account key (trsa\_), a separate user for an integration. Keys without either prefix stop working after 31 January 2027. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.tickets.list(…)`

`GET /tickets` · [docs](<https://developers.trengo.com/reference/list-all-tickets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no | OPEN, ASSIGNED, CLOSED or INVALID. |
| `contact_id` | query | `integer` | no |  |
| `sort` | query | `string` | no | Orders by the last message; date orders oldest first. -date by default. |
| `updated_at_gt` | query | `string` | no | Only tickets updated after this date and time. |
| `page` | query | `string` | no | The page number, 1 by default. |

Returns `{ data: { id: integer; status?: string; subject?: string; contact_id?: integer; user_id?: integer; team_id?: integer; created_at?: string; closed_at?: string }[] }`.

### `api.tickets.get(…)`

`GET /tickets/{ticket_id}` · [docs](<https://developers.trengo.com/reference/get-a-ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticket_id` | path | `integer` | yes |

Returns `{ id: integer; status?: string; subject?: string; contact_id?: integer; user_id?: integer; team_id?: integer; created_at?: string; closed_at?: string }`.

### `api.tickets.create(…)`

`POST /tickets` · [docs](<https://developers.trengo.com/reference/create-a-ticket>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `channel_id` | body | `integer` | yes |
| `contact_id` | body | `string` | yes |
| `subject` | body | `string` | no |

Returns `{ id: integer; status?: string; subject?: string; contact_id?: integer; user_id?: integer; team_id?: integer; created_at?: string; closed_at?: string }`.

### `api.messages.list(…)`

`GET /tickets/{ticket_id}/messages` · [docs](<https://developers.trengo.com/reference/list-all-messages>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `ticket_id` | path | `integer` | yes |

Yields `{ id: integer; ticket_id?: integer; type?: string; body_type?: string; message?: unknown; created_at?: string; contact?: { id?: integer; full_name?: string; email?: string }; agent?: { id?: integer; full_name?: string; email?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.messages.create(…)`

`POST /tickets/{ticket_id}/messages` · [docs](<https://developers.trengo.com/reference/send-a-message>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `ticket_id` | path | `integer` | yes |  |
| `message` | body | `string` | yes | May contain HTML when sending emails. |
| `internal_note` | body | `boolean` | no | true keeps the message an internal note: the customer does not get it. |
| `subject` | body | `string` | no | Emails only; Trengo prepends Re: when replying to a ticket. |

Returns `{ message: { id: integer; message?: unknown; ticket?: { id?: integer } } }`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.trengo.com/reference/list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `term` | query | `string` | no | Finds a contact by email, phone number or name. |
| `page` | query | `string` | no | The page number, 1 by default. |

Returns provider response as-is (or `null` when empty).
