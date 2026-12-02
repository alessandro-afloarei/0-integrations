# ActiveCampaign

Generated from [`src/catalogue/activecampaign.ts`](../../src/catalogue/activecampaign.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.activecampaign.com/reference/authentication>
- Id: `activecampaign`, imported from `0-integrations/catalogue/activecampaign`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/3`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Key

The person enters a key, sent on every call in the `api-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | API URL host | the person |  |  | The host of the API URL in Settings, Developer tab, such as yourname.api-us1.com (no https:// and no /api/3). ActiveCampaign does not guarantee api-us1.com for every account, and the Developer tab is the source of truth: an API URL on another domain cannot connect here. |
| `apiKey` | API key | the person, secret |  |  | Your API key from Settings, Developer tab. Each user has their own key, and calls run with that user's permissions (adding and editing contacts included). |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.lists.list(…)`

`GET /lists` · [docs](<https://developers.activecampaign.com/reference/retrieve-all-lists>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |
| `filters[name]` | query | a string | no |  |
| `filters[channel]` | query | a string, one of `email`, `sms`, `all` | no | email by default. |

Yields each record: an object with `id` (a string), `name?` (a string), `stringid?` (a string), `cdate?` (a string), `udate?` (a string).

Paged (`offset`), read with `for await`.

### `api.contacts.list(…)`

`GET /contacts` · [docs](<https://developers.activecampaign.com/reference/list-all-contacts>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |
| `email` | query | a string | no |  |
| `listid` | query | a string | no |  |
| `search` | query | a string | no | A full email address matches exactly; any other value matches email, names, phone and account name. |

Yields each record: an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string).

Paged (`offset`), read with `for await`.

### `api.contacts.get(…)`

`GET /contacts/{id}` · [docs](<https://developers.activecampaign.com/reference/get-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `contact` (an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string)), or `null` when it is not found.

### `api.contacts.create(…)`

`POST /contacts` · [docs](<https://developers.activecampaign.com/reference/create-a-new-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `email` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string) | yes |  |

Returns an object with `contact` (an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string)).

### `api.contacts.update(…)`

`PUT /contacts/{id}` · [docs](<https://developers.activecampaign.com/reference/update-a-contact-new>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `contact` | body | an object with `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string) | yes | Fields left out keep their current values. |

Returns an object with `contact` (an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string)).

### `api.subscriptions.create(…)`

`POST /contactLists` · [docs](<https://developers.activecampaign.com/reference/update-list-status-for-contact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactList` | body | an object with `list` (a string), `contact` (a string), `status` (`1`), `suppressInstantAutoresponder?` (a boolean), `responder?` (an integer) | yes | list and contact are the ids the lists and contacts reads give. suppressInstantAutoresponder true does not send the list's subscribe autoresponders; responder 0 stops its later, scheduled ones. From unsubscribed (2) to active (1) it re-subscribes a contact to a list they had manually unsubscribed from, and needs the resubscribe permission. |

Returns an object with `contactList` (an object with `id?` (a string), `list?` (a string), `contact?` (a string), `sdate?` (a string)).

### `api.campaigns.list(…)`

`GET /campaigns` · [docs](<https://developers.activecampaign.com/reference/list-all-campaigns>)

Yields each record: an object with `id` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `cdate?` (a string), `sdate?` (a string), `mdate?` (a string).

Paged (`offset`), read with `for await`.

### `api.campaigns.get(…)`

`GET /campaigns/{id}` · [docs](<https://developers.activecampaign.com/reference/retrieve-a-campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `campaign` (an object with `id` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `cdate?` (a string), `sdate?` (a string), `mdate?` (a string)), or `null` when it is not found.
