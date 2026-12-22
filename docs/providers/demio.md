# Demio

Generated from [`src/catalogue/demio.ts`](../../src/catalogue/demio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api-docs.demio.com/>
- Import: `import { demio } from '0-integrations/catalogue/demio'`
- Categories: meetings
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://my.demio.com/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `api-secret` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user | From Account Settings, API (an account Owner makes it). Kept as a plain value: it is no use without the API secret. |
| `apiSecret` | API secret | the user, secret | From Account Settings, API, beside the API key. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.events.list(…)`

`GET /events` · [docs](<https://api-docs.demio.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | `string` (`upcoming`, `past`, `automated`) | no | Omit it for every event with its nearest date. |

Returns `{ id: integer; name: string; description?: string; date_id: integer; status: string; timestamp: integer; zone?: string; registration_url: string }[]`.

### `api.events.get(…)`

`GET /event/{id}` · [docs](<https://api-docs.demio.com/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `active` | query | `string` (`true`, `false`) | no | true: only the dates scheduled or running. |

Returns `{ id: integer; name: string; description?: string; registrants_stay_registered?: boolean; registration_url: string; next_date_id?: integer; dates: { date_id: integer; status: string; timestamp?: integer; datetime?: string; zone?: string }[] }`.
