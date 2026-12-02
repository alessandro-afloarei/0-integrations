# JumpCloud

Generated from [`src/catalogue/jumpcloud.ts`](../../src/catalogue/jumpcloud.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `jumpcloud`, imported from `0-integrations/catalogue/jumpcloud`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.jumpcloud.com/api/1.0/index.html
- Base URL: `https://{apiHost}/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `console.jumpcloud.com` | `console.jumpcloud.com`, `console.eu.jumpcloud.com`, `console.in.jumpcloud.com` | The data center that stores your org's data: console.jumpcloud.com (US), console.eu.jumpcloud.com (EU) or console.in.jumpcloud.com (India). |
| `apiKey` | API key | the person, secret |  |  | Your own administrator API key, from API Settings under your username at the top right of the Admin Console. It reaches everything your console account can see. |
| `orgId` | Organization ID | the person, optional |  |  | Only for a multi-tenant admin, whose connect is refused without it: the organization every call is made for, shown below its contact information on its Settings page. Leave it blank for a single organization. |

```ts
import { jumpcloud } from '0-integrations/catalogue/jumpcloud';

// In integrations({ ... }):
entries: [jumpcloud],

// The person's form posts { secret: { apiKey }, values: { apiHost, orgId } } to https://app.example.com/api/integrations/connect/jumpcloud.
const api = await app.open(jumpcloud, connectionId, owner);
const answer = await api?.systemUsers.list();
```

## Operations

A key ending in `?` may be missing or null.

### `systemUsers.list`

`GET /systemusers` · [docs](https://docs.jumpcloud.com/api/1.0/index.html#operation/systemusers_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default. |
| `sort` | query | a string | no | Space-separated fields to sort by, - first for descending. While paging, JumpCloud advises _id (or another field of unique values), so no record is missed or repeated. |

Returns an object with `results` (a list, each an object with `_id` (a string), `email?` (a string), `username?` (a string), `firstname?` (a string), `lastname?` (a string), `state?` (a string), `department?` (a string), `jobTitle?` (a string)).

Paged (`offset`): a walk reads the records at `results`.

### `systemUsers.get`

`GET /systemusers/{id}` · [docs](https://docs.jumpcloud.com/api/1.0/index.html#operation/systemusers_get)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `_id` (a string), `email?` (a string), `username?` (a string), `firstname?` (a string), `lastname?` (a string), `state?` (a string), `department?` (a string), `jobTitle?` (a string).

### `userGroups.list`

`GET /v2/usergroups` · [docs](https://docs.jumpcloud.com/api/2.0/index.html#operation/groups_user_list)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 10 by default, at most 100. |
| `sort` | query | a string | no | Comma-separated fields to sort by, - first for descending. While paging, JumpCloud advises _id (or another field of unique values), so no record is missed or repeated. |

Returns a list, each an object with `id` (a string), `name?` (a string), `description?` (a string), `email?` (a string), `type?` (a string).

Paged (`offset`): a walk reads each answer.
