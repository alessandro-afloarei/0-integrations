# Braze

Generated from [`src/catalogue/braze.ts`](../../src/catalogue/braze.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.braze.com/docs/api/basics>
- Import: `import { braze } from '0-integrations/catalogue/braze'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{restHost}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `restHost` | REST endpoint | the user | `rest.iad-01.braze.com` | `rest.iad-01.braze.com`, `rest.iad-02.braze.com`, `rest.iad-03.braze.com`, `rest.iad-04.braze.com`, `rest.iad-05.braze.com`, `rest.iad-06.braze.com`, `rest.iad-07.braze.com`, `rest.iad-08.braze.com`, `rest.us-10.braze.com`, `rest.fra-01.braze.eu`, `rest.fra-02.braze.eu`, `rest.au-01.braze.com`, `rest.id-01.braze.com`, `rest.jp-01.braze.com`, `rest.kr-01.braze.com` | Your instance's REST endpoint, shown with your API keys in Settings \> APIs and Identifiers \> API Keys. |
| `apiKey` | REST API key | the user, secret |  |  | A REST API key from Settings \> APIs and Identifiers, with the campaigns.list, campaigns.details, segments.list, users.export.ids and users.track permissions: a key's permissions cannot be edited later. On a contract billed by data points (older, multi-year contracts), each custom attribute sent to /users/track consumes one. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.segments.list(…)`

`GET /segments/list` · [docs](<https://www.braze.com/docs/api/endpoints/export/segments/get_segment>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `sort_direction` | query | `string` (`asc`, `desc`) | no | By creation time; asc by default. |

Yields `{ id: string; name?: string; analytics_tracking_enabled?: boolean; tags?: string[] }`.

Paged (`page`), read with `for await`.

### `api.users.search(…)`

`POST /users/export/ids` · [docs](<https://www.braze.com/docs/api/endpoints/export/user_data/post_users_identifier>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `external_ids` | body | `string[]` | no | Up to 50. |
| `email_address` | body | `string` | no |  |
| `phone` | body | `string` | no | In E.164 format. |
| `braze_id` | body | `string` | no |  |
| `fields_to_export` | body | `string[]` | no | The fields to answer; required for a workspace onboarded on or after 22 August 2024. |

Require at least one set: `external_ids`; or `email_address`; or `phone`; or `braze_id`.

Returns `{ message: string; users?: { external_id?: string; braze_id?: string; email?: string; phone?: string; first_name?: string; last_name?: string; email_subscribe?: string; created_at?: string }[] }`.

### `api.users.create(…)`

`POST /users/track` · [docs](<https://www.braze.com/docs/api/endpoints/user_data/post_user_track>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `attributes` | body | `unknown[]` | yes | Up to 75 user attribute objects (at least one: the entry does not check), each naming one of external\_id, user\_alias, braze\_id, email or phone; other keys are profile or custom attributes. email\_subscribe and push\_subscribe set the user's subscription state, opted\_in, unsubscribed or subscribed (neither opted in nor out), as /users/track updates it (no page says more on setting a value for a user who unsubscribed). subscription\_groups set each group subscribed or unsubscribed, for the user and any user with the same email. A user whose email changes to an address already in the workspace inherits its state; with Resubscribe users when they update their email turned on, Braze resubscribes a previously unsubscribed user only when the new address is not already on the unsubscribe list. Events and purchases are not declared. |

Returns `{ message: string; request_id: string; attributes_processed?: integer }`.

### `api.campaigns.list(…)`

`GET /campaigns/list` · [docs](<https://www.braze.com/docs/api/endpoints/export/campaigns/get_campaigns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `include_archived` | query | `boolean` | no |  |
| `sort_direction` | query | `string` (`asc`, `desc`) | no | By creation time; asc by default. |

Yields `{ id: string; name?: string; is_api_campaign?: boolean; tags?: string[]; last_edited?: string }`.

Paged (`page`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/details` · [docs](<https://www.braze.com/docs/api/endpoints/export/campaigns/get_campaign_details>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `campaign_id` | query | `string` | yes |

Returns `{ name?: string; draft?: boolean; enabled?: boolean; archived?: boolean; schedule_type?: string; channels?: string[]; created_at?: string; updated_at?: string }`.
