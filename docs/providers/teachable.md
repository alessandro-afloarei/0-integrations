# Teachable

Generated from [`src/catalogue/teachable.ts`](../../src/catalogue/teachable.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.teachable.com/docs/authentication.md>
- Import: `import { teachable } from '0-integrations/catalogue/teachable'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://developers.teachable.com`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `apikey` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Teachable school: Teachable's terms keep the API to your school's internal business use. A school owner creates the key under Settings, then API, on the Growth plan or higher. It can also create and update users, enroll and unenroll them, mark lectures complete, and read the school's sales, pricing plans, quiz responses and users' last sign-in IPs. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /v1/users` · [docs](<https://docs.teachable.com/reference/listusers.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `per` | query | `integer` | no | 20 at most. |

Yields `{ id: integer; email: string; name?: string }`.

Paged (`page`), read with `for await`.

### `api.users.get(…)`

`GET /v1/users/{user_id}` · [docs](<https://docs.teachable.com/reference/showuser.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `user_id` | path | `integer` | yes |

Returns `{ id: integer; email: string; name?: string }` (or `null` on 404).

### `api.courses.list(…)`

`GET /v1/courses` · [docs](<https://docs.teachable.com/reference/listcourses.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `name` | query | `string` | no |  |
| `is_published` | query | `boolean` | no |  |
| `per` | query | `integer` | no | 20 at most. |

Yields `{ id: integer; name: string; heading?: string; is_published: boolean; image_url?: string }`.

Paged (`page`), read with `for await`.

### `api.courses.get(…)`

`GET /v1/courses/{course_id}` · [docs](<https://docs.teachable.com/reference/showcourse.md>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `course_id` | path | `integer` | yes |

Returns `{ course: { id: integer; name: string; heading?: string; is_published: boolean; image_url?: string } }` (or `null` on 404).

### `api.enrollments.list(…)`

`GET /v1/courses/{course_id}/enrollments` · [docs](<https://docs.teachable.com/reference/showcourseenrollments.md>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `course_id` | path | `integer` | yes |  |
| `enrolled_in_after` | query | `string` | no | ISO 8601. |
| `enrolled_in_before` | query | `string` | no | ISO 8601. |
| `sort_direction` | query | `string` (`asc`, `desc`) | no |  |

Returns `{ enrollments: { user_id: integer; enrolled_at: string; expires_at?: string; completed_at?: string; percent_complete: integer }[]; meta: { total: integer; number_of_pages: integer } }`.
