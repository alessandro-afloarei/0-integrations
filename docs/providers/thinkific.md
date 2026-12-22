# Thinkific

Generated from [`src/catalogue/thinkific.ts`](../../src/catalogue/thinkific.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://support.thinkific.dev/hc/en-us/articles/38357676036887-Authorization-using-API-Access-Token>
- Import: `import { thinkific } from '0-integrations/catalogue/thinkific'`
- Categories: hr
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.thinkific.com/api/public/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.thinkific` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://{subdomain}.thinkific.com/oauth2/authorize`; the code is exchanged at `https://{subdomain}.thinkific.com/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `subdomain` | Thinkific subdomain | the user | The name before .thinkific.com in your site's Thinkific address: acme for acme.thinkific.com. |

Before consenting, the user reads: “Only the Site Owner can install the app on the site, after Thinkific shows the scopes the app set in its Partner Portal. Once it is installed, whoever signs in through it gets a token for their own role: a student's is refused by the reads this connection makes. These reads need the Courses, Enrollments, Groups and Users \[General\] read scopes, which also reach bundle enrollments, a group's analysts and the course and enrollment webhooks. Users \[General\] leaves out each user's name and email, which need Users \[Profile\]; that scope also shows custom profile field definitions and the user sign-in, sign-up and update webhooks. Any other scope the app set reaches what Thinkific's scope list gives it, among them writes to users, enrollments, coupons, groups and site scripts, and external orders and refunds. Access lasts 24 hours and is renewed with a refresh token that never expires and works once.”

- Redirect URI: `<baseUrl>/callback/thinkific`.
- Scopes: none.
- Refresh: `https://{subdomain}.thinkific.com/oauth2/token`.
- Revoke: client-authenticated `POST https://{subdomain}.thinkific.com/oauth2/revoke` with access token (`{clientId}` is the OAuth client id).

### Key

Use `signInWith(thinkific, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `accessToken` | API Access Token | the user, secret | For your own Thinkific site: Thinkific makes API Access Tokens for one site and its private or one-off app; an app other sites use signs in with OAuth 2, the first way to connect. Create one under Settings, Code \& Analytics, API Access Tokens, on the Grow/Pro + Growth plan or higher; it stops working at the expiry date you pick. It acts as the Site Owner: it can also create, change and delete users, categories, coupons, promotions and instructors, create and change enrollments, create and delete groups, read orders, get a learner's express sign-in link, and record external orders and refunds. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.users.list(…)`

`GET /users` · [docs](<https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 25 by default, 250 at most. |

Yields `{ id: integer; first_name?: string; last_name?: string; email?: string; roles?: string[]; lifecycle_state?: string; created_at?: string }`.

Paged (`page`), read with `for await`.

### `api.users.get(…)`

`GET /users/{id}` · [docs](<https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; first_name?: string; last_name?: string; email?: string; roles?: string[]; lifecycle_state?: string; created_at?: string }` (or `null` on 404).

### `api.groups.list(…)`

`GET /groups` · [docs](<https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 25 by default, 250 at most. |

Yields `{ id: number; name: string; created_at: string }`.

Paged (`page`), read with `for await`.

### `api.courses.list(…)`

`GET /courses` · [docs](<https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 25 by default, 250 at most. |

Yields `{ id: integer; name: string; slug?: string; description?: string; product_id: number; instructor_id: number; reviews_enabled: boolean; user_id?: number }`.

Paged (`page`), read with `for await`.

### `api.courses.get(…)`

`GET /courses/{id}` · [docs](<https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ id: integer; name: string; slug?: string; description?: string; product_id: number; instructor_id: number; reviews_enabled: boolean; user_id?: number }` (or `null` on 404).

### `api.enrollments.list(…)`

`GET /enrollments` · [docs](<https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[course_id]` | query | `integer` | no | Only this course's enrollments. |
| `limit` | query | `integer` | no | 25 by default, 250 at most. |

Yields `{ id: integer; user_id: integer; course_id: integer; percentage_completed: number; completed: boolean; expired: boolean; is_free_trial: boolean; updated_at: string }`.

Paged (`page`), read with `for await`.

## Webhook

HMAC-SHA256 of the raw body (hex) in `x-thinkific-hmac-sha256`.

Webhook endpoint: `<baseUrl>/webhooks/thinkific`.
