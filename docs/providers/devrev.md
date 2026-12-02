# DevRev

Generated from [`src/catalogue/devrev.ts`](../../src/catalogue/devrev.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developer.devrev.ai/about/authentication>
- Id: `devrev`, imported from `0-integrations/catalogue/devrev`
- Categories: support
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.devrev.ai`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Personal access token | the person, secret |  |  | For your own DevRev organization: Settings \> Account \> Personal Access Token. It has your privileges on DevRev and the validity you set. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.works.list(…)`

`GET /works.list` · [docs](<https://developer.devrev.ai/api-reference/works/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | query | a string | no | `ticket` for tickets (also `issue`, `opportunity`, `task`). |
| `limit` | query | an integer | no | 50 by default. |

Yields each record: an object with `id` (a string), `type` (a string), `title` (a string), `display_id?` (a string), `stage?` (an object with `name?` (a string)), `severity?` (a string), `created_date?` (a string), `modified_date?` (a string).

Paged (`cursor`), read with `for await`.

### `api.works.get(…)`

`GET /works.get` · [docs](<https://developer.devrev.ai/api-reference/works/get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | query | a string | yes |  |

Returns an object with `work` (an object with `id` (a string), `type` (a string), `title` (a string), `display_id?` (a string), `stage?` (an object with `name?` (a string)), `severity?` (a string), `created_date?` (a string), `modified_date?` (a string)), or `null` when it is not found.

### `api.works.create(…)`

`POST /works.create` · [docs](<https://developer.devrev.ai/api-reference/works/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | `ticket` | yes |  |
| `title` | body | a string | yes |  |
| `applies_to_part` | body | a string | yes | The part the ticket applies to. |
| `owned_by` | body | a list, each a string | yes | The users that own the ticket. |
| `body` | body | a string | no |  |
| `rev_org` | body | a string | no |  |
| `reported_by` | body | a list, each a string | no |  |
| `severity` | body | a string, one of `blocker`, `high`, `low`, `medium` | no |  |

Returns an object with `work` (an object with `id` (a string), `type` (a string), `title` (a string), `display_id?` (a string), `stage?` (an object with `name?` (a string)), `severity?` (a string), `created_date?` (a string), `modified_date?` (a string)).

### `api.works.update(…)`

`POST /works.update` · [docs](<https://developer.devrev.ai/api-reference/works/update>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | body | a string | yes |  |
| `type` | body | `ticket` | no |  |
| `title` | body | a string | no |  |
| `body` | body | a string | no |  |
| `stage` | body | an object with `name?` (a string) | no |  |
| `owned_by` | body | an object with `set` (a list, each a string) | no |  |
| `severity` | body | a string, one of `blocker`, `high`, `low`, `medium` | no | With `type` `ticket`. |

Returns an object with `work` (an object with `id` (a string), `type` (a string), `title` (a string), `display_id?` (a string), `stage?` (an object with `name?` (a string)), `severity?` (a string), `created_date?` (a string), `modified_date?` (a string)).

### `api.timelineEntries.list(…)`

`GET /timeline-entries.list` · [docs](<https://developer.devrev.ai/api-reference/timeline-entries/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object` | query | a string | yes | The ticket's ID. |
| `limit` | query | an integer | no | A page may hold fewer entries, even none, before the last. |

Yields each record: an object with `id` (a string), `type` (a string), `object` (a string), `body?` (any JSON value), `visibility?` (a string), `created_by?` (an object with `id?` (a string), `display_name?` (a string)), `created_date?` (a string).

Paged (`cursor`), read with `for await`.

### `api.timelineEntries.create(…)`

`POST /timeline-entries.create` · [docs](<https://developer.devrev.ai/api-reference/timeline-entries/create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `type` | body | `timeline_comment` | yes |  |
| `object` | body | a string | yes | The ticket's ID. |
| `body` | body | a string | no |  |
| `visibility` | body | a string, one of `external`, `internal`, `private`, `public` | no | `external` (the default) is visible to the customer; `internal` to your organization only; `private` to the creator. |

Returns an object with `timeline_entry` (an object with `id` (a string), `type` (a string), `object` (a string), `body?` (any JSON value), `visibility?` (a string), `created_by?` (an object with `id?` (a string), `display_name?` (a string)), `created_date?` (a string)).

### `api.revUsers.list(…)`

`GET /rev-users.list` · [docs](<https://developer.devrev.ai/api-reference/rev-users/list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no | Rev users with this email. |
| `limit` | query | an integer | no | 50 by default. |

Yields each record: an object with `id` (a string), `display_id?` (a string), `display_name?` (a string), `full_name?` (a string), `email?` (a string), `rev_org?` (an object with `id?` (a string), `display_name?` (a string)), `created_date?` (a string), `modified_date?` (a string).

Paged (`cursor`), read with `for await`.
