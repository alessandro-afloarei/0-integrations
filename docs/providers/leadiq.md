# LeadIQ

Generated from [`src/catalogue/leadiq.ts`](../../src/catalogue/leadiq.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://leadiqhelp.zendesk.com/hc/en-us/articles/29375289152795-LeadIQ-Public-API-Guide>
- Import: `import { leadiq } from '0-integrations/catalogue/leadiq'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.leadiq.com/graphql`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### Key

The user enters a key, sent on every call in the `authorization` header as `Basic {token}`; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | From Settings, then API, in LeadIQ, exactly as shown (it is already Base64-encoded). Searches and lookups spend the account's UC credits. |

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.people.search(…)`

GraphQL (`POST` to base) · [docs](<https://developer.leadiq.com/#query-flatAdvancedSearch>)

```graphql
query FlatAdvancedSearch($input: FlatSearchInput!) { flatAdvancedSearch(input: $input) { people { id companyId name title linkedinUrl updatedAt } after { key value } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `input` | variables | `{ companyFilter?: unknown; contactFilter?: unknown; skip?: integer; limit?: integer; after?: { key: string; value: string }[] }` | yes |

Returns `{ data: { flatAdvancedSearch: { people: { id: string; companyId: string; name?: string; title?: string; linkedinUrl?: string; updatedAt?: unknown }[]; after?: { key: string; value: string }[] } } }`.

### `api.people.get(…)`

GraphQL (`POST` to base) · [docs](<https://developer.leadiq.com/#query-searchPeople>)

```graphql
query SearchPeople($input: SearchPeopleInput!) { searchPeople(input: $input) { totalResults hasMore results { id name { fullName } linkedin { linkedinUrl } currentPositions { companyId title } updatedAt } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | `{ email?: string; linkedinUrl?: string; id?: string; firstName?: string; lastName?: string; company?: { name?: string; domain?: string } }` | yes | The person, by identifying information (name, company, social profiles, email); linkedinUrl is the most precise. |

Returns `{ data: { searchPeople: { totalResults: integer; hasMore: boolean; results: { id: string; name: { fullName: string }; linkedin?: { linkedinUrl?: string }; currentPositions: { companyId: string; title?: string }[]; updatedAt?: unknown }[] } } }`.

### `api.companies.search(…)`

GraphQL (`POST` to base) · [docs](<https://developer.leadiq.com/#query-groupedAdvancedSearch>)

```graphql
query GroupedAdvancedSearch($input: GroupedSearchInput!) { groupedAdvancedSearch(input: $input) { companies { totalContactsInCompany company { id name domain industry employeeCount } } after { key value } } }
```

| Parameter | In | Type | Required |
|---|---|---|---|
| `input` | variables | `{ companyFilter?: unknown; contactFilter?: unknown; skip?: integer; limit?: integer; after?: { key: string; value: string }[] }` | yes |

Returns `{ data: { groupedAdvancedSearch: { companies: { totalContactsInCompany: integer; company: { id: string; name?: string; domain?: string; industry?: string; employeeCount?: integer } }[]; after?: { key: string; value: string }[] } } }`.

### `api.companies.get(…)`

GraphQL (`POST` to base) · [docs](<https://developer.leadiq.com/#query-searchCompany>)

```graphql
query SearchCompany($input: SearchCompanyInput!) { searchCompany(input: $input) { totalResults hasMore results { id name domain industry numberOfEmployees linkedinUrl updatedDate } } }
```

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `input` | variables | `{ domain?: string; name?: string; id?: string; linkedinUrl?: string }` | yes | The company, by identifying information. |

Returns `{ data: { searchCompany: { totalResults: integer; hasMore: boolean; results: { id: string; name: string; domain?: string; industry?: string; numberOfEmployees?: integer; linkedinUrl?: string; updatedDate?: unknown }[] } } }`.
