# Donorbox

Generated from [`src/catalogue/donorbox.ts`](../../src/catalogue/donorbox.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://github.com/donorbox/donorbox-api#make-api-calls-to-donorbox>
- Id: `donorbox`, imported from `0-integrations/catalogue/donorbox`
- Categories: finance
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://donorbox.org/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiKey}`: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `email` | Login email | the person |  |  | The email your organization signs in to Donorbox with. |
| `apiKey` | API key | the person, secret |  |  | Under Account, then API \& Zapier Integration: Enable API \& Zapier Integration, then Set new API Key (API access costs $17 a month); the key is shown once. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.donors.list(…)`

`GET /donors` · [docs](<https://github.com/donorbox/donorbox-api#donors>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | query | an integer | no |  |
| `email` | query | a string | no |  |
| `first_name` | query | a string | no |  |
| `last_name` | query | a string | no |  |
| `page` | query | an integer | no |  |
| `per_page` | query | an integer | no | 50 by default, at most 100. |
| `order` | query | a string, one of `asc`, `desc` | no | desc by default. |

Returns a list, each an object with `id` (an integer), `first_name?` (a string), `last_name?` (a string), `email?` (a string), `phone?` (a string), `donations_count?` (an integer), `created_at?` (a string), `updated_at?` (a string).

### `api.donations.list(…)`

`GET /donations` · [docs](<https://github.com/donorbox/donorbox-api#donations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | query | an integer | no |  |
| `email` | query | a string | no |  |
| `donor_id` | query | an integer | no |  |
| `campaign_id` | query | an integer | no |  |
| `date_from` | query | a string | no | YYYY-mm-dd, YYYY/mm/dd, YYYYmmdd or dd-mm-YYYY. |
| `date_to` | query | a string | no | YYYY-mm-dd, YYYY/mm/dd, YYYYmmdd or dd-mm-YYYY. |
| `page` | query | an integer | no |  |
| `per_page` | query | an integer | no | 50 by default, at most 100. |
| `order` | query | a string, one of `asc`, `desc` | no | desc by default. |

Returns a list, each an object with `id` (an integer), `campaign?` (an object with `id?` (an integer), `name?` (a string)), `donor?` (an object with `id?` (an integer), `name?` (a string), `email?` (a string)), `amount?` (a string), `currency?` (a string), `status?` (a string), `recurring?` (a boolean), `donation_date?` (a string).

### `api.plans.list(…)`

`GET /plans` · [docs](<https://github.com/donorbox/donorbox-api#plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | a string | no |  |
| `donor_id` | query | an integer | no |  |
| `campaign_id` | query | an integer | no |  |
| `page` | query | an integer | no |  |
| `per_page` | query | an integer | no | 50 by default, at most 100. |
| `order` | query | a string, one of `asc`, `desc` | no | desc by default. |

Returns a list, each an object with `id` (an integer), `campaign?` (an object with `id?` (an integer), `name?` (a string)), `donor?` (an object with `id?` (an integer), `name?` (a string), `email?` (a string)), `type?` (a string), `amount?` (a string), `status?` (a string), `started_at?` (a string), `next_donation_date?` (a string).
