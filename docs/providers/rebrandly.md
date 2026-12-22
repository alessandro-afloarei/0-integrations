# Rebrandly

Generated from [`src/catalogue/rebrandly.ts`](../../src/catalogue/rebrandly.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.rebrandly.com/docs/api-key-authentication.md>
- Import: `import { rebrandly } from '0-integrations/catalogue/rebrandly'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.rebrandly.com/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `apikey` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Rebrandly account: Rebrandly asks an app that acts for other Rebrandly accounts to use its OAuth 2, which it opens only to apps it has authorized. Make a key under API keys in your Rebrandly dashboard. Rebrandly names no way to narrow it: it reaches the whole account and every workspace you belong to, so it can also change and delete links, attach tags and scripts, add, share and delete domains, create and delete workspaces, invite people to them by email and manage teammates, make apps, and change the account's billing details. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.workspaces.list(…)`

`GET /workspaces` · [docs](<https://developers.rebrandly.com/reference/getsharedworkspaces.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | Workspaces a page, 25 by default. |

Returns `{ id: string; name?: string; default?: boolean; type?: string; role?: string; createdAt?: string }[]`.

### `api.links.list(…)`

`GET /links` · [docs](<https://developers.rebrandly.com/reference/getlinks.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | `string` | no | The workspace's id, from workspaces.list; the main workspace when left out. |
| `limit` | query | `integer` | no | At most 25, the default. |
| `orderDir` | query | `string` (`asc`, `desc`) | no | asc by default. |
| `domain.id` | query | `string` | no | Only the links on this domain, from domains.list. |
| `slashtag` | query | `string` | no | The link with exactly this slashtag. |

Yields `{ id: string; destination: string; shortUrl: string; title?: string; domainName?: string; clicks?: integer; status: string; createdAt: string }`.

Paged (`last`), read with `for await`.

### `api.links.get(…)`

`GET /links/{link_id}` · [docs](<https://developers.rebrandly.com/reference/getlink.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | `string` | no | The workspace's id, from workspaces.list; the main workspace when left out. |
| `link_id` | path | `string` | yes |  |

Returns `{ id: string; destination: string; shortUrl: string; title?: string; domainName?: string; clicks?: integer; status: string; createdAt: string }` (or `null` on 404).

### `api.links.create(…)`

`POST /links` · [docs](<https://developers.rebrandly.com/reference/createlink.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | `string` | yes | The workspace's id, from workspaces.list: its page requires it. |
| `destination` | body | `string` | yes | The URL the link redirects to. |
| `domainId` | body | `string` | no | A verified domain shared with the workspace, from domains.list. |
| `slashtag` | body | `string` | no | The path after the domain; made when left out. |
| `title` | body | `string` | no |  |

Returns `{ id: string; destination: string; shortUrl: string; title?: string; domainName?: string; clicks?: integer; status: string; createdAt: string }`.

### `api.domains.list(…)`

`GET /domains` · [docs](<https://developers.rebrandly.com/reference/getshareddomains.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | `string` | no | The workspace's id, from workspaces.list; the main workspace when left out. |
| `limit` | query | `integer` | no | At most 25, the default. |
| `active` | query | `boolean` | no |  |
| `verified` | query | `boolean` | no |  |
| `type` | query | `string` (`user`, `service`) | no |  |

Yields `{ id: string; fullName: string; topLevelDomain?: string; type?: string; status?: { dns?: string }; createdAt?: string; updatedAt?: string }`.

Paged (`last`), read with `for await`.
