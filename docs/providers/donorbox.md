# Donorbox

Generated from [`src/catalogue/donorbox.ts`](../../src/catalogue/donorbox.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://github.com/donorbox/donorbox-api#make-api-calls-to-donorbox>
- Import: `import { donorbox } from '0-integrations/catalogue/donorbox'`
- Categories: finance
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://donorbox.org/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call by HTTP Basic, user `{email}` and password `{apiKey}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `email` | Login email | the user | The email your organization signs in to Donorbox with. |
| `apiKey` | API key | the user, secret | Under Account, then API \& Zapier Integration: Enable API \& Zapier Integration, then Set new API Key (API access costs $17 a month); the key is shown once. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.donors.list(…)`

`GET /donors` · [docs](<https://github.com/donorbox/donorbox-api#donors>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | query | `integer` | no |  |
| `email` | query | `string` | no |  |
| `first_name` | query | `string` | no |  |
| `last_name` | query | `string` | no |  |
| `page` | query | `integer` | no |  |
| `per_page` | query | `integer` | no | 50 by default, at most 100. |
| `order` | query | `string` (`asc`, `desc`) | no | desc by default. |

Returns `{ id: integer; first_name?: string; last_name?: string; email?: string; phone?: string; donations_count?: integer; created_at?: string; updated_at?: string }[]`.

### `api.donations.list(…)`

`GET /donations` · [docs](<https://github.com/donorbox/donorbox-api#donations>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | query | `integer` | no |  |
| `email` | query | `string` | no |  |
| `donor_id` | query | `integer` | no |  |
| `campaign_id` | query | `integer` | no |  |
| `date_from` | query | `string` | no | YYYY-mm-dd, YYYY/mm/dd, YYYYmmdd or dd-mm-YYYY. |
| `date_to` | query | `string` | no | YYYY-mm-dd, YYYY/mm/dd, YYYYmmdd or dd-mm-YYYY. |
| `page` | query | `integer` | no |  |
| `per_page` | query | `integer` | no | 50 by default, at most 100. |
| `order` | query | `string` (`asc`, `desc`) | no | desc by default. |

Returns `{ id: integer; campaign?: { id?: integer; name?: string }; donor?: { id?: integer; name?: string; email?: string }; amount?: string; currency?: string; status?: string; recurring?: boolean; donation_date?: string }[]`.

### `api.plans.list(…)`

`GET /plans` · [docs](<https://github.com/donorbox/donorbox-api#plans>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `email` | query | `string` | no |  |
| `donor_id` | query | `integer` | no |  |
| `campaign_id` | query | `integer` | no |  |
| `page` | query | `integer` | no |  |
| `per_page` | query | `integer` | no | 50 by default, at most 100. |
| `order` | query | `string` (`asc`, `desc`) | no | desc by default. |

Returns `{ id: integer; campaign?: { id?: integer; name?: string }; donor?: { id?: integer; name?: string; email?: string }; type?: string; amount?: string; status?: string; started_at?: string; next_donation_date?: string }[]`.
