# Sprout Social

Generated from [`src/catalogue/sproutsocial.ts`](../../src/catalogue/sproutsocial.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://api.sproutsocial.com/docs/#accessing-the-apis>
- Id: `sproutsocial`, imported from `0-integrations/catalogue/sproutsocial`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.sproutsocial.com/v1/{customerId}`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call as a Bearer token in `authorization`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | An API token of your own Sprout account (Settings \> Global Features \> API, API Token Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page. |
| `customerId` | Customer ID | the person |  |  | Your Sprout customer ID: the customer\_id that GET https://api.sproutsocial.com/v1/metadata/client answers. |

### Token

Offered in place of the first sign-in by `signInWith(sproutsocial, 'token')` in `entries`.

What the person enters is posted to `https://identity.sproutsocial.com/oauth2/84e39c75-d770-45d9-90a9-7b79e3037d2c/v1/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | The client ID of a machine-to-machine OAuth client of your Sprout account (Settings \> Global Features \> API, OAuth Client Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page. |
| `clientSecret` | Client secret | the person, secret |  |  | The same OAuth client's secret. |
| `customerId` | Customer ID | the person |  |  | Your Sprout customer ID: the customer\_id that GET https://api.sproutsocial.com/v1/metadata/client answers. |

- Scopes asked: `organization_id`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.profiles.list(…)`

`GET /metadata/customer` · [docs](<https://api.sproutsocial.com/docs/#customer-profiles-endpoint>)

Returns an object with `data` (a list, each an object with `customer_profile_id` (an integer), `network_type?` (a string), `name?` (a string), `native_name?` (a string), `native_id?` (a string), `groups?` (a list, each an integer)).

### `api.publishingPosts.get(…)`

`GET /publishing/posts/{publishing_post_id}` · [docs](<https://api.sproutsocial.com/docs/#retrieve-publishing-post-endpoint>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `publishing_post_id` | path | an integer | yes |  |

Returns an object with `data` (a list, each an object with `post_type?` (a string), `customer_profile_id?` (a string), `internal` (an object with `publishing` (an object with `publishing_post_id` (an integer), `group_id?` (an integer), `is_draft?` (a boolean), `text?` (a string), `perma_link?` (a string), `created_time?` (a string), `updated_time?` (a string)))).

### `api.publishingPosts.create(…)`

`POST /publishing/posts` · [docs](<https://api.sproutsocial.com/docs/#create-publishing-post-endpoint>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `group_id` | body | an integer | yes | The group to create the post in. |
| `customer_profile_ids` | body | a list, each an integer | yes | The profiles the post is for, all in the same group; a profile whose network cannot take the post is dropped. |
| `is_draft` | body | `true` | yes |  |
| `text` | body | a string | no |  |
| `tag_ids` | body | a list, each an integer | no |  |

Returns an object with `data` (a list, each an object with `post_type?` (a string), `customer_profile_id?` (a string), `internal` (an object with `publishing` (an object with `publishing_post_id` (an integer), `group_id?` (an integer), `is_draft?` (a boolean), `text?` (a string), `perma_link?` (a string), `created_time?` (a string), `updated_time?` (a string)))).
