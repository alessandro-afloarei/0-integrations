# DevRev

Generated from [`src/catalogue/devrev.ts`](../../src/catalogue/devrev.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developer.devrev.ai/about/authentication>
- Import: `import { devrev } from '0-integrations/catalogue/devrev'`
- Categories: support
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.devrev.ai`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Personal access token | the user, secret | For your own DevRev organization: Settings \> Account \> Personal Access Token. It has your privileges on DevRev and the validity you set. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.works.list(…)`

`GET /works.list` · [docs](<https://developer.devrev.ai/api-reference/works/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `string` | no | `ticket` for tickets (also `issue`, `opportunity`, `task`). |
| `limit` | query | `integer` | no | 50 by default. |

Yields `{ id: string; type: string; title: string; display_id?: string; stage?: { name?: string }; severity?: string; created_date?: string; modified_date?: string }`.

Paged (`cursor`), read with `for await`.

### `api.works.get(…)`

`GET /works.get` · [docs](<https://developer.devrev.ai/api-reference/works/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | query | `string` | yes |

Returns `{ work: { id: string; type: string; title: string; display_id?: string; stage?: { name?: string }; severity?: string; created_date?: string; modified_date?: string } }` (or `null` on 404).

### `api.works.create(…)`

`POST /works.create` · [docs](<https://developer.devrev.ai/api-reference/works/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | `"ticket"` | yes |  |
| `title` | body | `string` | yes |  |
| `applies_to_part` | body | `string` | yes | The part the ticket applies to. |
| `owned_by` | body | `string[]` | yes | The users that own the ticket. |
| `body` | body | `string` | no |  |
| `rev_org` | body | `string` | no |  |
| `reported_by` | body | `string[]` | no |  |
| `severity` | body | `string` (`blocker`, `high`, `low`, `medium`) | no |  |

Returns `{ work: { id: string; type: string; title: string; display_id?: string; stage?: { name?: string }; severity?: string; created_date?: string; modified_date?: string } }`.

### `api.works.update(…)`

`POST /works.update` · [docs](<https://developer.devrev.ai/api-reference/works/update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | `string` | yes |  |
| `type` | body | `"ticket"` | no |  |
| `title` | body | `string` | no |  |
| `body` | body | `string` | no |  |
| `stage` | body | `{ name?: string }` | no |  |
| `owned_by` | body | `{ set: string[] }` | no |  |
| `severity` | body | `string` (`blocker`, `high`, `low`, `medium`) | no | With `type` `ticket`. |

Returns `{ work: { id: string; type: string; title: string; display_id?: string; stage?: { name?: string }; severity?: string; created_date?: string; modified_date?: string } }`.

### `api.timelineEntries.list(…)`

`GET /timeline-entries.list` · [docs](<https://developer.devrev.ai/api-reference/timeline-entries/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object` | query | `string` | yes | The ticket's ID. |
| `limit` | query | `integer` | no | A page may hold fewer entries, even none, before the last. |

Yields `{ id: string; type: string; object: string; body?: unknown; visibility?: string; created_by?: { id?: string; display_name?: string }; created_date?: string }`.

Paged (`cursor`), read with `for await`.

### `api.timelineEntries.create(…)`

`POST /timeline-entries.create` · [docs](<https://developer.devrev.ai/api-reference/timeline-entries/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | `"timeline_comment"` | yes |  |
| `object` | body | `string` | yes | The ticket's ID. |
| `body` | body | `string` | no |  |
| `visibility` | body | `string` (`external`, `internal`, `private`, `public`) | no | `external` (the default) is visible to the customer; `internal` to your organization only; `private` to the creator. |

Returns `{ timeline_entry: { id: string; type: string; object: string; body?: unknown; visibility?: string; created_by?: { id?: string; display_name?: string }; created_date?: string } }`.

### `api.revUsers.list(…)`

`GET /rev-users.list` · [docs](<https://developer.devrev.ai/api-reference/rev-users/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no | Rev users with this email. |
| `limit` | query | `integer` | no | 50 by default. |

Yields `{ id: string; display_id?: string; display_name?: string; full_name?: string; email?: string; rev_org?: { id?: string; display_name?: string }; created_date?: string; modified_date?: string }`.

Paged (`cursor`), read with `for await`.
