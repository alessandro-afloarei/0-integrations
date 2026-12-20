# imgix

Generated from [`src/catalogue/imgix.ts`](../../src/catalogue/imgix.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.imgix.com/en-US/apis/management/overview>
- Import: `import { imgix } from '0-integrations/catalogue/imgix'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.imgix.com/api/v1/sources/{sourceId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Bearer {apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `sourceId` | Source ID | the user | The 24-character ID at the end of the Source's address in the dashboard. |
| `apiKey` | API key | the user, secret | A key from the dashboard's API Keys with only the Asset Manager Browse permission. Asset details need an Enterprise plan. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.assets.list(…)`

`GET /assets` · [docs](<https://docs.imgix.com/en-US/apis/management/assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[limit]` | query | `integer` | no | At most 1,000. |
| `sort` | query | `string` (`date_created`, `-date_created`, `date_modified`, `-date_modified`, `file_size`, `-file_size`) | no |  |

Yields `{ id: string; attributes?: { origin_path?: string; name?: string; content_type?: string; file_size?: integer; media_kind?: string; date_created?: integer; date_modified?: integer } }`.

Paged (`cursor`), read with `for await`.

### `api.assets.get(…)`

`GET /assets/{originPath}` · [docs](<https://docs.imgix.com/en-US/apis/management/assets>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `originPath` | path, `/`-joined segments | `string` | yes | The asset's path in the Source, its folders split by `/`. |

Returns `{ data: { id: string; attributes?: { origin_path?: string; name?: string; content_type?: string; file_size?: integer; media_kind?: string; date_created?: integer; date_modified?: integer } } }`.
