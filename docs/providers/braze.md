# Braze

Generated from [`src/catalogue/braze.ts`](../../src/catalogue/braze.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.braze.com/docs/api/basics>
- Id: `braze`, imported from `0-integrations/catalogue/braze`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{restHost}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `restHost` | REST endpoint | the person | `rest.iad-01.braze.com` | `rest.iad-01.braze.com`, `rest.iad-02.braze.com`, `rest.iad-03.braze.com`, `rest.iad-04.braze.com`, `rest.iad-05.braze.com`, `rest.iad-06.braze.com`, `rest.iad-07.braze.com`, `rest.iad-08.braze.com`, `rest.us-10.braze.com`, `rest.fra-01.braze.eu`, `rest.fra-02.braze.eu`, `rest.au-01.braze.com`, `rest.id-01.braze.com`, `rest.jp-01.braze.com`, `rest.kr-01.braze.com` | Your instance's REST endpoint, shown with your API keys in Settings \> APIs and Identifiers \> API Keys. |
| `apiKey` | REST API key | the person, secret |  |  | A REST API key from Settings \> APIs and Identifiers, with the campaigns.list, campaigns.details, segments.list, users.export.ids and users.track permissions: a key's permissions cannot be edited later. On a contract billed by data points (older, multi-year contracts), each custom attribute sent to /users/track consumes one. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.segments.list(…)`

`GET /segments/list` · [docs](<https://www.braze.com/docs/api/endpoints/export/segments/get_segment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort_direction` | query | a string, one of `asc`, `desc` | no | By creation time; asc by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `analytics_tracking_enabled?` (a boolean), `tags?` (a list, each a string).

Paged (`page`), read with `for await`.

### `api.users.search(…)`

`POST /users/export/ids` · [docs](<https://www.braze.com/docs/api/endpoints/export/user_data/post_users_identifier>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_ids` | body | a list, each a string | no | Up to 50. |
| `email_address` | body | a string | no |  |
| `phone` | body | a string | no | In E.164 format. |
| `braze_id` | body | a string | no |  |
| `fields_to_export` | body | a list, each a string | no | The fields to answer; required for a workspace onboarded on or after 22 August 2024. |

Give every argument of at least one set: `external_ids`; or `email_address`; or `phone`; or `braze_id`.

Returns an object with `message` (a string), `users?` (a list, each an object with `external_id?` (a string), `braze_id?` (a string), `email?` (a string), `phone?` (a string), `first_name?` (a string), `last_name?` (a string), `email_subscribe?` (a string), `created_at?` (a string)).

### `api.users.create(…)`

`POST /users/track` · [docs](<https://www.braze.com/docs/api/endpoints/user_data/post_user_track>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `attributes` | body | a list, each any JSON value | yes | Up to 75 user attribute objects (at least one: the entry does not check), each naming one of external\_id, user\_alias, braze\_id, email or phone; other keys are profile or custom attributes. email\_subscribe and push\_subscribe set the user's subscription state, opted\_in, unsubscribed or subscribed (neither opted in nor out), as /users/track updates it (no page says more on setting a value for a user who unsubscribed). subscription\_groups set each group subscribed or unsubscribed, for the user and any user with the same email. A user whose email changes to an address already in the workspace inherits its state; with Resubscribe users when they update their email turned on, Braze resubscribes a previously unsubscribed user only when the new address is not already on the unsubscribe list. Events and purchases are not declared. |

Returns an object with `message` (a string), `request_id` (a string), `attributes_processed?` (an integer).

### `api.campaigns.list(…)`

`GET /campaigns/list` · [docs](<https://www.braze.com/docs/api/endpoints/export/campaigns/get_campaigns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `include_archived` | query | a boolean | no |  |
| `sort_direction` | query | a string, one of `asc`, `desc` | no | By creation time; asc by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `is_api_campaign?` (a boolean), `tags?` (a list, each a string), `last_edited?` (a string).

Paged (`page`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/details` · [docs](<https://www.braze.com/docs/api/endpoints/export/campaigns/get_campaign_details>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign_id` | query | a string | yes |  |

Returns an object with `name?` (a string), `draft?` (a boolean), `enabled?` (a boolean), `archived?` (a boolean), `schedule_type?` (a string), `channels?` (a list, each a string), `created_at?` (a string), `updated_at?` (a string).
