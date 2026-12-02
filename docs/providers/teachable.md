# Teachable

Generated from [`src/catalogue/teachable.ts`](../../src/catalogue/teachable.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.teachable.com/docs/authentication.md>
- Id: `teachable`, imported from `0-integrations/catalogue/teachable`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://developers.teachable.com`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `apikey` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Teachable school: Teachable's terms keep the API to your school's internal business use. A school owner creates the key under Settings, then API, on the Growth plan or higher. It can also create and update users, enroll and unenroll them, mark lectures complete, and read the school's sales, pricing plans, quiz responses and users' last sign-in IPs. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.users.list(…)`

`GET /v1/users` · [docs](<https://docs.teachable.com/reference/listusers.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `per` | query | an integer | no | 20 at most. |

Yields each record: an object with `id` (an integer), `email` (a string), `name?` (a string).

Paged (`page`), read with `for await`.

### `api.users.get(…)`

`GET /v1/users/{user_id}` · [docs](<https://docs.teachable.com/reference/showuser.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `user_id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `email` (a string), `name?` (a string), or `null` when it is not found.

### `api.courses.list(…)`

`GET /v1/courses` · [docs](<https://docs.teachable.com/reference/listcourses.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | a string | no |  |
| `is_published` | query | a boolean | no |  |
| `per` | query | an integer | no | 20 at most. |

Yields each record: an object with `id` (an integer), `name` (a string), `heading?` (a string), `is_published` (a boolean), `image_url?` (a string).

Paged (`page`), read with `for await`.

### `api.courses.get(…)`

`GET /v1/courses/{course_id}` · [docs](<https://docs.teachable.com/reference/showcourse.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `course_id` | path | an integer | yes |  |

Returns an object with `course` (an object with `id` (an integer), `name` (a string), `heading?` (a string), `is_published` (a boolean), `image_url?` (a string)), or `null` when it is not found.

### `api.enrollments.list(…)`

`GET /v1/courses/{course_id}/enrollments` · [docs](<https://docs.teachable.com/reference/showcourseenrollments.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `course_id` | path | an integer | yes |  |
| `enrolled_in_after` | query | a string | no | ISO 8601. |
| `enrolled_in_before` | query | a string | no | ISO 8601. |
| `sort_direction` | query | a string, one of `asc`, `desc` | no |  |

Returns an object with `enrollments` (a list, each an object with `user_id` (an integer), `enrolled_at` (a string), `expires_at?` (a string), `completed_at?` (a string), `percent_complete` (an integer)), `meta` (an object with `total` (an integer), `number_of_pages` (an integer)).
