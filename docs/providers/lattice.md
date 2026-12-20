# Lattice

Generated from [`src/catalogue/lattice.ts`](../../src/catalogue/lattice.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.lattice.com/docs/authentication-1.md>
- Import: `import { lattice } from '0-integrations/catalogue/lattice'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Choices | Help |
|---|---|---|---|---|
| `apiHost` | Data residency | the user | `api.latticehq.com`, `api.emea.latticehq.com` | Your company's data residency: the US (api.latticehq.com) or EMEA (api.emea.latticehq.com). |
| `apiKey` | API key | the user, secret |  | For your own Lattice account: Lattice's API Terms of Use license the key for integrations within your company's own tech stack; another company's app may hold it only with Lattice's written authorization or for an integration Lattice has approved, and the Talent API documents no other sign-in. A Lattice admin generates the key under Admin, Platform, API keys. It carries the privileges of the user who created it and stops working once that user is no longer active. It can read every object the Talent API lists (users with their birth dates and gender, custom attributes, reviews with their ratings and comments, feedback with its text, updates, tasks and goals), and it can create and update goals and post goal progress updates. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.lattice.com/reference/api_users.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |
| `status` | query | `string` (`ACTIVE`, `INVITED`, `CREATED`, `DEACTIVATED`, `NULL`) | no | Active users by default; NULL for every status. |

Yields `{ id: string; name?: string; email: string; title: string; status: string; department?: { id: string }; manager?: { id: string }; createdAt?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.users.get(…)`

`GET /user/{id}` · [docs](<https://developers.lattice.com/reference/api_user-1.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name?: string; email: string; title: string; status: string; department?: { id: string }; manager?: { id: string }; createdAt?: integer }` (or `null` on 404).

### `api.departments.list(…)`

`GET /departments` · [docs](<https://developers.lattice.com/reference/api_departments.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |

Yields `{ id: string; name: string; createdAt: integer }`.

Paged (`cursor`), read with `for await`.

### `api.reviewCycles.list(…)`

`GET /reviewCycles` · [docs](<https://developers.lattice.com/reference/api_reviewcycles.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |
| `recurringReviewCycleRuleId` | query | `string` | no |  |

Yields `{ id: string; name: string; stage: string; reviewsStartedAt?: integer; reviewsEndedAt?: integer; createdAt: integer; updatedAt: integer }`.

Paged (`cursor`), read with `for await`.

### `api.reviews.list(…)`

`GET /reviewCycle/{id}/reviews` · [docs](<https://developers.lattice.com/reference/api_reviewcycle_reviews.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |
| `orderDirection` | query | `string` (`asc`, `desc`) | no |  |

Yields `{ id: string; reviewee: { id: string }; reviewer: { id: string }; question: { id: string }; reviewType: string; submittedAt?: integer; declinedAt?: integer }`.

Paged (`cursor`), read with `for await`.

### `api.goals.list(…)`

`GET /goals` · [docs](<https://developers.lattice.com/reference/api_goals.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |
| `state` | query | `string` (`Draft`, `Active`, `Ended`, `Archived`) | no |  |

Yields `{ id: string; name: string; state: string; status?: string; goalType: string; isPrivate: boolean; dueDate: string; updatedAt: integer }`.

Paged (`cursor`), read with `for await`.

### `api.goals.get(…)`

`GET /goal/{id}` · [docs](<https://developers.lattice.com/reference/api_goal.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ id: string; name: string; state: string; status?: string; goalType: string; isPrivate: boolean; dueDate: string; updatedAt: integer }` (or `null` on 404).

### `api.feedbacks.list(…)`

`GET /feedbacks?onlyPublic=true` · [docs](<https://developers.lattice.com/reference/api_feedbacks.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 1 to 100, 10 by default. |

Yields `{ id: string; author: { id: string }; isPublic: boolean; visibility?: string; createdAt: integer }`.

Paged (`cursor`), read with `for await`.
