# Woodpecker

Generated from [`src/catalogue/woodpecker.ts`](../../src/catalogue/woodpecker.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://developers.woodpecker.co/docs/getting-started/authentication>
- Import: `import { woodpecker } from '0-integrations/catalogue/woodpecker'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.woodpecker.co/rest`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | Under Add-ons, then API \& Integrations, then API keys: Create a key. The account needs the "API keys \& integrations" add-on (trial accounts have it); an agency connects a client account with that account's own key. A key has no scopes: it can also run, pause, stop and delete campaigns, send an email and reply to prospects by email and on LinkedIn, delete prospects, connect mailboxes, spend the account's credits on enrichments, buy domains and mailboxes from its prepaid funds and, on an agency account, manage client companies, their keys and their guests. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.campaigns.list(…)`

`GET /v1/campaign_list` · [docs](<https://developers.woodpecker.co/docs/campaigns/GET-campaign-list-v1>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `status` | query | `string` | no | Comma-separated statuses: RUNNING, DRAFT, EDITED, PAUSED, STOPPED, COMPLETED. |

Returns `{ id: integer; name?: string; status?: string; created?: string; folder_id?: integer }[]` (or `null` on empty 204).

### `api.prospects.create(…)`

`POST /v1/add_prospects_list` · [docs](<https://developers.woodpecker.co/docs/prospects/POST-add-prospects-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `prospects` | body | `{ email: string; first_name?: string; last_name?: string; company?: string; title?: string; phone?: string; website?: string; linkedin_url?: string }[]` | yes | Up to 20,000 prospects, each with its email. |
| `file_name` | body | `string` | no | The import batch's name. |

Returns `{ prospects?: { id?: integer; email?: string; status?: string; code?: string }[]; status?: { status?: string; code?: string } }`.

### `api.prospects.update(…)`

`POST /v1/add_prospects_list` · [docs](<https://developers.woodpecker.co/docs/prospects/POST-update-prospect-list>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `update` | body | `true` | yes |  |
| `prospects` | body | `{ email: string; first_name?: string; last_name?: string; company?: string; title?: string; phone?: string; website?: string; linkedin_url?: string }[]` | yes | Up to 20,000 prospects, each found by its email. |
| `file_name` | body | `string` | no | The import batch's name; left out, it clears the name the prospects were imported under. |

Returns `{ prospects?: { id?: integer; email?: string; status?: string; code?: string }[]; status?: { status?: string; code?: string } }`.

### `api.campaignProspects.create(…)`

`POST /v1/add_prospects_campaign` · [docs](<https://developers.woodpecker.co/docs/prospects/POST-add-prospects-campaign>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `campaign` | body | `{ campaign_id: integer; send_after?: string }` | yes | `send_after` is the earliest time the prospects may be contacted (ISO 8601). |
| `prospects` | body | `{ email: string; first_name?: string; last_name?: string; company?: string; title?: string; phone?: string; website?: string; linkedin_url?: string }[]` | yes | Up to 20,000 prospects, each with its email; a prospect already in the list keeps its data. |
| `file_name` | body | `string` | no | The import batch's name. |

Returns `{ prospects?: { id?: integer; email?: string; status?: string; code?: string }[]; status?: { status?: string; code?: string } }`.
