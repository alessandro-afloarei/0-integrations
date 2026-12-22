# JumpCloud

Generated from [`src/catalogue/jumpcloud.ts`](../../src/catalogue/jumpcloud.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.jumpcloud.com/api/1.0/index.html>
- Import: `import { jumpcloud } from '0-integrations/catalogue/jumpcloud'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `console.jumpcloud.com` | `console.jumpcloud.com`, `console.eu.jumpcloud.com`, `console.in.jumpcloud.com` | The data center that stores your org's data: console.jumpcloud.com (US), console.eu.jumpcloud.com (EU) or console.in.jumpcloud.com (India). |
| `apiKey` | API key | the user, secret |  |  | Your own administrator API key, from API Settings under your username at the top right of the Admin Console. It reaches everything your console account can see. |
| `orgId` | Organization ID | the user, optional |  |  | Only for a multi-tenant admin, whose connect is refused without it: the organization every call is made for, shown below its contact information on its Settings page. Leave it blank for a single organization. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.systemUsers.list(…)`

`GET /systemusers` · [docs](<https://docs.jumpcloud.com/api/1.0/index.html#operation/systemusers_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default. |
| `sort` | query | `string` | no | Space-separated fields to sort by, - first for descending. While paging, JumpCloud advises \_id (or another field of unique values), so no record is missed or repeated. |

Yields `{ _id: string; email?: string; username?: string; firstname?: string; lastname?: string; state?: string; department?: string; jobTitle?: string }`.

Paged (`offset`), read with `for await`.

### `api.systemUsers.get(…)`

`GET /systemusers/{id}` · [docs](<https://docs.jumpcloud.com/api/1.0/index.html#operation/systemusers_get>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ _id: string; email?: string; username?: string; firstname?: string; lastname?: string; state?: string; department?: string; jobTitle?: string }`.

### `api.userGroups.list(…)`

`GET /v2/usergroups` · [docs](<https://docs.jumpcloud.com/api/2.0/index.html#operation/groups_user_list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 10 by default, at most 100. |
| `sort` | query | `string` | no | Comma-separated fields to sort by, - first for descending. While paging, JumpCloud advises \_id (or another field of unique values), so no record is missed or repeated. |

Yields `{ id: string; name?: string; description?: string; email?: string; type?: string }`.

Paged (`offset`), read with `for await`.
