# ActiveCampaign

Generated from [`src/catalogue/activecampaign.ts`](../../src/catalogue/activecampaign.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.activecampaign.com/reference/authentication>
- Import: `import { activecampaign } from '0-integrations/catalogue/activecampaign'`
- Categories: marketing
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/3`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Key

The user enters a key, sent on every call in the `api-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | API URL host | the user | The host of the API URL in Settings, Developer tab, such as yourname.api-us1.com (no https:// and no /api/3). ActiveCampaign does not guarantee api-us1.com for every account, and the Developer tab is the source of truth: an API URL on another domain cannot connect here. |
| `apiKey` | API key | the user, secret | Your API key from Settings, Developer tab. Each user has their own key, and calls run with that user's permissions (adding and editing contacts included). |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://developers.activecampaign.com/reference/retrieve-all-lists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default, at most 100. |
| `filters[name]` | query | `string` | no |  |
| `filters[channel]` | query | `string` (`email`, `sms`, `all`) | no | email by default. |

Yields `{ id: string; name?: string; stringid?: string; cdate?: string; udate?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.activecampaign.com/reference/list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | `integer` | no | 20 by default, at most 100. |
| `email` | query | `string` | no |  |
| `listid` | query | `string` | no |  |
| `search` | query | `string` | no | A full email address matches exactly; any other value matches email, names, phone and account name. |

Yields `{ id: string; email?: string; firstName?: string; lastName?: string; phone?: string; cdate?: string; udate?: string }`.

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{id}` · [docs](<https://developers.activecampaign.com/reference/get-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ contact: { id: string; email?: string; firstName?: string; lastName?: string; phone?: string; cdate?: string; udate?: string } }` (or `null` on 404).

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developers.activecampaign.com/reference/create-a-new-contact>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `contact` | body | `{ email: string; firstName?: string; lastName?: string; phone?: string }` | yes |

Returns `{ contact: { id: string; email?: string; firstName?: string; lastName?: string; phone?: string; cdate?: string; udate?: string } }`.

### `api.contacts.update(…)`

`PUT /contacts/{id}` · [docs](<https://developers.activecampaign.com/reference/update-a-contact-new>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `integer` | yes |  |
| `contact` | body | `{ email?: string; firstName?: string; lastName?: string; phone?: string }` | yes | Fields left out keep their current values. |

Returns `{ contact: { id: string; email?: string; firstName?: string; lastName?: string; phone?: string; cdate?: string; udate?: string } }`.

### `api.subscriptions.create(…)`

`POST /contactLists` · [docs](<https://developers.activecampaign.com/reference/update-list-status-for-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactList` | body | `{ list: string; contact: string; status: "1"; suppressInstantAutoresponder?: boolean; responder?: integer }` | yes | list and contact are the ids the lists and contacts reads give. suppressInstantAutoresponder true does not send the list's subscribe autoresponders; responder 0 stops its later, scheduled ones. From unsubscribed (2) to active (1) it re-subscribes a contact to a list they had manually unsubscribed from, and needs the resubscribe permission. |

Returns `{ contactList: { id?: string; list?: string; contact?: string; sdate?: string } }`.

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://developers.activecampaign.com/reference/list-all-campaigns>)

Yields `{ id: string; name?: string; type?: string; status?: string; cdate?: string; sdate?: string; mdate?: string }`.

Paged (`offset`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{id}` · [docs](<https://developers.activecampaign.com/reference/retrieve-a-campaign>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `integer` | yes |

Returns `{ campaign: { id: string; name?: string; type?: string; status?: string; cdate?: string; sdate?: string; mdate?: string } }` (or `null` on 404).
