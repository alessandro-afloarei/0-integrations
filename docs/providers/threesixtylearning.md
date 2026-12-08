# 360Learning

Generated from [`src/catalogue/threesixtylearning.ts`](../../src/catalogue/threesixtylearning.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://360learning.readme.io/docs/authentication.md>
- Id: `threesixtylearning`, imported from `0-integrations/catalogue/threesixtylearning`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{region}/api/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://{region}/api/v2/oauth2/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the person |  | `app.360learning.com`, `app.us.360learning.com` | app.360learning.com in the EU, app.us.360learning.com in the US. |
| `clientId` | Client ID | the person |  |  | API v2 credentials a platform owner or admin creates in Settings, then API v2, with users:read, groups:read, courses:read and paths:read. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.users.list(…)`

`GET /users` · [docs](<https://360learning.readme.io/reference/v2usersgetuserscontroller_getusers.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `mail[eq]` | query | a string | no |  |
| `status[eq]` | query | a string | no | `active`, `invited` or `deleted`. |

Yields each record: an object with `_id` (a string), `status` (a string), `lang` (a string), `mail?` (a string), `firstName?` (a string), `lastName?` (a string), `job?` (a string), `primaryGroupId?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.users.get(…)`

`GET /users/{userId}` · [docs](<https://360learning.readme.io/reference/v2usersgetusercontroller_getuser.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | a string | yes |  |

Returns an object with `_id` (a string), `status` (a string), `lang` (a string), `mail?` (a string), `firstName?` (a string), `lastName?` (a string), `job?` (a string), `primaryGroupId?` (a string), or `null` when it is not found.

### `api.groups.list(…)`

`GET /groups` · [docs](<https://360learning.readme.io/reference/v2groupsgetgroupscontroller_getgroups.md>)

Yields each record: an object with `_id` (a string), `name` (a string), `public` (a boolean), `parentId?` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.courses.list(…)`

`GET /courses` · [docs](<https://360learning.readme.io/reference/v2coursesgetcoursescontroller_getcourses.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status[eq]` | query | a string | no | `archived`, `deleted` or `published`. |

Yields each record: an object with `_id` (a string), `name` (a string), `status` (a string), `type` (a string), `groupId` (a string), `authorId` (a string), `createdAt` (a string), `modifiedAt` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.courses.get(…)`

`GET /courses/{courseId}` · [docs](<https://360learning.readme.io/reference/v2coursesgetcoursecontroller_getcourse.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `courseId` | path | a string | yes |  |

Returns an object with `_id` (a string), `name` (a string), `status` (a string), `type` (a string), `groupId` (a string), `authorId` (a string), `createdAt` (a string), `modifiedAt` (a string), or `null` when it is not found.

### `api.paths.list(…)`

`GET /paths` · [docs](<https://360learning.readme.io/reference/v2pathsgetpathscontroller_getpaths.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status[eq]` | query | a string | no | `archived` or `published`. |

Yields each record: an object with `_id` (a string), `name` (a string), `status` (a string), `groupId` (a string).

Paged (`linkHeader`), read with `for await`.

### `api.enrollments.list(…)`

`GET /paths/{pathId}/enrollments` · [docs](<https://360learning.readme.io/reference/v2pathsgetenrollmentscontroller_getenrollments.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pathId` | path | a string | yes |  |
| `status[eq]` | query | a string | no | `archived` or `published`. |

Yields each record: an object with `_id` (a string), `userId` (a string), `sessionId` (a string), `status` (a string), `isSelfEnrolled` (a boolean), `createdAt` (a string), `modifiedAt?` (a string), `archivedAt?` (a string).

Paged (`linkHeader`), read with `for await`.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/threesixtylearning`.
