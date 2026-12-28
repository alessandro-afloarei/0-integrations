# Salesforce

Generated from [`src/catalogue/salesforce.ts`](../../src/catalogue/salesforce.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://help.salesforce.com/s/articleView?id=xcloud.remoteaccess_oauth_web_server_flow.htm>
- Import: `import { salesforce } from '0-integrations/catalogue/salesforce'`
- Categories: crm
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/salesforce`](../modules/salesforce.md)
- Base URL: `https://{instanceUrl}/services`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.salesforce` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api` (paged ops use `for await`).

## Sign-in

### OAuth 2

The user consents at `https://login.salesforce.com/services/oauth2/authorize`; the code is exchanged at `https://login.salesforce.com/services/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

- `{instanceUrl}`: kept at sign-in from the token answer's `instance_url`.

Before consenting, the user reads: “Production and Developer Edition orgs. A sandbox signs in at test.salesforce.com, which this entry does not reach.”

- Redirect URI: `<baseUrl>/callback/salesforce`.
- Scopes: `api`, `refresh_token`.
- Refresh: `https://login.salesforce.com/services/oauth2/token`.
- Revoke: RFC 7009 at `https://login.salesforce.com/services/oauth2/revoke`, sending refresh token.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.query(…)`

`GET /data/v67.0/query` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/resources_query.htm>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `q` | query | `string` | yes | A SOQL query, such as SELECT Id, Name FROM Account. It leaves out deleted records. |

Yields `{ Id?: string }`.

Paged (`nextUrl`), read with `for await`.

### `api.objects.list(…)`

`GET /data/v67.0/sobjects` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/resources_describeGlobal.htm>)

Returns `{ sobjects: { name: string; label: string; custom: boolean; queryable: boolean; createable: boolean; updateable: boolean; deletable: boolean }[] }`.

### `api.objects.describe(…)`

`GET /data/v67.0/sobjects/{object}/describe` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/resources_sobject_describe.htm>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object` | path | `string` | yes | The API name of the object, such as Contact or Invoice\_\_c. |

Returns `{ name: string; label: string; custom: boolean; fields: { name: string; label: string; type: string; custom: boolean; nillable: boolean; createable: boolean; updateable: boolean; referenceTo?: string[]; picklistValues?: { value: string; label?: string; active: boolean }[] }[] }`.

### `api.records.get(…)`

`GET /data/v67.0/sobjects/{object}/{id}` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/resources_sobject_retrieve_get.htm>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object` | path | `string` | yes | The API name of the object, such as Contact or Invoice\_\_c. |
| `id` | path | `string` | yes |  |
| `fields` | query | `string` | no | The field API names to read, comma-separated; every field by default. |

Returns `{ Id: string }` (or `null` on 404).

### `api.records.delete(…)`

`DELETE /data/v67.0/sobjects/{object}/{id}` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/resources_sobject_retrieve_delete.htm>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `object` | path | `string` | yes | The API name of the object, such as Contact or Invoice\_\_c. |
| `id` | path | `string` | yes |  |

Returns provider response as-is (or `null` when empty).

### `api.contacts.create(…)`

`POST /data/v67.0/sobjects/Contact` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_contact.htm>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `LastName` | body | `string` | yes |
| `FirstName` | body | `string` | no |
| `Email` | body | `string` | no |
| `Phone` | body | `string` | no |
| `Title` | body | `string` | no |
| `AccountId` | body | `string` | no |
| `OwnerId` | body | `string` | no |

Returns `{ id: string; success: boolean }`.

### `api.contacts.update(…)`

`PATCH /data/v67.0/sobjects/Contact/{id}` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_contact.htm>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `LastName` | body | `string` | no |
| `FirstName` | body | `string` | no |
| `Email` | body | `string` | no |
| `Phone` | body | `string` | no |
| `Title` | body | `string` | no |
| `AccountId` | body | `string` | no |
| `OwnerId` | body | `string` | no |

Returns provider response as-is (or `null` when empty).

### `api.accounts.create(…)`

`POST /data/v67.0/sobjects/Account` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_account.htm>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `Name` | body | `string` | yes |
| `Website` | body | `string` | no |
| `Phone` | body | `string` | no |
| `Industry` | body | `string` | no |
| `NumberOfEmployees` | body | `integer` | no |
| `OwnerId` | body | `string` | no |

Returns `{ id: string; success: boolean }`.

### `api.accounts.update(…)`

`PATCH /data/v67.0/sobjects/Account/{id}` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_account.htm>)

| Parameter | In | Type | Required |
|---|---|---|---|
| `id` | path | `string` | yes |
| `Name` | body | `string` | no |
| `Website` | body | `string` | no |
| `Phone` | body | `string` | no |
| `Industry` | body | `string` | no |
| `NumberOfEmployees` | body | `integer` | no |
| `OwnerId` | body | `string` | no |

Returns provider response as-is (or `null` when empty).

### `api.opportunities.create(…)`

`POST /data/v67.0/sobjects/Opportunity` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_opportunity.htm>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Name` | body | `string` | yes |  |
| `StageName` | body | `string` | yes | One of the stages the org defines, such as Prospecting. |
| `CloseDate` | body | `string` | yes | The day it is expected to close, as YYYY-MM-DD. |
| `Amount` | body | `number` | no |  |
| `AccountId` | body | `string` | no |  |
| `OwnerId` | body | `string` | no |  |

Returns `{ id: string; success: boolean }`.

### `api.opportunities.update(…)`

`PATCH /data/v67.0/sobjects/Opportunity/{id}` · [docs](<https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_opportunity.htm>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `id` | path | `string` | yes |  |
| `Name` | body | `string` | no |  |
| `StageName` | body | `string` | no |  |
| `CloseDate` | body | `string` | no | The day it is expected to close, as YYYY-MM-DD. |
| `Amount` | body | `number` | no |  |
| `AccountId` | body | `string` | no |  |
| `OwnerId` | body | `string` | no |  |

Returns provider response as-is (or `null` when empty).
