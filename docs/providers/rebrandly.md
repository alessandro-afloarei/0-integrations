# Rebrandly

Generated from [`src/catalogue/rebrandly.ts`](../../src/catalogue/rebrandly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `rebrandly`, imported from `0-integrations/catalogue/rebrandly`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.rebrandly.com/docs/api-key-authentication.md
- Base URL: `https://api.rebrandly.com/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Rebrandly account: Rebrandly asks an app that acts for other Rebrandly accounts to use its OAuth 2, which it opens only to apps it has authorized. Make a key under API keys in your Rebrandly dashboard. Rebrandly names no way to narrow it: it reaches the whole account and every workspace you belong to, so it can also change and delete links, attach tags and scripts, add, share and delete domains, create and delete workspaces, invite people to them by email and manage teammates, make apps, and change the account's billing details. |

```ts
import { rebrandly } from '0-integrations/catalogue/rebrandly';

// In integrations({ ... }):
entries: [rebrandly],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/rebrandly.
const api = await app.open(rebrandly, connectionId, owner);
const answer = await api?.workspaces.list();
```

## Operations

A key ending in `?` may be missing or null.

### `workspaces.list`

`GET /workspaces` · [docs](https://developers.rebrandly.com/reference/getsharedworkspaces.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | Workspaces a page, 25 by default. |

Returns a list, each an object with `id` (a string), `name?` (a string), `default?` (a boolean), `type?` (a string), `role?` (a string), `createdAt?` (a string).

### `links.list`

`GET /links` · [docs](https://developers.rebrandly.com/reference/getlinks.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | a string | no | The workspace's id, from workspaces.list; the main workspace when left out. |
| `limit` | query | an integer | no | At most 25, the default. |
| `orderDir` | query | a string, one of `asc`, `desc` | no | asc by default. |
| `domain.id` | query | a string | no | Only the links on this domain, from domains.list. |
| `slashtag` | query | a string | no | The link with exactly this slashtag. |

Returns a list, each an object with `id` (a string), `destination` (a string), `shortUrl` (a string), `title?` (a string), `domainName?` (a string), `clicks?` (an integer), `status` (a string), `createdAt` (a string).

Paged (`last`): a walk reads each answer.

### `links.get`

`GET /links/{link_id}` · [docs](https://developers.rebrandly.com/reference/getlink.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | a string | no | The workspace's id, from workspaces.list; the main workspace when left out. |
| `link_id` | path | a string | yes |  |

Returns an object with `id` (a string), `destination` (a string), `shortUrl` (a string), `title?` (a string), `domainName?` (a string), `clicks?` (an integer), `status` (a string), `createdAt` (a string), or null when it is not found.

### `links.create`

`POST /links` · [docs](https://developers.rebrandly.com/reference/createlink.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | a string | yes | The workspace's id, from workspaces.list: its page requires it. |
| `destination` | body | a string | yes | The URL the link redirects to. |
| `domainId` | body | a string | no | A verified domain shared with the workspace, from domains.list. |
| `slashtag` | body | a string | no | The path after the domain; made when left out. |
| `title` | body | a string | no |  |

Returns an object with `id` (a string), `destination` (a string), `shortUrl` (a string), `title?` (a string), `domainName?` (a string), `clicks?` (an integer), `status` (a string), `createdAt` (a string).

### `domains.list`

`GET /domains` · [docs](https://developers.rebrandly.com/reference/getshareddomains.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `workspace` | header | a string | no | The workspace's id, from workspaces.list; the main workspace when left out. |
| `limit` | query | an integer | no | At most 25, the default. |
| `active` | query | a boolean | no |  |
| `verified` | query | a boolean | no |  |
| `type` | query | a string, one of `user`, `service` | no |  |

Returns a list, each an object with `id` (a string), `fullName` (a string), `topLevelDomain?` (a string), `type?` (a string), `status?` (an object with `dns?` (a string)), `createdAt?` (a string), `updatedAt?` (a string).

Paged (`last`): a walk reads each answer.
