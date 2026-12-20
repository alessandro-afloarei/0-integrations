# 360Learning

Generated from [`src/catalogue/threesixtylearning.ts`](../../src/catalogue/threesixtylearning.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://360learning.readme.io/docs/authentication.md>
- Import: `import { threesixtylearning } from '0-integrations/catalogue/threesixtylearning'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{region}/api/v2`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://{region}/api/v2/oauth2/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Choices | Help |
|---|---|---|---|---|
| `region` | Region | the user | `app.360learning.com`, `app.us.360learning.com` | app.360learning.com in the EU, app.us.360learning.com in the US. |
| `clientId` | Client ID | the user |  | API v2 credentials a platform owner or admin creates in Settings, then API v2, with users:read, groups:read, courses:read and paths:read. |
| `clientSecret` | Client secret | the user, secret |  |  |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /users` · [docs](<https://360learning.readme.io/reference/v2usersgetuserscontroller_getusers.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `mail[eq]` | query | `string` | no |  |
| `status[eq]` | query | `string` | no | `active`, `invited` or `deleted`. |

Yields `{ _id: string; status: string; lang: string; mail?: string; firstName?: string; lastName?: string; job?: string; primaryGroupId?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.users.get(…)`

`GET /users/{userId}` · [docs](<https://360learning.readme.io/reference/v2usersgetusercontroller_getuser.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `userId` | path | `string` | yes |

Returns `{ _id: string; status: string; lang: string; mail?: string; firstName?: string; lastName?: string; job?: string; primaryGroupId?: string }` (or `null` on 404).

### `api.groups.list(…)`

`GET /groups` · [docs](<https://360learning.readme.io/reference/v2groupsgetgroupscontroller_getgroups.md>)

Yields `{ _id: string; name: string; public: boolean; parentId?: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.courses.list(…)`

`GET /courses` · [docs](<https://360learning.readme.io/reference/v2coursesgetcoursescontroller_getcourses.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status[eq]` | query | `string` | no | `archived`, `deleted` or `published`. |

Yields `{ _id: string; name: string; status: string; type: string; groupId: string; authorId: string; createdAt: string; modifiedAt: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.courses.get(…)`

`GET /courses/{courseId}` · [docs](<https://360learning.readme.io/reference/v2coursesgetcoursecontroller_getcourse.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `courseId` | path | `string` | yes |

Returns `{ _id: string; name: string; status: string; type: string; groupId: string; authorId: string; createdAt: string; modifiedAt: string }` (or `null` on 404).

### `api.paths.list(…)`

`GET /paths` · [docs](<https://360learning.readme.io/reference/v2pathsgetpathscontroller_getpaths.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status[eq]` | query | `string` | no | `archived` or `published`. |

Yields `{ _id: string; name: string; status: string; groupId: string }`.

Paged (`linkHeader`), read with `for await`.

### `api.enrollments.list(…)`

`GET /paths/{pathId}/enrollments` · [docs](<https://360learning.readme.io/reference/v2pathsgetenrollmentscontroller_getenrollments.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pathId` | path | `string` | yes |  |
| `status[eq]` | query | `string` | no | `archived` or `published`. |

Yields `{ _id: string; userId: string; sessionId: string; status: string; isSelfEnrolled: boolean; createdAt: string; modifiedAt?: string; archivedAt?: string }`.

Paged (`linkHeader`), read with `for await`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/threesixtylearning`.
