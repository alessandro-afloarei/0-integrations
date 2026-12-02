# Bonusly

Generated from [`src/catalogue/bonusly.ts`](../../src/catalogue/bonusly.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `bonusly`, imported from `0-integrations/catalogue/bonusly`
- Categories: hr
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.bonus.ly/docs/authentication.md
- Base URL: `https://bonus.ly/api`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | A Global or Tech admin creates it under Company, Integrations, API & Tokens, with user:read and read access to recognitions; it expires within 365 days. The API needs a paid plan. |

```ts
import { bonusly } from '0-integrations/catalogue/bonusly';

// In integrations({ ... }):
entries: [bonusly],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/bonusly.
const api = await app.open(bonusly, connectionId, owner);
const answer = await api?.users.list();
```

## Operations

A key ending in `?` may be missing or null.

### `users.list`

`GET /v1/users` · [docs](https://docs.bonus.ly/reference/list_users.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Users whose email contains it. |
| `include_archived` | query | a boolean | no | Deactivated users too. |
| `limit` | query | an integer | no | 1 to 100, 100 by default. |

Returns an object with `result` (a list, each an object with `id` (a string), `full_name` (a string), `display_name` (a string), `email` (a string), `user_mode` (a string), `status` (a string), `last_active_at?` (a string), `created_at?` (a string)).

Paged (`offset`): a walk reads the records at `result`.

### `users.get`

`GET /v1/users/{id}` · [docs](https://docs.bonus.ly/reference/get_user.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `result` (an object with `id` (a string), `full_name` (a string), `display_name` (a string), `email` (a string), `user_mode` (a string), `status` (a string), `last_active_at?` (a string), `created_at?` (a string)), or null when it is not found.

### `bonuses.list`

`GET /v1/bonuses` · [docs](https://docs.bonus.ly/reference/list_bonuses.md)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start_time` | query | a string | no | ISO 8601, inclusive. |
| `end_time` | query | a string | no | ISO 8601, inclusive. |
| `giver_email` | query | a string | no |  |
| `receiver_email` | query | a string | no |  |
| `hashtag` | query | a string | no |  |
| `limit` | query | an integer | no | 1 to 100, 20 by default. |

Returns an object with `result` (a list, each an object with `id` (a string), `parent_bonus_id?` (a string), `created_at?` (a string), `hashtag?` (a string), `giver` (an object with `id` (a string)), `receivers` (a list, each an object with `id` (a string))).

Paged (`offset`): a walk reads the records at `result`.
