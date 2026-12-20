# Rollbar

Generated from [`src/catalogue/rollbar.ts`](../../src/catalogue/rollbar.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.rollbar.com/reference/getting-started-1>
- Import: `import { rollbar } from '0-integrations/catalogue/rollbar'`
- Categories: monitoring
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.rollbar.com/api/1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-rollbar-access-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | Project access token | the user, secret | A project access token with the read and write scopes, made in the project settings, under Project Access Tokens. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.items.list(…)`

`GET /items` · [docs](<https://docs.rollbar.com/reference/list-all-items>)

Yields `{ id: integer; project_id?: integer; title?: string; status?: string; first_occurrence_timestamp?: integer }`.

Paged (`page`), read with `for await`.

### `api.items.get(…)`

`GET /item/{itemid}` · [docs](<https://docs.rollbar.com/reference/get-an-item-by-id>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `itemid` | path | `integer` | yes |

Returns `{ result: { id: integer; project_id?: integer; title?: string; status?: string; first_occurrence_timestamp?: integer } }` (or `null` on 404).

### `api.items.update(…)`

`PATCH /item/{itemid}` · [docs](<https://docs.rollbar.com/reference/update-an-item>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `itemid` | path | `integer` | yes |
| `status` | body | `string` (`active`, `resolved`, `muted`) | no |
| `title` | body | `string` | no |

Returns `{ result: { status?: string; title?: string } }`.
