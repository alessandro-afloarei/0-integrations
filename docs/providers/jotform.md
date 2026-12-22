# Jotform

Generated from [`src/catalogue/jotform.ts`](../../src/catalogue/jotform.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.jotform.com/docs/>
- Import: `import { jotform } from '0-integrations/catalogue/jotform'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `apikey` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | API URL | the user | `api.jotform.com` | `api.jotform.com`, `eu-api.jotform.com`, `hipaa-api.jotform.com` | api.jotform.com for standard use, eu-api.jotform.com for EU, hipaa-api.jotform.com for HIPAA. An Enterprise domain is not supported. |
| `apiKey` | API key | the user, secret |  |  | From My Account \> API: Create a new API Key. Calls a day are limited by plan (1,000 for Starter, 100,000 for Gold; Enterprise has none). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.forms.list(…)`

`GET /user/forms` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `number` | no | 20 by default, at most 1000. |

Yields `{ id: string; title?: string; status?: string; url?: string; count?: string; created_at?: string; updated_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.forms.get(…)`

`GET /form/{id}` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The form id, the number in the form's URL. |

Returns `{ content: unknown }`.

### `api.submissions.list(…)`

`GET /form/{id}/submissions` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The form id, the number in the form's URL. |
| `limit` | query | `number` | no | 20 by default, at most 1000. |

Yields `{ id: string; form_id?: string; status?: string; new?: string; created_at?: string; updated_at?: string; answers?: unknown }`.

Paged (`offset`), read with `for await`.

### `api.submissions.get(…)`

`GET /submission/{id}` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes | The submission id. |

Returns `{ content: { id: string; form_id?: string; status?: string; new?: string; created_at?: string; updated_at?: string; answers?: unknown } }`.
