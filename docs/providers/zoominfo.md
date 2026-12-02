# ZoomInfo

Generated from [`src/catalogue/zoominfo.ts`](../../src/catalogue/zoominfo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.gtm.ai/docs/client-credentials-flow>
- Id: `zoominfo`, imported from `0-integrations/catalogue/zoominfo`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.zoominfo.com/gtm`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`; a paged one is read with `for await`.

## Sign-in

### Token

What the person enters is posted to `https://api.zoominfo.com/gtm/oauth/v1/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  | From a Client Credentials app you create in the ZoomInfo Developer Portal (or GTM.ai), with the api:data:contact and api:data:company scopes; its integration user needs API access. Enrichments spend the account's credits. |

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.contacts.search(…)`

`POST /data/v1/contacts/search` · [docs](<https://docs.gtm.ai/reference/searchinterface_searchcontact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | Records per page, 1 to 100 (25 by default). |
| `data` | body | an object with `type` (a string), `attributes` (any JSON value) | yes | { "type": "ContactSearch", "attributes": { … } } with at least one search field. |

Yields each record: an object with `id` (a string), `type` (a string), `attributes?` (an object with `firstName?` (a string), `lastName?` (a string), `jobTitle?` (a string), `email?` (a string), `lastUpdatedDate?` (a string), `company?` (an object with `id?` (an integer), `name?` (a string))), `meta?` (an object with `matchStatus?` (a string)).

Paged (`page`), read with `for await`.

### `api.contacts.get(…)`

`POST /data/v1/contacts/enrich` · [docs](<https://docs.gtm.ai/reference/enrichinterface_enrichcontact>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (a string), `attributes` (an object with `outputFields` (a list, each a string), `matchPersonInput` (a list, each any JSON value), `requiredFields?` (a list, each a string)) | yes | { "type": "ContactEnrich", "attributes": { "outputFields": \[...\], "matchPersonInput": \[{ "emailAddress": … }\] } }; up to 25 people, one credit for each new record found. |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes?` (an object with `firstName?` (a string), `lastName?` (a string), `jobTitle?` (a string), `email?` (a string), `lastUpdatedDate?` (a string), `company?` (an object with `id?` (an integer), `name?` (a string))), `meta?` (an object with `matchStatus?` (a string))).

### `api.companies.search(…)`

`POST /data/v1/companies/search` · [docs](<https://docs.gtm.ai/reference/searchinterface_searchcompany>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `page[size]` | query | an integer | no | Records per page, 1 to 100 (25 by default). |
| `data` | body | an object with `type` (a string), `attributes` (any JSON value) | yes | { "type": "CompanySearch", "attributes": { … } } with at least one search field. |

Yields each record: an object with `id` (a string), `type` (a string), `attributes?` (an object with `name?` (a string), `website?` (a string), `city?` (a string), `country?` (a string), `employeeCount?` (any JSON value), `lastUpdatedDate?` (a string)), `meta?` (an object with `matchStatus?` (a string)).

Paged (`page`), read with `for await`.

### `api.companies.get(…)`

`POST /data/v1/companies/enrich` · [docs](<https://docs.gtm.ai/reference/enrichinterface_enrichcompany>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `data` | body | an object with `type` (a string), `attributes` (an object with `outputFields` (a list, each a string), `matchCompanyInput` (a list, each any JSON value)) | yes | { "type": "CompanyEnrich", "attributes": { "outputFields": \[...\], "matchCompanyInput": \[{ "companyWebsite": … }\] } }; up to 25 companies, one credit for each new record found. |

Returns an object with `data` (a list, each an object with `id` (a string), `type` (a string), `attributes?` (an object with `name?` (a string), `website?` (a string), `city?` (a string), `country?` (a string), `employeeCount?` (any JSON value), `lastUpdatedDate?` (a string)), `meta?` (an object with `matchStatus?` (a string))).
