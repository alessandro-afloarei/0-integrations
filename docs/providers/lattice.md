# Lattice

Generated from [`src/catalogue/lattice.ts`](../../src/catalogue/lattice.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `lattice`, imported from `0-integrations/catalogue/lattice`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.lattice.com/docs/authentication-1.md
- Base URL: `https://{apiHost}/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Data residency | the person |  | `api.latticehq.com`, `api.emea.latticehq.com` | Your company's data residency: the US (api.latticehq.com) or EMEA (api.emea.latticehq.com). |
| `apiKey` | API key | the person, secret |  |  | For your own Lattice account: Lattice's API Terms of Use license the key for integrations within your company's own tech stack; another company's app may hold it only with Lattice's written authorization or for an integration Lattice has approved, and the Talent API documents no other sign-in. A Lattice admin generates the key under Admin, Platform, API keys. It carries the privileges of the user who created it and stops working once that user is no longer active. It can read every object the Talent API lists (users with their birth dates and gender, custom attributes, reviews with their ratings and comments, feedback with its text, updates, tasks and goals), and it can create and update goals and post goal progress updates. |

```ts
import { lattice } from '0-integrations/catalogue/lattice';

// In integrations({ ... }):
entries: [lattice],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/lattice.
const api = await app.open(lattice, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /users` · [docs](https://developers.lattice.com/reference/api_users.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100, 10 by default. |
| `status` | query | a string, one of `ACTIVE`, `INVITED`, `CREATED`, `DEACTIVATED`, `NULL` | no | Active users by default; NULL for every status. |

Returns an object with `data` (a list, each an object with `id` (a string), `name?` (a string), `email` (a string), `title` (a string), `status` (a string), `department?` (an object with `id` (a string)), `manager?` (an object with `id` (a string)), `createdAt?` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.

### `users.get`

`GET /user/{id}` · [docs](https://developers.lattice.com/reference/api_user-1.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name?` (a string), `email` (a string), `title` (a string), `status` (a string), `department?` (an object with `id` (a string)), `manager?` (an object with `id` (a string)), `createdAt?` (an integer), or null when it is not found.

### `departments.list`

`GET /departments` · [docs](https://developers.lattice.com/reference/api_departments.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `createdAt` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.

### `reviewCycles.list`

`GET /reviewCycles` · [docs](https://developers.lattice.com/reference/api_reviewcycles.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100, 10 by default. |
| `recurringReviewCycleRuleId` | query | a string | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `stage` (a string), `reviewsStartedAt?` (an integer), `reviewsEndedAt?` (an integer), `createdAt` (an integer), `updatedAt` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.

### `reviews.list`

`GET /reviewCycle/{id}/reviews` · [docs](https://developers.lattice.com/reference/api_reviewcycle_reviews.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `limit` | query | an integer | no | 1 to 100, 10 by default. |
| `orderDirection` | query | a string, one of `asc`, `desc` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `reviewee` (an object with `id` (a string)), `reviewer` (an object with `id` (a string)), `question` (an object with `id` (a string)), `reviewType` (a string), `submittedAt?` (an integer), `declinedAt?` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.

### `goals.list`

`GET /goals` · [docs](https://developers.lattice.com/reference/api_goals.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100, 10 by default. |
| `state` | query | a string, one of `Draft`, `Active`, `Ended`, `Archived` | no |  |

Returns an object with `data` (a list, each an object with `id` (a string), `name` (a string), `state` (a string), `status?` (a string), `goalType` (a string), `isPrivate` (a boolean), `dueDate` (a string), `updatedAt` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.

### `goals.get`

`GET /goal/{id}` · [docs](https://developers.lattice.com/reference/api_goal.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `id` (a string), `name` (a string), `state` (a string), `status?` (a string), `goalType` (a string), `isPrivate` (a boolean), `dueDate` (a string), `updatedAt` (an integer), or null when it is not found.

### `feedbacks.list`

`GET /feedbacks?onlyPublic=true` · [docs](https://developers.lattice.com/reference/api_feedbacks.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 1 to 100, 10 by default. |

Returns an object with `data` (a list, each an object with `id` (a string), `author` (an object with `id` (a string)), `isPublic` (a boolean), `visibility?` (a string), `createdAt` (an integer)).

Paged (`cursor`): a walk reads the records at `data`.
