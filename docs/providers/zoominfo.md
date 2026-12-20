# ZoomInfo

Generated from [`src/catalogue/zoominfo.ts`](../../src/catalogue/zoominfo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.gtm.ai/docs/client-credentials-flow>
- Import: `import { zoominfo } from '0-integrations/catalogue/zoominfo'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.zoominfo.com/gtm`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### Token

Credentials are posted to `https://api.zoominfo.com/gtm/oauth/v1/token` for a short-lived token, sent as a Bearer token in `authorization` and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `clientId` | Client ID | the user |  |
| `clientSecret` | Client secret | the user, secret | From a Client Credentials app you create in the ZoomInfo Developer Portal (or GTM.ai), with the api:data:contact and api:data:company scopes; its integration user needs API access. Enrichments spend the account's credits. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.contacts.search(…)`

`POST /data/v1/contacts/search` · [docs](<https://docs.gtm.ai/reference/searchinterface_searchcontact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | no | Records per page, 1 to 100 (25 by default). |
| `data` | body | `{ type: string; attributes: unknown }` | yes | { "type": "ContactSearch", "attributes": { … } } with at least one search field. |

Yields `{ id: string; type: string; attributes?: { firstName?: string; lastName?: string; jobTitle?: string; email?: string; lastUpdatedDate?: string; company?: { id?: integer; name?: string } }; meta?: { matchStatus?: string } }`.

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`POST /data/v1/contacts/enrich` · [docs](<https://docs.gtm.ai/reference/enrichinterface_enrichcontact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ type: string; attributes: { outputFields: string[]; matchPersonInput: unknown[]; requiredFields?: string[] } }` | yes | { "type": "ContactEnrich", "attributes": { "outputFields": \[...\], "matchPersonInput": \[{ "emailAddress": … }\] } }; up to 25 people, one credit for each new record found. |

Returns `{ data: { id: string; type: string; attributes?: { firstName?: string; lastName?: string; jobTitle?: string; email?: string; lastUpdatedDate?: string; company?: { id?: integer; name?: string } }; meta?: { matchStatus?: string } }[] }`.

### `api.companies.search(…)`

`POST /data/v1/companies/search` · [docs](<https://docs.gtm.ai/reference/searchinterface_searchcompany>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | `integer` | no | Records per page, 1 to 100 (25 by default). |
| `data` | body | `{ type: string; attributes: unknown }` | yes | { "type": "CompanySearch", "attributes": { … } } with at least one search field. |

Yields `{ id: string; type: string; attributes?: { name?: string; website?: string; city?: string; country?: string; employeeCount?: unknown; lastUpdatedDate?: string }; meta?: { matchStatus?: string } }`.

Paged (`page`), read with `for await`.

### `api.companies.get(…)`

`POST /data/v1/companies/enrich` · [docs](<https://docs.gtm.ai/reference/enrichinterface_enrichcompany>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | `{ type: string; attributes: { outputFields: string[]; matchCompanyInput: unknown[] } }` | yes | { "type": "CompanyEnrich", "attributes": { "outputFields": \[...\], "matchCompanyInput": \[{ "companyWebsite": … }\] } }; up to 25 companies, one credit for each new record found. |

Returns `{ data: { id: string; type: string; attributes?: { name?: string; website?: string; city?: string; country?: string; employeeCount?: unknown; lastUpdatedDate?: string }; meta?: { matchStatus?: string } }[] }`.
