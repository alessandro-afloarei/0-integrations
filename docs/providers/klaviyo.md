# Klaviyo

Generated from [`src/catalogue/klaviyo.ts`](../../src/catalogue/klaviyo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.klaviyo.com/en/docs/set_up_oauth>
- Import: `import { klaviyo } from '0-integrations/catalogue/klaviyo'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://a.klaviyo.com/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.klaviyo` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://www.klaviyo.com/oauth/authorize`; the code is exchanged at `https://a.klaviyo.com/oauth/token`; the access token is sent as a Bearer token in `authorization`.

- Redirect URI: `<baseUrl>/callback/klaviyo`.
- Scopes: `accounts:read`, `profiles:read`, `profiles:write`, `lists:read`, `lists:write`, `campaigns:read`, `subscriptions:write`, `events:write`.
- Refresh: `https://a.klaviyo.com/oauth/token`.
- Revoke: RFC 7009 at `https://a.klaviyo.com/oauth/revoke`, sending refresh token.

### Key

Use `signInWith(klaviyo, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `authorization` header as `Klaviyo-API-Key {apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | Private API key | the user, secret | For your own Klaviyo account (an app for other accounts connects with the OAuth 2 sign-in, which Klaviyo requires of its published partners): a private key (pk\_) made under Settings, API keys, by an Owner, Admin or Manager, with read access to Accounts, Campaigns, Lists and Profiles and write access to Events, Lists, Profiles and Subscriptions. A key's scopes cannot be changed once it is made. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.profiles.list(…)`

`GET /profiles` · [docs](<https://developers.klaviyo.com/en/reference/get_profiles>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | For example equals(email,'ada@example.com'); also on id, phone\_number, external\_id, created and updated. |
| `page[size]` | query | `integer` | no | 20 by default, at most 100. |

Yields `{ id?: string; attributes: { email?: string; phone_number?: string; external_id?: string; first_name?: string; last_name?: string; created?: string; updated?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.profiles.get(…)`

`GET /profiles/{id}` · [docs](<https://developers.klaviyo.com/en/reference/get_profile>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id?: string; attributes: { email?: string; phone_number?: string; external_id?: string; first_name?: string; last_name?: string; created?: string; updated?: string } } }` (or `null` on 404).

### `api.profiles.create(…)`

`POST /profiles` · [docs](<https://developers.klaviyo.com/en/reference/create_profile>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `data` | body | `{ type: "profile"; attributes: { email?: string; phone_number?: string; external_id?: string; first_name?: string; last_name?: string; properties?: unknown } }` | yes |

Returns `{ data: { id?: string; attributes: { email?: string; phone_number?: string; external_id?: string; first_name?: string; last_name?: string; created?: string; updated?: string } } }`.

### `api.profiles.update(…)`

`PATCH /profiles/{id}` · [docs](<https://developers.klaviyo.com/en/reference/update_profile>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `data` | body | `{ type: "profile"; id: string; attributes: { email?: string; phone_number?: string; external_id?: string; first_name?: string; last_name?: string; properties?: unknown } }` | yes | data.id is the path's id; a field left out is unchanged, one set to null is cleared. |

Returns `{ data: { id?: string; attributes: { email?: string; phone_number?: string; external_id?: string; first_name?: string; last_name?: string; created?: string; updated?: string } } }`.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://developers.klaviyo.com/en/reference/get_lists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | no | 10 by default, at most 10. |

Yields `{ id: string; attributes: { name?: string; created?: string; updated?: string; opt_in_process?: string } }`.

Paged (`nextUrl`), read with `for await`.

### `api.subscriptions.create(…)`

`POST /profile-subscription-bulk-create-jobs` · [docs](<https://developers.klaviyo.com/en/reference/bulk_subscribe_profiles>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ type: "profile-subscription-bulk-create-job"; attributes: { profiles: { data: { type: "profile"; id?: string; attributes: { email?: string; subscriptions: { email: { marketing: { consent: "SUBSCRIBED"; consented_at?: string } } } } }[] }; historical_import?: boolean }; relationships?: { list: { data: { type: "list"; id: string } } } }` | yes | Email marketing for up to 1000 profiles; it removes their UNSUBSCRIBE, SPAM\_REPORT and USER\_SUPPRESSED suppressions, so it re-subscribes those who unsubscribed. historical\_import true bypasses double opt-in emails and "Added to list" flows; each profile then needs a past consented\_at. Without a list the account's default opt-in setting applies. |

Returns provider response as-is (or `null` when empty).

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://developers.klaviyo.com/en/reference/get_campaigns>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `filter` | query | `string` | no | For example contains(name,'Spring'), or any(id,\[…\]). |
| `page[size]` | query | `integer` | no | 100 by default, at most 100. |

Yields `{ id: string; attributes: { created_at?: string; updated_at?: string; definition: { name?: string; archived?: boolean } } }`.

Paged (`nextUrl`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{id}` · [docs](<https://developers.klaviyo.com/en/reference/get_campaign>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |

Returns `{ data: { id: string; attributes: { created_at?: string; updated_at?: string; definition: { name?: string; archived?: boolean } } } }` (or `null` on 404).

### `api.events.create(…)`

`POST /events` · [docs](<https://developers.klaviyo.com/en/reference/create_event>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ type: "event"; attributes: { properties: unknown; time?: string; value?: number; unique_id?: string; backfill?: boolean; metric: { data: { type: "metric"; attributes: { name: string } } }; profile: { data: { type: "profile"; id?: string; attributes: { email?: string; phone_number?: string; external_id?: string } } } } }` | yes | The profile is created, or its properties updated. backfill true records the event without triggering flows. |

Require at least one set: `data.attributes.profile.data.id`; or `data.attributes.profile.data.attributes.email`; or `data.attributes.profile.data.attributes.phone_number`; or `data.attributes.profile.data.attributes.external_id`.

Returns provider response as-is (or `null` when empty).

## Webhook

HMAC-SHA256 of `{body}{timestamp}` (hex) in `klaviyo-signature`.
Timestamp in `klaviyo-timestamp` (checked for age).
Deduped on body `external_id` (per item in `data`); events without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/klaviyo`.
