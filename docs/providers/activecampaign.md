# ActiveCampaign

Generated from [`src/catalogue/activecampaign.ts`](../../src/catalogue/activecampaign.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `activecampaign`, imported from `0-integrations/catalogue/activecampaign`
- Categories: marketing
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.activecampaign.com/reference/authentication
- Base URL: `https://{host}/api/3`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | API URL host | the person |  |  | The host of the API URL in Settings, Developer tab, such as yourname.api-us1.com (no https:// and no /api/3). ActiveCampaign does not guarantee api-us1.com for every account, and the Developer tab is the source of truth: an API URL on another domain cannot connect here. |
| `apiKey` | API key | the person, secret |  |  | Your API key from Settings, Developer tab. Each user has their own key, and calls run with that user's permissions (adding and editing contacts included). |

```ts
import { activecampaign } from '0-integrations/catalogue/activecampaign';

// In integrations({ ... }):
entries: [activecampaign],

// The person's form posts { secret: { apiKey }, values: { host } } to https://app.example.com/api/integrations/connect/activecampaign.
const api = await app.open(activecampaign, connectionId, owner);
const answer = await api?.lists.list();
```

## Operations

A key ending in `?` may be missing or null.

### `lists.list`

`GET /lists` · [docs](https://developers.activecampaign.com/reference/retrieve-all-lists)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |
| `filters[name]` | query | a string | no |  |
| `filters[channel]` | query | a string, one of `email`, `sms`, `all` | no | email by default. |

Returns an object with `lists` (a list, each an object with `id` (a string), `name?` (a string), `stringid?` (a string), `cdate?` (a string), `udate?` (a string)).

Paged (`offset`): a walk reads the records at `lists`.

### `contacts.list`

`GET /contacts` · [docs](https://developers.activecampaign.com/reference/list-all-contacts)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `limit` | query | an integer | no | 20 by default, at most 100. |
| `email` | query | a string | no |  |
| `listid` | query | a string | no |  |
| `search` | query | a string | no | A full email address matches exactly; any other value matches email, names, phone and account name. |

Returns an object with `contacts` (a list, each an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string)).

Paged (`offset`): a walk reads the records at `contacts`.

### `contacts.get`

`GET /contacts/{id}` · [docs](https://developers.activecampaign.com/reference/get-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `contact` (an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string)), or null when it is not found.

### `contacts.create`

`POST /contacts` · [docs](https://developers.activecampaign.com/reference/create-a-new-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contact` | body | an object with `email` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string) | yes |  |

Returns an object with `contact` (an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string)).

### `contacts.update`

`PUT /contacts/{id}` · [docs](https://developers.activecampaign.com/reference/update-a-contact-new)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |
| `contact` | body | an object with `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string) | yes | Fields left out keep their current values. |

Returns an object with `contact` (an object with `id` (a string), `email?` (a string), `firstName?` (a string), `lastName?` (a string), `phone?` (a string), `cdate?` (a string), `udate?` (a string)).

### `subscriptions.create`

`POST /contactLists` · [docs](https://developers.activecampaign.com/reference/update-list-status-for-contact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `contactList` | body | an object with `list` (a string), `contact` (a string), `status` (`1`), `suppressInstantAutoresponder?` (a boolean), `responder?` (an integer) | yes | list and contact are the ids the lists and contacts reads give. suppressInstantAutoresponder true does not send the list's subscribe autoresponders; responder 0 stops its later, scheduled ones. From unsubscribed (2) to active (1) it re-subscribes a contact to a list they had manually unsubscribed from, and needs the resubscribe permission. |

Returns an object with `contactList` (an object with `id?` (a string), `list?` (a string), `contact?` (a string), `sdate?` (a string)).

### `campaigns.list`

`GET /campaigns` · [docs](https://developers.activecampaign.com/reference/list-all-campaigns)

Returns an object with `campaigns` (a list, each an object with `id` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `cdate?` (a string), `sdate?` (a string), `mdate?` (a string)).

Paged (`offset`): a walk reads the records at `campaigns`.

### `campaigns.get`

`GET /campaigns/{id}` · [docs](https://developers.activecampaign.com/reference/retrieve-a-campaign)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | an integer | yes |  |

Returns an object with `campaign` (an object with `id` (a string), `name?` (a string), `type?` (a string), `status?` (a string), `cdate?` (a string), `sdate?` (a string), `mdate?` (a string)), or null when it is not found.
