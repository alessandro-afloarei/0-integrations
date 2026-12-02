# ZoomInfo

Generated from [`src/catalogue/zoominfo.ts`](../../src/catalogue/zoominfo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zoominfo`, imported from `0-integrations/catalogue/zoominfo`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.gtm.ai/docs/client-credentials-flow
- Base URL: `https://api.zoominfo.com/gtm`

## Sign-in

### Token

What the person enters is posted to `https://api.zoominfo.com/gtm/oauth/v1/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | From a Client Credentials app you create in the ZoomInfo Developer Portal (or GTM.ai), with the api:data:contact and api:data:company scopes; its integration user needs API access. Enrichments spend the account's credits. |

```ts
import { zoominfo } from '0-integrations/catalogue/zoominfo';

// In integrations({ ... }):
entries: [zoominfo],

// The person's form posts { secret: { clientSecret }, values: { clientId } } to https://app.example.com/api/integrations/connect/zoominfo.
const api = await app.open(zoominfo, connectionId, owner);
const answer = await api?.contacts.search({ data: … });
```

## Operations

A key ending in `?` may be missing or null.

### `contacts.search`

`POST /data/v1/contacts/search` · [docs](https://docs.gtm.ai/reference/searchinterface_searchcontact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | Records per page, 1 to 100 (25 by default). |
| `data` | body | an object with `type` (a string), `attributes` (any JSON value) | yes | { "type": "ContactSearch", "attributes": { … } } with at least one search field. |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes?` (an object with `firstName?` (a string), `lastName?` (a string), `jobTitle?` (a string), `email?` (a string), `lastUpdatedDate?` (a string), `company?` (an object with `id?` (an integer), `name?` (a string))), `meta?` (an object with `matchStatus?` (a string))), `meta?` (an object with `totalResults?` (an integer), `page?` (an object with `number?` (an integer), `total?` (an integer))).

Paged (`page`): a walk reads the records at `data`.

### `contacts.get`

`POST /data/v1/contacts/enrich` · [docs](https://docs.gtm.ai/reference/enrichinterface_enrichcontact)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (a string), `attributes` (an object with `outputFields` (a list, each a string), `matchPersonInput` (a list, each any JSON value), `requiredFields?` (a list, each a string)) | yes | { "type": "ContactEnrich", "attributes": { "outputFields": [...], "matchPersonInput": [{ "emailAddress": … }] } }; up to 25 people, one credit for each new record found. |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes?` (an object with `firstName?` (a string), `lastName?` (a string), `jobTitle?` (a string), `email?` (a string), `lastUpdatedDate?` (a string), `company?` (an object with `id?` (an integer), `name?` (a string))), `meta?` (an object with `matchStatus?` (a string))).

### `companies.search`

`POST /data/v1/companies/search` · [docs](https://docs.gtm.ai/reference/searchinterface_searchcompany)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | Records per page, 1 to 100 (25 by default). |
| `data` | body | an object with `type` (a string), `attributes` (any JSON value) | yes | { "type": "CompanySearch", "attributes": { … } } with at least one search field. |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes?` (an object with `name?` (a string), `website?` (a string), `city?` (a string), `country?` (a string), `employeeCount?` (any JSON value), `lastUpdatedDate?` (a string)), `meta?` (an object with `matchStatus?` (a string))), `meta?` (an object with `totalResults?` (an integer), `page?` (an object with `number?` (an integer), `total?` (an integer))).

Paged (`page`): a walk reads the records at `data`.

### `companies.get`

`POST /data/v1/companies/enrich` · [docs](https://docs.gtm.ai/reference/enrichinterface_enrichcompany)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (a string), `attributes` (an object with `outputFields` (a list, each a string), `matchCompanyInput` (a list, each any JSON value)) | yes | { "type": "CompanyEnrich", "attributes": { "outputFields": [...], "matchCompanyInput": [{ "companyWebsite": … }] } }; up to 25 companies, one credit for each new record found. |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes?` (an object with `name?` (a string), `website?` (a string), `city?` (a string), `country?` (a string), `employeeCount?` (any JSON value), `lastUpdatedDate?` (a string)), `meta?` (an object with `matchStatus?` (a string))).
