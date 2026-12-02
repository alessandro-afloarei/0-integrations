# Klaviyo

Generated from [`src/catalogue/klaviyo.ts`](../../src/catalogue/klaviyo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `klaviyo`, imported from `0-integrations/catalogue/klaviyo`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.klaviyo.com/en/docs/set_up_oauth
- Base URL: `https://a.klaviyo.com/api`

## Sign-in

### OAuth 2

The person consents at `https://www.klaviyo.com/oauth/authorize`; the code is exchanged at `https://a.klaviyo.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Private API key | the person, secret |  |  | For your own Klaviyo account (an app for other accounts connects with the OAuth 2 sign-in, which Klaviyo requires of its published partners): a private key (pk_) made under Settings, API keys, by an Owner, Admin or Manager, with read access to Accounts, Campaigns, Lists and Profiles and write access to Events, Lists, Profiles and Subscriptions. A key's scopes cannot be changed once it is made. |

- Scopes asked: `accounts:read`, `profiles:read`, `profiles:write`, `lists:read`, `lists:write`, `campaigns:read`, `subscriptions:write`, `events:write`.
- Refresh: a grant with a refresh token is refreshed at `https://a.klaviyo.com/oauth/token`.
- Revoke: RFC 7009 at `https://a.klaviyo.com/oauth/revoke`, the refresh token.

```ts
import { klaviyo } from '0-integrations/catalogue/klaviyo';

// In integrations({ ... }):
entries: [klaviyo],
oauth: { klaviyo: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/klaviyo; the person starts with a form posted to https://app.example.com/api/integrations/connect/klaviyo.
const api = await app.open(klaviyo, connectionId, owner);
const answer = await api?.profiles.list();
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | Private API key | the person, secret |  |  | For your own Klaviyo account (an app for other accounts connects with the OAuth 2 sign-in, which Klaviyo requires of its published partners): a private key (pk_) made under Settings, API keys, by an Owner, Admin or Manager, with read access to Accounts, Campaigns, Lists and Profiles and write access to Events, Lists, Profiles and Subscriptions. A key's scopes cannot be changed once it is made. |

```ts
import { klaviyo } from '0-integrations/catalogue/klaviyo';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(klaviyo, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/klaviyo.
const api = await app.open(klaviyo, connectionId, owner);
const answer = await api?.profiles.list();
```

## Operations

A key ending in `?` may be missing or null.

### `profiles.list`

`GET /profiles` · [docs](https://developers.klaviyo.com/en/reference/get_profiles)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | For example equals(email,'ada@example.com'); also on id, phone_number, external_id, created and updated. |
| `page[size]` | query | an integer | no | 20 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id?` (a string), `attributes` (an object with `email?` (a string), `phone_number?` (a string), `external_id?` (a string), `first_name?` (a string), `last_name?` (a string), `created?` (a string), `updated?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `profiles.get`

`GET /profiles/{id}` · [docs](https://developers.klaviyo.com/en/reference/get_profile)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id?` (a string), `attributes` (an object with `email?` (a string), `phone_number?` (a string), `external_id?` (a string), `first_name?` (a string), `last_name?` (a string), `created?` (a string), `updated?` (a string))), or null when it is not found.

### `profiles.create`

`POST /profiles` · [docs](https://developers.klaviyo.com/en/reference/create_profile)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (`profile`), `attributes` (an object with `email?` (a string), `phone_number?` (a string), `external_id?` (a string), `first_name?` (a string), `last_name?` (a string), `properties?` (any JSON value)) | yes |  |

Returns an object with `data` (an object with `id?` (a string), `attributes` (an object with `email?` (a string), `phone_number?` (a string), `external_id?` (a string), `first_name?` (a string), `last_name?` (a string), `created?` (a string), `updated?` (a string))).

### `profiles.update`

`PATCH /profiles/{id}` · [docs](https://developers.klaviyo.com/en/reference/update_profile)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |
| `data` | body | an object with `type` (`profile`), `id` (a string), `attributes` (an object with `email?` (a string), `phone_number?` (a string), `external_id?` (a string), `first_name?` (a string), `last_name?` (a string), `properties?` (any JSON value)) | yes | data.id is the path's id; a field left out is unchanged, one set to null is cleared. |

Returns an object with `data` (an object with `id?` (a string), `attributes` (an object with `email?` (a string), `phone_number?` (a string), `external_id?` (a string), `first_name?` (a string), `last_name?` (a string), `created?` (a string), `updated?` (a string))).

### `lists.list`

`GET /lists` · [docs](https://developers.klaviyo.com/en/reference/get_lists)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | 10 by default, at most 10. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `name?` (a string), `created?` (a string), `updated?` (a string), `opt_in_process?` (a string))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `subscriptions.create`

`POST /profile-subscription-bulk-create-jobs` · [docs](https://developers.klaviyo.com/en/reference/bulk_subscribe_profiles)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (`profile-subscription-bulk-create-job`), `attributes` (an object with `profiles` (an object with `data` (a list, each an object with `type` (`profile`), `id?` (a string), `attributes` (an object with `email?` (a string), `subscriptions` (an object with `email` (an object with `marketing` (an object with `consent` (`SUBSCRIBED`), `consented_at?` (a string))))))), `historical_import?` (a boolean)), `relationships?` (an object with `list` (an object with `data` (an object with `type` (`list`), `id` (a string)))) | yes | Email marketing for up to 1000 profiles; it removes their UNSUBSCRIBE, SPAM_REPORT and USER_SUPPRESSED suppressions, so it re-subscribes those who unsubscribed. historical_import true bypasses double opt-in emails and "Added to list" flows; each profile then needs a past consented_at. Without a list the account's default opt-in setting applies. |

Returns the answer as the provider sends it: the entry declares no shape.

### `campaigns.list`

`GET /campaigns` · [docs](https://developers.klaviyo.com/en/reference/get_campaigns)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | a string | no | For example contains(name,'Spring'), or any(id,[…]). |
| `page[size]` | query | an integer | no | 100 by default, at most 100. |

Returns an object with `data` (a list, each an object with `id` (a string), `attributes` (an object with `created_at?` (a string), `updated_at?` (a string), `definition` (an object with `name?` (a string), `archived?` (a boolean)))).

Paged (`nextUrl`): a walk reads the records at `data`.

### `campaigns.get`

`GET /campaigns/{id}` · [docs](https://developers.klaviyo.com/en/reference/get_campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | a string | yes |  |

Returns an object with `data` (an object with `id` (a string), `attributes` (an object with `created_at?` (a string), `updated_at?` (a string), `definition` (an object with `name?` (a string), `archived?` (a boolean)))), or null when it is not found.

### `events.create`

`POST /events` · [docs](https://developers.klaviyo.com/en/reference/create_event)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (`event`), `attributes` (an object with `properties` (any JSON value), `time?` (a string), `value?` (a number), `unique_id?` (a string), `backfill?` (a boolean), `metric` (an object with `data` (an object with `type` (`metric`), `attributes` (an object with `name` (a string)))), `profile` (an object with `data` (an object with `type` (`profile`), `id?` (a string), `attributes` (an object with `email?` (a string), `phone_number?` (a string), `external_id?` (a string))))) | yes | The profile is created, or its properties updated. backfill true records the event without triggering flows. |

Give every argument of at least one set: `data.attributes.profile.data.id`; or `data.attributes.profile.data.attributes.email`; or `data.attributes.profile.data.attributes.phone_number`; or `data.attributes.profile.data.attributes.external_id`.

Returns the answer as the provider sends it: the entry declares no shape.

## Webhook

HMAC-SHA256 of `{body}{timestamp}`, hex, in the `klaviyo-signature` header.
The timestamp, in the `klaviyo-timestamp` header, is checked for age.
Each delivery is deduped on `external_id`, each event of `data` on its own.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/klaviyo` once `webhooks: { secrets: { klaviyo: secret } }` holds the secret.
