# Jotform

Generated from [`src/catalogue/jotform.ts`](../../src/catalogue/jotform.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api.jotform.com/docs/>
- Id: `jotform`, imported from `0-integrations/catalogue/jotform`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `apikey` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | API URL | the person | `api.jotform.com` | `api.jotform.com`, `eu-api.jotform.com`, `hipaa-api.jotform.com` | api.jotform.com for standard use, eu-api.jotform.com for EU, hipaa-api.jotform.com for HIPAA. An Enterprise domain is not supported. |
| `apiKey` | API key | the person, secret |  |  | From My Account \> API: Create a new API Key. Calls a day are limited by plan (1,000 for Starter, 100,000 for Gold; Enterprise has none). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.forms.list(…)`

`GET /user/forms` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | a number | no | 20 by default, at most 1000. |

Yields each record: an object with `id` (a string), `title?` (a string), `status?` (a string), `url?` (a string), `count?` (a string), `created_at?` (a string), `updated_at?` (a string).

Paged (`offset`), read with `for await`.

### `api.forms.get(…)`

`GET /form/{id}` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The form id, the number in the form's URL. |

Returns an object with `content` (any JSON value).

### `api.submissions.list(…)`

`GET /form/{id}/submissions` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The form id, the number in the form's URL. |
| `limit` | query | a number | no | 20 by default, at most 1000. |

Yields each record: an object with `id` (a string), `form_id?` (a string), `status?` (a string), `new?` (a string), `created_at?` (a string), `updated_at?` (a string), `answers?` (any JSON value).

Paged (`offset`), read with `for await`.

### `api.submissions.get(…)`

`GET /submission/{id}` · [docs](<https://api.jotform.com/docs/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes | The submission id. |

Returns an object with `content` (an object with `id` (a string), `form_id?` (a string), `status?` (a string), `new?` (a string), `created_at?` (a string), `updated_at?` (a string), `answers?` (any JSON value)).
