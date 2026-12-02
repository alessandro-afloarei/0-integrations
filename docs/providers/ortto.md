# Ortto

Generated from [`src/catalogue/ortto.ts`](../../src/catalogue/ortto.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://help.ortto.com/a-223-developer-guide>
- Id: `ortto`, imported from `0-integrations/catalogue/ortto`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{apiHost}/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiHost` | Region | the person | `api.ap3api.com` | `api.ap3api.com`, `api.au.ap3api.com`, `api.eu.ap3api.com` | Your instance region: api.au.ap3api.com for Australia, api.eu.ap3api.com for Europe, api.ap3api.com for every other. |
| `apiKey` | Custom API key | the person, secret |  |  | The private API key of a Custom API (advanced) data source in your Ortto account; Ortto asks for a separate key for each application. Its Merge strategy setting (the default merge\_by fields) applies when a request names none. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.audiences.list(…)`

`POST /audiences/get` · [docs](<https://help.ortto.com/a-268-retrieve-a-list-of-audiences-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `search_term` | body | a string | no |  |
| `limit` | body | an integer | no | At most 40 a page. |
| `archived` | body | a boolean | no |  |
| `retention` | body | a boolean | no |  |

Yields each record: an object with `id` (a string), `name?` (a string), `type?` (a string), `ready?` (a boolean), `members?` (an integer), `subscribers?` (an integer), `created?` (a string), `edited_at?` (a string).

Paged (`offset`), read with `for await`.

### `api.people.list(…)`

`POST /person/get` · [docs](<https://help.ortto.com/a-258-retrieve-one-or-more-people-get>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | body | an integer | no | 1 to 500, 50 by default. |
| `fields` | body | a list, each a string | no | The person field ids to answer (str::email, str::first), at most 150. |
| `filter` | body | any JSON value | no | A filter on person fields, such as { "$str::is": { field\_id, value } }. |
| `q` | body | a string | no |  |
| `sort_by_field_id` | body | a string | no |  |
| `sort_order` | body | a string, one of `asc`, `desc` | no |  |

Yields each record: an object with `id` (a string), `fields?` (any JSON value).

Paged (`offset`), read with `for await`.

### `api.people.create(…)`

`POST /person/merge` · [docs](<https://help.ortto.com/a-257-create-or-update-one-or-more-people-merge>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `people` | body | a list, each an object with `fields` (any JSON value), `tags?` (a list, each a string), `unset_tags?` (a list, each a string) | yes | 1 to 100 people (an empty list is not refused by the entry), each its person fields by field id (str::email, str::first, str:cm:\<custom\>), with a value for the merge key: the merge\_by fields the call gives, else the unique identifier list of the key's Custom API data source; tags to apply and to remove; bol::p and bol::sp the email and SMS permissions (bol::p true sets a person's email permission back to true); null clears a field. |
| `merge_by` | body | a list, each a string | no | The field ids that find an existing person to update; the key's defaults when left out. |
| `merge_strategy` | body | an integer | no | 1 append only, 2 overwrite existing (the default), 3 ignore existing people. |
| `skip_non_existing` | body | a boolean | no | true updates existing people and adds none. |
| `async` | body | a boolean | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.subscriptions.create(…)`

`PUT /audience/subscribe` · [docs](<https://help.ortto.com/a-269-subscribe-or-unsubscribe-people-to-from-an-audience-subscribe>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `audience_id` | body | a string | yes | The audience's id, from its URL in Ortto. |
| `people` | body | a list, each an object with `email?` (a string), `external_id?` (a string), `person_id?` (a string), `subscribed` (`true`) | yes | Up to 1000 people (an empty list is not refused by the entry), each named by one of email, external\_id or person\_id (the entry does not check that one is given) and subscribed to the audience's email (true subscribes a person who unsubscribed from it again); a person must already be a member of the audience. |
| `async` | body | a boolean | no |  |

Returns the answer as the provider sends it, or `null` when it is empty.

### `api.events.create(…)`

`POST /activities/create` · [docs](<https://help.ortto.com/a-271-create-a-custom-activity-event-create>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `activities` | body | a list, each an object with `activity_id` (a string), `attributes?` (any JSON value), `fields?` (any JSON value), `person_id?` (a string) | yes | Each activity names its custom activity id, its attributes, and its person: the person fields that find or create them (with a value for the merge key), or a person\_id, which ignores the fields; the entry does not check that one is given. In fields, bol::p sets the email permission (false opts out; true sets it back to true for one who opted out), and a person the activity creates is opted in to email unless bol::p is false. |
| `merge_by` | body | a list, each a string | no |  |

Returns an object with `activities?` (a list, each an object with `person_id?` (a string), `status?` (a string), `person_status?` (a string), `activity_id?` (a string)).

### `api.campaigns.list(…)`

`POST /campaign/calendar` · [docs](<https://help.ortto.com/a-695-retrieve-a-list-of-sent-campaigns-calendar>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `start` | body | an object with `year` (an integer), `month` (an integer) | yes |  |
| `end` | body | an object with `year` (an integer), `month` (an integer) | yes |  |
| `timezone` | body | a string | yes |  |

Returns an object with `campaigns` (a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `state?` (a string), `asset_id?` (a string), `sending_at?` (a string), `sent_at?` (a string)).

## Webhook

HTTP Basic: the `authorization` header is `Basic ` and the base64 of the secret, `user:password`.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/ortto`.
