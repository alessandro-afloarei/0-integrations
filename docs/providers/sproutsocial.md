# Sprout Social

Generated from [`src/catalogue/sproutsocial.ts`](../../src/catalogue/sproutsocial.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `sproutsocial`, imported from `0-integrations/catalogue/sproutsocial`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://api.sproutsocial.com/docs/#accessing-the-apis
- Base URL: `https://api.sproutsocial.com/v1/{customerId}`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiToken` | API token | the person, secret |  |  | An API token of your own Sprout account (Settings > Global Features > API, API Token Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page. |
| `customerId` | Customer ID | the person |  |  | Your Sprout customer ID: the customer_id that GET https://api.sproutsocial.com/v1/metadata/client answers. |

```ts
import { sproutsocial } from '0-integrations/catalogue/sproutsocial';

// In integrations({ ... }):
entries: [sproutsocial],

// The person's form posts { secret: { apiToken }, values: { customerId } } to https://app.example.com/api/integrations/connect/sproutsocial.
const api = await app.open(sproutsocial, connectionId, owner);
const answer = await api?.profiles.list();
```

### Token

What the person enters is posted to `https://identity.sproutsocial.com/oauth2/84e39c75-d770-45d9-90a9-7b79e3037d2c/v1/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  | The client ID of a machine-to-machine OAuth client of your Sprout account (Settings > Global Features > API, OAuth Client Management). Your plan must include API access, you need the API Permissions permission, and the Analytics API Terms of Service must be accepted on that page. |
| `clientSecret` | Client secret | the person, secret |  |  | The same OAuth client's secret. |
| `customerId` | Customer ID | the person |  |  | Your Sprout customer ID: the customer_id that GET https://api.sproutsocial.com/v1/metadata/client answers. |

```ts
import { sproutsocial } from '0-integrations/catalogue/sproutsocial';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(sproutsocial, 'token')],

// The person's form posts { secret: { clientSecret }, values: { clientId, customerId } } to https://app.example.com/api/integrations/connect/sproutsocial.
const api = await app.open(sproutsocial, connectionId, owner);
const answer = await api?.profiles.list();
```

## Operations

A key ending in `?` may be missing or null.

### `profiles.list`

`GET /metadata/customer` · [docs](https://api.sproutsocial.com/docs/#customer-profiles-endpoint)

Returns an object with `data` (a list, each an object with `customer_profile_id` (an integer), `network_type?` (a string), `name?` (a string), `native_name?` (a string), `native_id?` (a string), `groups?` (a list, each an integer)).

### `publishingPosts.get`

`GET /publishing/posts/{publishing_post_id}` · [docs](https://api.sproutsocial.com/docs/#retrieve-publishing-post-endpoint)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `publishing_post_id` | path | an integer | yes |  |

Returns an object with `data` (a list, each an object with `post_type?` (a string), `customer_profile_id?` (a string), `internal` (an object with `publishing` (an object with `publishing_post_id` (an integer), `group_id?` (an integer), `is_draft?` (a boolean), `text?` (a string), `perma_link?` (a string), `created_time?` (a string), `updated_time?` (a string)))).

### `publishingPosts.create`

`POST /publishing/posts` · [docs](https://api.sproutsocial.com/docs/#create-publishing-post-endpoint)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `group_id` | body | an integer | yes | The group to create the post in. |
| `customer_profile_ids` | body | a list, each an integer | yes | The profiles the post is for, all in the same group; a profile whose network cannot take the post is dropped. |
| `is_draft` | body | `true` | yes |  |
| `text` | body | a string | no |  |
| `tag_ids` | body | a list, each an integer | no |  |

Returns an object with `data` (a list, each an object with `post_type?` (a string), `customer_profile_id?` (a string), `internal` (an object with `publishing` (an object with `publishing_post_id` (an integer), `group_id?` (an integer), `is_draft?` (a boolean), `text?` (a string), `perma_link?` (a string), `created_time?` (a string), `updated_time?` (a string)))).
