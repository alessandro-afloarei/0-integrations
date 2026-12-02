# Thinkific

Generated from [`src/catalogue/thinkific.ts`](../../src/catalogue/thinkific.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `thinkific`, imported from `0-integrations/catalogue/thinkific`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://support.thinkific.dev/hc/en-us/articles/38357676036887-Authorization-using-API-Access-Token
- Base URL: `https://api.thinkific.com/api/public/v1`

## Sign-in

### OAuth 2

The person consents at `https://{subdomain}.thinkific.com/oauth2/authorize`; the code is exchanged at `https://{subdomain}.thinkific.com/oauth2/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `subdomain` | Thinkific subdomain | the person |  |  | The name before .thinkific.com in your site's Thinkific address: acme for acme.thinkific.com. |

Before consenting, the person reads: “Only the Site Owner can install the app on the site, after Thinkific shows the scopes the app set in its Partner Portal. Once it is installed, whoever signs in through it gets a token for their own role: a student's is refused by the reads this connection makes. These reads need the Courses, Enrollments, Groups and Users [General] read scopes, which also reach bundle enrollments, a group's analysts and the course and enrollment webhooks. Users [General] leaves out each user's name and email, which need Users [Profile]; that scope also shows custom profile field definitions and the user sign-in, sign-up and update webhooks. Any other scope the app set reaches what Thinkific's scope list gives it, among them writes to users, enrollments, coupons, groups and site scripts, and external orders and refunds. Access lasts 24 hours and is renewed with a refresh token that never expires and works once.”

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://{subdomain}.thinkific.com/oauth2/token`.
- Revoke: none declared.

```ts
import { thinkific } from '0-integrations/catalogue/thinkific';

// In integrations({ ... }):
entries: [thinkific],
oauth: { thinkific: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/thinkific; the person starts with a form posted to https://app.example.com/api/integrations/connect/thinkific.
const api = await app.open(thinkific, connectionId, owner);
const answer = await api?.users.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | API Access Token | the person, secret |  |  | For your own Thinkific site: Thinkific makes API Access Tokens for one site and its private or one-off app; an app other sites use signs in with OAuth 2, the first way to connect. Create one under Settings, Code & Analytics, API Access Tokens, on the Grow/Pro + Growth plan or higher; it stops working at the expiry date you pick. It acts as the Site Owner: it can also create, change and delete users, categories, coupons, promotions and instructors, create and change enrollments, create and delete groups, read orders, get a learner's express sign-in link, and record external orders and refunds. |

```ts
import { thinkific } from '0-integrations/catalogue/thinkific';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(thinkific, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/thinkific.
const api = await app.open(thinkific, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /users` · [docs](https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 25 by default, 250 at most. |

Returns an object with `items` (a list, each an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `roles?` (a list, each a string), `lifecycle_state?` (a string), `created_at?` (a string)).

Paged (`page`): a walk reads the records at `items`.

### `users.get`

`GET /users/{id}` · [docs](https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `roles?` (a list, each a string), `lifecycle_state?` (a string), `created_at?` (a string), or null when it is not found.

### `groups.list`

`GET /groups` · [docs](https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 25 by default, 250 at most. |

Returns an object with `items` (a list, each an object with `id` (a number), `name` (a string), `created_at` (a string)).

Paged (`page`): a walk reads the records at `items`.

### `courses.list`

`GET /courses` · [docs](https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 25 by default, 250 at most. |

Returns an object with `items` (a list, each an object with `id` (an integer), `name` (a string), `slug?` (a string), `description?` (a string), `product_id` (a number), `instructor_id` (a number), `reviews_enabled` (a boolean), `user_id?` (a number)).

Paged (`page`): a walk reads the records at `items`.

### `courses.get`

`GET /courses/{id}` · [docs](https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `id` (an integer), `name` (a string), `slug?` (a string), `description?` (a string), `product_id` (a number), `instructor_id` (a number), `reviews_enabled` (a boolean), `user_id?` (a number), or null when it is not found.

### `enrollments.list`

`GET /enrollments` · [docs](https://developers.thinkific.com/openapi/thinkific-admin-api-v1.yaml)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `query[course_id]` | query | an integer | no | Only this course's enrollments. |
| `limit` | query | an integer | no | 25 by default, 250 at most. |

Returns an object with `items` (a list, each an object with `id` (an integer), `user_id` (an integer), `course_id` (an integer), `percentage_completed` (a number), `completed` (a boolean), `expired` (a boolean), `is_free_trial` (a boolean), `updated_at` (a string)).

Paged (`page`): a walk reads the records at `items`.

## Webhook

HMAC-SHA256 of the raw body, hex, in the `x-thinkific-hmac-sha256` header.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/thinkific` once `webhooks: { secrets: { thinkific: secret } }` holds the secret.
