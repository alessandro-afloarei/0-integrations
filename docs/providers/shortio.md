# Short.io

Generated from [`src/catalogue/shortio.ts`](../../src/catalogue/shortio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.short.io/docs/creating-an-api-key.md>
- Import: `import { shortio } from '0-integrations/catalogue/shortio'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.short.io`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Secret API key | the user, secret | Make it under Integrations and API in Short.io with Public key off, restricted to a team or a domain: it reaches only those. Short.io names no read-only key: it can also change, archive and delete links, set their targeting, permissions and QR codes, make folders and tag links in bulk, add domains and change their settings, clear a domain's statistics, and read each click's visitor details (IP address, city, browser and user agent) on its statistics API. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.domains.list(…)`

`GET /api/domains` · [docs](<https://developers.short.io/reference/get_api-domains.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Domains in the one page: 100 by default, at most 300. |
| `teamId` | query | `number` | no | Only the domains of this team. |
| `pattern` | query | `string` | no |  |

Returns `{ id: integer; hostname: string; unicodeHostname: string; TeamId?: integer; createdAt: string; updatedAt: string }[]`.

### `api.links.list(…)`

`GET /api/links` · [docs](<https://developers.short.io/reference/get_api-links.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_id` | query | `integer` | yes | The domain's id, from domains.list. |
| `limit` | query | `integer` | no | Under 150, as the guide asks. |
| `dateSortOrder` | query | `string` (`asc`, `desc`) | no |  |
| `folderId` | query | `string` | no |  |

Returns `{ links: { idString: string; originalURL: string; shortURL: string; secureShortURL: string; path?: string; title?: string; archived?: boolean; DomainId?: integer }[] }`.

### `api.links.get(…)`

`GET /links/{linkId}` · [docs](<https://developers.short.io/reference/get_links-linkid.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `linkId` | path | `string` | yes | The link's id, as lnk\_… . |

Returns `{ idString: string; originalURL: string; shortURL: string; secureShortURL: string; path?: string; title?: string; archived?: boolean; DomainId?: integer }` (or `null` on 404).

### `api.links.create(…)`

`POST /links` · [docs](<https://developers.short.io/reference/post_links.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `originalURL` | body | `string` | yes |  |
| `domain` | body | `string` | yes | The domain's hostname, from domains.list. |
| `path` | body | `string` | no | The slug; one is made by the domain's settings when left out. |
| `title` | body | `string` | no |  |

Returns `{ idString: string; originalURL: string; shortURL: string; secureShortURL: string; path?: string; title?: string; archived?: boolean; DomainId?: integer }`.
