# Tally

Generated from [`src/catalogue/tally.ts`](../../src/catalogue/tally.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.tally.so/api-reference/api-keys>
- Import: `import { tally } from '0-integrations/catalogue/tally'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.tally.so`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Settings \> API keys. It is tied to your own user: it has your permissions and reaches all of your resources, and stops working if you leave the organization it was made in. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.forms.list(…)`

`GET /forms` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `number` | no | 50 by default, at most 500. |

Yields `{ id: string; name: string; workspaceId: string; status: string; numberOfSubmissions: number; isClosed: boolean; createdAt: string; updatedAt: string }`.

Paged (`page`), read with `for await`.

### `api.forms.get(…)`

`GET /forms/{formId}` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `formId` | path | `string` | yes |

Returns `{ id: string; name: string; workspaceId: string; status: string; numberOfSubmissions: number; isClosed: boolean; createdAt: string; updatedAt: string }` (or `null` on 404).

### `api.submissions.list(…)`

`GET /forms/{formId}/submissions` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/submissions/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `formId` | path | `string` | yes |  |
| `limit` | query | `integer` | no | 50 by default, at most 500. |

Yields `{ id: string; formId?: string; isCompleted?: boolean; submittedAt?: string; responses?: unknown }`.

Paged (`page`), read with `for await`.

### `api.submissions.get(…)`

`GET /forms/{formId}/submissions/{submissionId}` · [docs](<https://developers.tally.so/api-reference/endpoint/forms/submissions/get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `formId` | path | `string` | yes |
| `submissionId` | path | `string` | yes |

Returns `{ submission: { id: string; formId?: string; isCompleted?: boolean; submittedAt?: string; responses?: unknown } }` (or `null` on 404).
