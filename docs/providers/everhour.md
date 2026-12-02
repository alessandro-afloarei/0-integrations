# Everhour

Generated from [`src/catalogue/everhour.ts`](../../src/catalogue/everhour.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `everhour`, imported from `0-integrations/catalogue/everhour`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.everhour.com/oauth-reference.md
- Base URL: `https://api.everhour.com`

## Sign-in

### OAuth 2

The person consents at `https://api.everhour.com/oauth/authorize`; the code is exchanged at `https://api.everhour.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Everhour account: the API key at the bottom of your profile page. An app that acts for other people connects with the OAuth sign-in. The key acts as you, with your role. |

Before consenting, the person reads: “It acts as you, bound by your Everhour role, and can read what you can there, members' hourly costs (with the costs permission) and projects' billing rates included.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://api.everhour.com/oauth/token`.
- Revoke: none declared.

```ts
import { everhour } from '0-integrations/catalogue/everhour';

// In integrations({ ... }):
entries: [everhour],
oauth: { everhour: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/everhour; the person starts with a form posted to https://app.example.com/api/integrations/connect/everhour.
const api = await app.open(everhour, connectionId, owner);
const answer = await api?.users.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Everhour account: the API key at the bottom of your profile page. An app that acts for other people connects with the OAuth sign-in. The key acts as you, with your role. |

```ts
import { everhour } from '0-integrations/catalogue/everhour';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(everhour, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/everhour.
const api = await app.open(everhour, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /team/users` · [docs](https://developers.everhour.com/api-reference/users/get-all-users)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | A name or an email. |
| `limit` | query | an integer | no | Items per page. |

Returns a list, each an object with `id` (a number), `name` (a string), `email` (a string), `role` (a string), `status` (a string), `type` (a string), `createdAt` (a string).

### `projects.list`

`GET /projects` · [docs](https://developers.everhour.com/api-reference/projects/get-all-projects)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | A name. |
| `limit` | query | an integer | no | Items per page. |

Returns a list, each an object with `id` (a string), `name` (a string), `client?` (a number), `type?` (a string), `workspaceName?` (a string).

Paged (`page`): a walk reads each answer.

### `clients.list`

`GET /clients` · [docs](https://developers.everhour.com/api-reference/clients/get-all-clients)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query` | query | a string | no | A name. |

Returns a list, each an object with `id` (a number), `name` (a string).

### `timeRecords.list`

`GET /team/time` · [docs](https://developers.everhour.com/api-reference/time-records/get-all-time-records)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `from` | query | a string | no | The first date; only the current day when from and to are left out. |
| `to` | query | a string | no | The last date. |
| `limit` | query | an integer | no | Items per page, at most 50000. |

Returns a list, each an object with `id` (a number), `time` (a number), `user` (a number), `date` (a string), `task?` (an object with `id` (a string), `name` (a string)), `comment?` (a string), `isLocked?` (a boolean), `createdAt?` (a string).

Paged (`page`): a walk reads each answer.

### `assignments.list`

`GET /resource-planner/assignments` · [docs](https://developers.everhour.com/api-reference/schedule/get-all-assignments)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string, one of `time-off`, `assignment` | no | time-off lists time off. |
| `from` | query | a string | no |  |
| `to` | query | a string | no |  |
| `project` | query | a string | no | A project id. |

Returns a list, each an object with `id` (a number), `user?` (a number), `project?` (a string), `type?` (a string), `startDate?` (a string), `endDate?` (a string), `time?` (a number), `days?` (a number).

### `timeOffTypes.list`

`GET /resource-planner/time-off-types` · [docs](https://developers.everhour.com/api-reference/time-off/get-time-off-types)

Returns a list, each an object with `id` (a number), `name?` (a string), `color?` (a string).
