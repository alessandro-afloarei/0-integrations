# Woodpecker

Generated from [`src/catalogue/woodpecker.ts`](../../src/catalogue/woodpecker.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.woodpecker.co/docs/getting-started/authentication>
- Id: `woodpecker`, imported from `0-integrations/catalogue/woodpecker`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.woodpecker.co/rest`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | Under Add-ons, then API \& Integrations, then API keys: Create a key. The account needs the "API keys \& integrations" add-on (trial accounts have it); an agency connects a client account with that account's own key. A key has no scopes: it can also run, pause, stop and delete campaigns, send an email and reply to prospects by email and on LinkedIn, delete prospects, connect mailboxes, spend the account's credits on enrichments, buy domains and mailboxes from its prepaid funds and, on an agency account, manage client companies, their keys and their guests. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.campaigns.list(…)`

`GET /v1/campaign_list` · [docs](<https://developers.woodpecker.co/docs/campaigns/GET-campaign-list-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | a string | no | Comma-separated statuses: RUNNING, DRAFT, EDITED, PAUSED, STOPPED, COMPLETED. |

Returns a list, each an object with `id` (an integer), `name?` (a string), `status?` (a string), `created?` (a string), `folder_id?` (an integer), or `null` when the provider answers an empty 204.

### `api.prospects.create(…)`

`POST /v1/add_prospects_list` · [docs](<https://developers.woodpecker.co/docs/prospects/POST-add-prospects-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `prospects` | body | a list, each an object with `email` (a string), `first_name?` (a string), `last_name?` (a string), `company?` (a string), `title?` (a string), `phone?` (a string), `website?` (a string), `linkedin_url?` (a string) | yes | Up to 20,000 prospects, each with its email. |
| `file_name` | body | a string | no | The import batch's name. |

Returns an object with `prospects?` (a list, each an object with `id?` (an integer), `email?` (a string), `status?` (a string), `code?` (a string)), `status?` (an object with `status?` (a string), `code?` (a string)).

### `api.prospects.update(…)`

`POST /v1/add_prospects_list` · [docs](<https://developers.woodpecker.co/docs/prospects/POST-update-prospect-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `update` | body | `true` | yes |  |
| `prospects` | body | a list, each an object with `email` (a string), `first_name?` (a string), `last_name?` (a string), `company?` (a string), `title?` (a string), `phone?` (a string), `website?` (a string), `linkedin_url?` (a string) | yes | Up to 20,000 prospects, each found by its email. |
| `file_name` | body | a string | no | The import batch's name; left out, it clears the name the prospects were imported under. |

Returns an object with `prospects?` (a list, each an object with `id?` (an integer), `email?` (a string), `status?` (a string), `code?` (a string)), `status?` (an object with `status?` (a string), `code?` (a string)).

### `api.campaignProspects.create(…)`

`POST /v1/add_prospects_campaign` · [docs](<https://developers.woodpecker.co/docs/prospects/POST-add-prospects-campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign` | body | an object with `campaign_id` (an integer), `send_after?` (a string) | yes | `send_after` is the earliest time the prospects may be contacted (ISO 8601). |
| `prospects` | body | a list, each an object with `email` (a string), `first_name?` (a string), `last_name?` (a string), `company?` (a string), `title?` (a string), `phone?` (a string), `website?` (a string), `linkedin_url?` (a string) | yes | Up to 20,000 prospects, each with its email; a prospect already in the list keeps its data. |
| `file_name` | body | a string | no | The import batch's name. |

Returns an object with `prospects?` (a list, each an object with `id?` (an integer), `email?` (a string), `status?` (a string), `code?` (a string)), `status?` (an object with `status?` (a string), `code?` (a string)).
