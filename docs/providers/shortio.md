# Short.io

Generated from [`src/catalogue/shortio.ts`](../../src/catalogue/shortio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `shortio`, imported from `0-integrations/catalogue/shortio`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.short.io/docs/creating-an-api-key.md
- Base URL: `https://api.short.io`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Secret API key | the person, secret |  |  | Make it under Integrations and API in Short.io with Public key off, restricted to a team or a domain: it reaches only those. Short.io names no read-only key: it can also change, archive and delete links, set their targeting, permissions and QR codes, make folders and tag links in bulk, add domains and change their settings, clear a domain's statistics, and read each click's visitor details (IP address, city, browser and user agent) on its statistics API. |

```ts
import { shortio } from '0-integrations/catalogue/shortio';

// In integrations({ ... }):
entries: [shortio],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/shortio.
const api = await app.open(shortio, connectionId, owner);
const answer = await api?.domains.list();
```

## Operations

A key ending in `?` may be missing or null.

### `domains.list`

`GET /api/domains` · [docs](https://developers.short.io/reference/get_api-domains.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Domains in the one page: 100 by default, at most 300. |
| `teamId` | query | a number | no | Only the domains of this team. |
| `pattern` | query | a string | no |  |

Returns a list, each an object with `id` (an integer), `hostname` (a string), `unicodeHostname` (a string), `TeamId?` (an integer), `createdAt` (a string), `updatedAt` (a string).

### `links.list`

`GET /api/links` · [docs](https://developers.short.io/reference/get_api-links.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `domain_id` | query | an integer | yes | The domain's id, from domains.list. |
| `limit` | query | an integer | no | Under 150, as the guide asks. |
| `dateSortOrder` | query | a string, one of `asc`, `desc` | no |  |
| `folderId` | query | a string | no |  |

Returns an object with `links` (a list, each an object with `idString` (a string), `originalURL` (a string), `shortURL` (a string), `secureShortURL` (a string), `path?` (a string), `title?` (a string), `archived?` (a boolean), `DomainId?` (an integer)).

### `links.get`

`GET /links/{linkId}` · [docs](https://developers.short.io/reference/get_links-linkid.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `linkId` | path | a string | yes | The link's id, as lnk_… . |

Returns an object with `idString` (a string), `originalURL` (a string), `shortURL` (a string), `secureShortURL` (a string), `path?` (a string), `title?` (a string), `archived?` (a boolean), `DomainId?` (an integer), or null when it is not found.

### `links.create`

`POST /links` · [docs](https://developers.short.io/reference/post_links.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `originalURL` | body | a string | yes |  |
| `domain` | body | a string | yes | The domain's hostname, from domains.list. |
| `path` | body | a string | no | The slug; one is made by the domain's settings when left out. |
| `title` | body | a string | no |  |

Returns an object with `idString` (a string), `originalURL` (a string), `shortURL` (a string), `secureShortURL` (a string), `path?` (a string), `title?` (a string), `archived?` (a boolean), `DomainId?` (an integer).
