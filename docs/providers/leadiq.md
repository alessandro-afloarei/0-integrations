# LeadIQ

Generated from [`src/catalogue/leadiq.ts`](../../src/catalogue/leadiq.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `leadiq`, imported from `0-integrations/catalogue/leadiq`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://leadiqhelp.zendesk.com/hc/en-us/articles/29375289152795-LeadIQ-Public-API-Guide
- Base URL: `https://api.leadiq.com/graphql`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | From Settings, then API, in LeadIQ, exactly as shown (it is already Base64-encoded). Searches and lookups spend the account's UC credits. |

```ts
import { leadiq } from '0-integrations/catalogue/leadiq';

// In integrations({ ... }):
entries: [leadiq],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/leadiq.
const api = await app.open(leadiq, connectionId, owner);
const answer = await api?.people.search({ input: … });
```

## Operations

A key ending in `?` may be missing or null.

### `people.search`

GraphQL, `POST` to the base · [docs](https://developer.leadiq.com/#query-flatAdvancedSearch)

```graphql
query FlatAdvancedSearch($input: FlatSearchInput!) { flatAdvancedSearch(input: $input) { people { id companyId name title linkedinUrl updatedAt } after { key value } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `companyFilter?` (any JSON value), `contactFilter?` (any JSON value), `skip?` (an integer), `limit?` (an integer), `after?` (a list, each an object with `key` (a string), `value` (a string)) | yes |  |

Returns an object with `data` (an object with `flatAdvancedSearch` (an object with `people` (a list, each an object with `id` (a string), `companyId` (a string), `name?` (a string), `title?` (a string), `linkedinUrl?` (a string), `updatedAt?` (any JSON value)), `after?` (a list, each an object with `key` (a string), `value` (a string)))).

### `people.get`

GraphQL, `POST` to the base · [docs](https://developer.leadiq.com/#query-searchPeople)

```graphql
query SearchPeople($input: SearchPeopleInput!) { searchPeople(input: $input) { totalResults hasMore results { id name { fullName } linkedin { linkedinUrl } currentPositions { companyId title } updatedAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `email?` (a string), `linkedinUrl?` (a string), `id?` (a string), `firstName?` (a string), `lastName?` (a string), `company?` (an object with `name?` (a string), `domain?` (a string)) | yes | The person, by identifying information (name, company, social profiles, email); linkedinUrl is the most precise. |

Returns an object with `data` (an object with `searchPeople` (an object with `totalResults` (an integer), `hasMore` (a boolean), `results` (a list, each an object with `id` (a string), `name` (an object with `fullName` (a string)), `linkedin?` (an object with `linkedinUrl?` (a string)), `currentPositions` (a list, each an object with `companyId` (a string), `title?` (a string)), `updatedAt?` (any JSON value)))).

### `companies.search`

GraphQL, `POST` to the base · [docs](https://developer.leadiq.com/#query-groupedAdvancedSearch)

```graphql
query GroupedAdvancedSearch($input: GroupedSearchInput!) { groupedAdvancedSearch(input: $input) { companies { totalContactsInCompany company { id name domain industry employeeCount } } after { key value } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `companyFilter?` (any JSON value), `contactFilter?` (any JSON value), `skip?` (an integer), `limit?` (an integer), `after?` (a list, each an object with `key` (a string), `value` (a string)) | yes |  |

Returns an object with `data` (an object with `groupedAdvancedSearch` (an object with `companies` (a list, each an object with `totalContactsInCompany` (an integer), `company` (an object with `id` (a string), `name?` (a string), `domain?` (a string), `industry?` (a string), `employeeCount?` (an integer))), `after?` (a list, each an object with `key` (a string), `value` (a string)))).

### `companies.get`

GraphQL, `POST` to the base · [docs](https://developer.leadiq.com/#query-searchCompany)

```graphql
query SearchCompany($input: SearchCompanyInput!) { searchCompany(input: $input) { totalResults hasMore results { id name domain industry numberOfEmployees linkedinUrl updatedDate } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | an object with `domain?` (a string), `name?` (a string), `id?` (a string), `linkedinUrl?` (a string) | yes | The company, by identifying information. |

Returns an object with `data` (an object with `searchCompany` (an object with `totalResults` (an integer), `hasMore` (a boolean), `results` (a list, each an object with `id` (a string), `name` (a string), `domain?` (a string), `industry?` (a string), `numberOfEmployees?` (an integer), `linkedinUrl?` (a string), `updatedDate?` (any JSON value)))).
