# Sprout Social

Generated from [`src/catalogue/sproutsocial.ts`](../../src/catalogue/sproutsocial.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://api.sproutsocial.com/docs/#accessing-the-apis>
- Import: `import { sproutsocial } from '0-integrations/catalogue/sproutsocial'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.sproutsocial.com/v1/{customerId}`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call as a Bearer token in `authorization`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiToken` | API token | the user, secret | An API token of your own Sprout account (Settings \> Global Features \> API, API Token Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page. |
| `customerId` | Customer ID | the user | Your Sprout customer ID: the customer\_id that GET https://api.sproutsocial.com/v1/metadata/client answers. |

### Token

Use `signInWith(sproutsocial, 'token')` in `entries` to select this sign-in.

Credentials are posted to `https://identity.sproutsocial.com/oauth2/84e39c75-d770-45d9-90a9-7b79e3037d2c/v1/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user | The client ID of a machine-to-machine OAuth client of your Sprout account (Settings \> Global Features \> API, OAuth Client Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page. |
| `clientSecret` | Client secret | the user, secret | The same OAuth client's secret. |
| `customerId` | Customer ID | the user | Your Sprout customer ID: the customer\_id that GET https://api.sproutsocial.com/v1/metadata/client answers. |

- Scopes: `organization_id`.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.profiles.list(…)`

`GET /metadata/customer` · [docs](<https://api.sproutsocial.com/docs/#customer-profiles-endpoint>)

Returns `{ data: { customer_profile_id: integer; network_type?: string; name?: string; native_name?: string; native_id?: string; groups?: integer[] }[] }`.

### `api.publishingPosts.get(…)`

`GET /publishing/posts/{publishing_post_id}` · [docs](<https://api.sproutsocial.com/docs/#retrieve-publishing-post-endpoint>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `publishing_post_id` | path | `integer` | yes |

Returns `{ data: { post_type?: string; customer_profile_id?: string; internal: { publishing: { publishing_post_id: integer; group_id?: integer; is_draft?: boolean; text?: string; perma_link?: string; created_time?: string; updated_time?: string } } }[] }`.

### `api.publishingPosts.create(…)`

`POST /publishing/posts` · [docs](<https://api.sproutsocial.com/docs/#create-publishing-post-endpoint>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `group_id` | body | `integer` | yes | The group to create the post in. |
| `customer_profile_ids` | body | `integer[]` | yes | The profiles the post is for, all in the same group; a profile whose network cannot take the post is dropped. |
| `is_draft` | body | `true` | yes |  |
| `text` | body | `string` | no |  |
| `tag_ids` | body | `integer[]` | no |  |

Returns `{ data: { post_type?: string; customer_profile_id?: string; internal: { publishing: { publishing_post_id: integer; group_id?: integer; is_draft?: boolean; text?: string; perma_link?: string; created_time?: string; updated_time?: string } } }[] }`.
