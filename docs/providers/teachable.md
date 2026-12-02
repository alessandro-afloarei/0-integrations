# Teachable

Generated from [`src/catalogue/teachable.ts`](../../src/catalogue/teachable.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `teachable`, imported from `0-integrations/catalogue/teachable`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.teachable.com/docs/authentication.md
- Base URL: `https://developers.teachable.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Teachable school: Teachable's terms keep the API to your school's internal business use. A school owner creates the key under Settings, then API, on the Growth plan or higher. It can also create and update users, enroll and unenroll them, mark lectures complete, and read the school's sales, pricing plans, quiz responses and users' last sign-in IPs. |

```ts
import { teachable } from '0-integrations/catalogue/teachable';

// In integrations({ ... }):
entries: [teachable],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/teachable.
const api = await app.open(teachable, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /v1/users` · [docs](https://docs.teachable.com/reference/listusers.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `per` | query | an integer | no | 20 at most. |

Returns an object with `users` (a list, each an object with `id` (an integer), `email` (a string), `name?` (a string)).

Paged (`page`): a walk reads the records at `users`.

### `users.get`

`GET /v1/users/{user_id}` · [docs](https://docs.teachable.com/reference/showuser.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `email` (a string), `name?` (a string), or null when it is not found.

### `courses.list`

`GET /v1/courses` · [docs](https://docs.teachable.com/reference/listcourses.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |
| `is_published` | query | a boolean | no |  |
| `per` | query | an integer | no | 20 at most. |

Returns an object with `courses` (a list, each an object with `id` (an integer), `name` (a string), `heading?` (a string), `is_published` (a boolean), `image_url?` (a string)).

Paged (`page`): a walk reads the records at `courses`.

### `courses.get`

`GET /v1/courses/{course_id}` · [docs](https://docs.teachable.com/reference/showcourse.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `course_id` | path | an integer | yes |  |

Returns an object with `course` (an object with `id` (an integer), `name` (a string), `heading?` (a string), `is_published` (a boolean), `image_url?` (a string)), or null when it is not found.

### `enrollments.list`

`GET /v1/courses/{course_id}/enrollments` · [docs](https://docs.teachable.com/reference/showcourseenrollments.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `course_id` | path | an integer | yes |  |
| `enrolled_in_after` | query | a string | no | ISO 8601. |
| `enrolled_in_before` | query | a string | no | ISO 8601. |
| `sort_direction` | query | a string, one of `asc`, `desc` | no |  |

Returns an object with `enrollments` (a list, each an object with `user_id` (an integer), `enrolled_at` (a string), `expires_at?` (a string), `completed_at?` (a string), `percent_complete` (an integer)), `meta` (an object with `total` (an integer), `number_of_pages` (an integer)).
