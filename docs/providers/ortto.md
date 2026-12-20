# Ortto

Generated from [`src/catalogue/ortto.ts`](../../src/catalogue/ortto.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://help.ortto.com/a-223-developer-guide>
- Import: `import { ortto } from '0-integrations/catalogue/ortto'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the user | `api.ap3api.com` | `api.ap3api.com`, `api.au.ap3api.com`, `api.eu.ap3api.com` | Your instance region: api.au.ap3api.com for Australia, api.eu.ap3api.com for Europe, api.ap3api.com for every other. |
| `apiKey` | Custom API key | the user, secret |  |  | The private API key of a Custom API (advanced) data source in your Ortto account; Ortto asks for a separate key for each application. Its Merge strategy setting (the default merge\_by fields) applies when a request names none. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.audiences.list(…)`

`POST /audiences/get` · [docs](<https://help.ortto.com/a-268-retrieve-a-list-of-audiences-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search_term` | body | `string` | no |  |
| `limit` | body | `integer` | no | At most 40 a page. |
| `archived` | body | `boolean` | no |  |
| `retention` | body | `boolean` | no |  |

Yields `{ id: string; name?: string; type?: string; ready?: boolean; members?: integer; subscribers?: integer; created?: string; edited_at?: string }`.

Paged (`offset`), read with `for await`.

### `api.people.list(…)`

`POST /person/get` · [docs](<https://help.ortto.com/a-258-retrieve-one-or-more-people-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | `integer` | no | 1 to 500, 50 by default. |
| `fields` | body | `string[]` | no | The person field ids to answer (str::email, str::first), at most 150. |
| `filter` | body | `unknown` | no | A filter on person fields, such as { "$str::is": { field\_id, value } }. |
| `q` | body | `string` | no |  |
| `sort_by_field_id` | body | `string` | no |  |
| `sort_order` | body | `string` (`asc`, `desc`) | no |  |

Yields `{ id: string; fields?: unknown }`.

Paged (`offset`), read with `for await`.

### `api.people.create(…)`

`POST /person/merge` · [docs](<https://help.ortto.com/a-257-create-or-update-one-or-more-people-merge>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `people` | body | `{ fields: unknown; tags?: string[]; unset_tags?: string[] }[]` | yes | 1 to 100 people (an empty list is not refused by the entry), each its person fields by field id (str::email, str::first, str:cm:\<custom\>), with a value for the merge key: the merge\_by fields the call gives, else the unique identifier list of the key's Custom API data source; tags to apply and to remove; bol::p and bol::sp the email and SMS permissions (bol::p true sets a person's email permission back to true); null clears a field. |
| `merge_by` | body | `string[]` | no | The field ids that find an existing person to update; the key's defaults when left out. |
| `merge_strategy` | body | `integer` | no | 1 append only, 2 overwrite existing (the default), 3 ignore existing people. |
| `skip_non_existing` | body | `boolean` | no | true updates existing people and adds none. |
| `async` | body | `boolean` | no |  |

Returns provider response as-is (or `null` when empty).

### `api.subscriptions.create(…)`

`PUT /audience/subscribe` · [docs](<https://help.ortto.com/a-269-subscribe-or-unsubscribe-people-to-from-an-audience-subscribe>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `audience_id` | body | `string` | yes | The audience's id, from its URL in Ortto. |
| `people` | body | `{ email?: string; external_id?: string; person_id?: string; subscribed: true }[]` | yes | Up to 1000 people (an empty list is not refused by the entry), each named by one of email, external\_id or person\_id (the entry does not check that one is given) and subscribed to the audience's email (true subscribes a person who unsubscribed from it again); a person must already be a member of the audience. |
| `async` | body | `boolean` | no |  |

Returns provider response as-is (or `null` when empty).

### `api.events.create(…)`

`POST /activities/create` · [docs](<https://help.ortto.com/a-271-create-a-custom-activity-event-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `activities` | body | `{ activity_id: string; attributes?: unknown; fields?: unknown; person_id?: string }[]` | yes | Each activity names its custom activity id, its attributes, and its person: the person fields that find or create them (with a value for the merge key), or a person\_id, which ignores the fields; the entry does not check that one is given. In fields, bol::p sets the email permission (false opts out; true sets it back to true for one who opted out), and a person the activity creates is opted in to email unless bol::p is false. |
| `merge_by` | body | `string[]` | no |  |

Returns `{ activities?: { person_id?: string; status?: string; person_status?: string; activity_id?: string }[] }`.

### `api.campaigns.list(…)`

`POST /campaign/calendar` · [docs](<https://help.ortto.com/a-695-retrieve-a-list-of-sent-campaigns-calendar>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `start` | body | `{ year: integer; month: integer }` | yes |
| `end` | body | `{ year: integer; month: integer }` | yes |
| `timezone` | body | `string` | yes |

Returns `{ campaigns: { id: string; name?: string; type?: string; state?: string; asset_id?: string; sending_at?: string; sent_at?: string }[] }`.

## Webhook

HTTP Basic: `authorization` is `Basic ` + base64(`user:password`).

Webhook endpoint: `<baseUrl>/webhooks/ortto`.
