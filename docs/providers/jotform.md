# Jotform

Generated from [`src/catalogue/jotform.ts`](../../src/catalogue/jotform.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `jotform`, imported from `0-integrations/catalogue/jotform`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.jotform.com/docs/
- Base URL: `https://{apiHost}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | API URL | the person | `api.jotform.com` | `api.jotform.com`, `eu-api.jotform.com`, `hipaa-api.jotform.com` | api.jotform.com for standard use, eu-api.jotform.com for EU, hipaa-api.jotform.com for HIPAA. An Enterprise domain is not supported. |
| `apiKey` | API key | the person, secret |  |  | From My Account > API: Create a new API Key. Calls a day are limited by plan (1,000 for Starter, 100,000 for Gold; Enterprise has none). |

```ts
import { jotform } from '0-integrations/catalogue/jotform';

// In integrations({ ... }):
entries: [jotform],

// The person's form posts { secret: { apiKey }, values: { apiHost } } to https://app.example.com/api/integrations/connect/jotform.
const api = await app.open(jotform, connectionId, owner);
const answer = await api?.forms.list();
```

## Operations

A key ending in `?` may be missing or null.

### `forms.list`

`GET /user/forms` · [docs](https://api.jotform.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | 20 by default, at most 1000. |

Returns an object with `content` (a list, each an object with `id` (a string), `title?` (a string), `status?` (a string), `url?` (a string), `count?` (a string), `created_at?` (a string), `updated_at?` (a string)).

Paged (`offset`): a walk reads the records at `content`.

### `forms.get`

`GET /form/{id}` · [docs](https://api.jotform.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The form id, the number in the form's URL. |

Returns an object with `content` (any JSON value).

### `submissions.list`

`GET /form/{id}/submissions` · [docs](https://api.jotform.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The form id, the number in the form's URL. |
| `limit` | query | a number | no | 20 by default, at most 1000. |

Returns an object with `content` (a list, each an object with `id` (a string), `form_id?` (a string), `status?` (a string), `new?` (a string), `created_at?` (a string), `updated_at?` (a string), `answers?` (any JSON value)).

Paged (`offset`): a walk reads the records at `content`.

### `submissions.get`

`GET /submission/{id}` · [docs](https://api.jotform.com/docs/)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The submission id. |

Returns an object with `content` (an object with `id` (a string), `form_id?` (a string), `status?` (a string), `new?` (a string), `created_at?` (a string), `updated_at?` (a string), `answers?` (any JSON value)).
