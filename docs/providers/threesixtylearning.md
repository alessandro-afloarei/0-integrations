# 360Learning

Generated from [`src/catalogue/threesixtylearning.ts`](../../src/catalogue/threesixtylearning.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `threesixtylearning`, imported from `0-integrations/catalogue/threesixtylearning`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://360learning.readme.io/docs/authentication.md
- Base URL: `https://{region}/api/v2`

## Sign-in

### Token

What the person enters is posted to `https://{region}/api/v2/oauth2/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `region` | Region | the person |  | `app.360learning.com`, `app.us.360learning.com` | app.360learning.com in the EU, app.us.360learning.com in the US. |
| `clientId` | Client ID | the person |  |  | API v2 credentials a platform owner or admin creates in Settings, then API v2, with users:read, groups:read, courses:read and paths:read. |
| `clientSecret` | Client secret | the person, secret |  |  |  |

```ts
import { threesixtylearning } from '0-integrations/catalogue/threesixtylearning';

// In integrations({ ... }):
entries: [threesixtylearning],

// The person's form posts { secret: { clientSecret }, values: { region, clientId } } to https://app.example.com/api/integrations/connect/threesixtylearning.
const api = await app.open(threesixtylearning, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /users` · [docs](https://360learning.readme.io/reference/v2usersgetuserscontroller_getusers.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `mail[eq]` | query | a string | no |  |
| `status[eq]` | query | a string | no | `active`, `invited` or `deleted`. |

Returns a list, each an object with `_id` (a string), `status` (a string), `lang` (a string), `mail?` (a string), `firstName?` (a string), `lastName?` (a string), `job?` (a string), `primaryGroupId?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `users.get`

`GET /users/{userId}` · [docs](https://360learning.readme.io/reference/v2usersgetusercontroller_getuser.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `userId` | path | a string | yes |  |

Returns an object with `_id` (a string), `status` (a string), `lang` (a string), `mail?` (a string), `firstName?` (a string), `lastName?` (a string), `job?` (a string), `primaryGroupId?` (a string), or null when it is not found.

### `groups.list`

`GET /groups` · [docs](https://360learning.readme.io/reference/v2groupsgetgroupscontroller_getgroups.md)

Returns a list, each an object with `_id` (a string), `name` (a string), `public` (a boolean), `parentId?` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `courses.list`

`GET /courses` · [docs](https://360learning.readme.io/reference/v2coursesgetcoursescontroller_getcourses.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status[eq]` | query | a string | no | `archived`, `deleted` or `published`. |

Returns a list, each an object with `_id` (a string), `name` (a string), `status` (a string), `type` (a string), `groupId` (a string), `authorId` (a string), `createdAt` (a string), `modifiedAt` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `courses.get`

`GET /courses/{courseId}` · [docs](https://360learning.readme.io/reference/v2coursesgetcoursecontroller_getcourse.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `courseId` | path | a string | yes |  |

Returns an object with `_id` (a string), `name` (a string), `status` (a string), `type` (a string), `groupId` (a string), `authorId` (a string), `createdAt` (a string), `modifiedAt` (a string), or null when it is not found.

### `paths.list`

`GET /paths` · [docs](https://360learning.readme.io/reference/v2pathsgetpathscontroller_getpaths.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status[eq]` | query | a string | no | `archived` or `published`. |

Returns a list, each an object with `_id` (a string), `name` (a string), `status` (a string), `groupId` (a string).

Paged (`linkHeader`): a walk reads each answer.

### `enrollments.list`

`GET /paths/{pathId}/enrollments` · [docs](https://360learning.readme.io/reference/v2pathsgetenrollmentscontroller_getenrollments.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `pathId` | path | a string | yes |  |
| `status[eq]` | query | a string | no | `archived` or `published`. |

Returns a list, each an object with `_id` (a string), `userId` (a string), `sessionId` (a string), `status` (a string), `isSelfEnrolled` (a boolean), `createdAt` (a string), `modifiedAt?` (a string), `archivedAt?` (a string).

Paged (`linkHeader`): a walk reads each answer.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/threesixtylearning` once `webhooks: { secrets: { threesixtylearning: secret } }` holds the secret.
