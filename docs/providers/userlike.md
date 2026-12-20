# Userlike

Generated from [`src/catalogue/userlike.ts`](../../src/catalogue/userlike.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.lime-connect.com/developers/api/json>
- Import: `import { userlike } from '0-integrations/catalogue/userlike'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.userlike.com/api/um/v3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | Organization API token | the user, secret | For your own Lime Connect account, on the Enterprise plan: the organization authentication token under API in your Dashboard. It acts as the account's owner and can also change and delete conversations and contacts (a whole list at once included), add and delete notes, and change and delete operators. |
| `operatorId` | API operator id | the user, optional | Optional: the id of an operator whose role limits what the token may do (a dedicated API operator); left blank, calls run as the account owner. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.conversations.list(…)`

`GET /conversations/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results per page, at most 100. |

Yields `{ id: integer; status?: string; subject?: string; organization_id?: integer; operator_assigned_to?: integer; um_widget?: { id?: integer; name?: string }; created_at?: string; updated_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.conversations.get(…)`

`GET /conversations/{id}/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; status?: string; subject?: string; organization_id?: integer; operator_assigned_to?: integer; um_widget?: { id?: integer; name?: string }; created_at?: string; updated_at?: string }` (or `null` on 404).

### `api.messages.list(…)`

`GET /conversations/{id}/messages/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `limit` | query | `integer` | no | Results per page, at most 100. |

Yields `{ id: string; conversation_id?: integer; type?: string; body?: unknown; sender?: { id?: integer; type?: string }; sent_at?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.contacts.list(…)`

`GET /contact_identities/` · [docs](<https://docs.lime-connect.com/developers/api/json>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Results per page, at most 100. |

Yields `{ id: integer; name?: string; email?: string; phone_number?: string; mobile_number?: string; external_customer_id?: string; created_at?: string }`.

Paged (`nextUrl`), read with `for await`.
