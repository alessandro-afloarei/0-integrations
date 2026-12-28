# `crm`

`crmRecord` (`0-integrations/crm`) reads a contact, a company, a deal or an owner in one shape, whichever CRM it came from. It works on the records a [`syncWorker`](sync.md#syncworker) stores and hands to `onChanges`.

```ts
import { crmRecord } from '0-integrations/crm';
import { hubspotCrm } from '0-integrations/hubspot';
import { pipedriveCrm } from '0-integrations/pipedrive';
import { salesforceCrm } from '0-integrations/salesforce';

const worker = syncWorker({ app, store, query, sources: [hubspotCrm(), pipedriveCrm(), salesforceCrm()],
  onChanges: async ({ provider, stream, records }) => {
    if (stream !== 'contacts') return;
    for (const { raw } of records) await saveContact(crmRecord(provider, stream, raw));
  } });
```

The three sources name their streams `contacts`, `companies`, `deals` and `owners`, so the same `enable`, `status` and SQL work for any of the providers.

## The shape

Every record has `id` as text, and `raw`: the record as the source handed it over, with every field of the provider, custom ones too. Nothing is hidden behind the common fields.

| Record | Common fields |
|---|---|
| `CrmContact` | `firstName`, `lastName`, `emails`, `phones`, `jobTitle`, `companyId`, `addresses`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmCompany` | `name`, `website`, `employees`, `industry`, `addresses`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmDeal` | `name`, `amount`, `currency`, `status`, `stageId`, `pipelineId`, `closeDate`, `companyId`, `contactId`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmOwner` | `name`, `email`, `active`, `createdAt`, `updatedAt` |

- **Why a field is empty:** a field the CRM has no place for is absent from the record. A field it has and left empty is `null`, or `[]` for `emails` and `phones`.
- **Ids** are text, also where the provider sends numbers. `companyId`, `contactId` and `ownerId` are ids of the same provider: `ownerId` is the `id` of a record of the `owners` stream.
- **Times** are ISO 8601 in UTC with milliseconds. `closeDate` is a day, `YYYY-MM-DD`, the UTC day of what the provider has.
- **`emails` and `phones`** have the primary one first.
- **`addresses`** is a list of `{ street, city, region, postalCode, country }`, each part text or `null`, with the main address first. An address with no part known is left out, and `street` can have several lines.
- **`industry`** is the provider's own value, such as `COMPUTER_SOFTWARE` in HubSpot and `Technology` in Salesforce. The values are not translated into one list.
- **`status`** is `open`, `won` or `lost`. `stageId` and `pipelineId` are the provider's own ids, or the stage's name in Salesforce, which has no id for it: stages differ in every account.
- **`amount`** is a number in `currency`, which is `null` when the record does not state one.
- **An owner** is a person of the CRM account: a HubSpot owner, a Pipedrive user, a Salesforce user. `active` is `false` for one who can no longer sign in, whom older records may still name.

## What each provider fills

| Field | HubSpot | Pipedrive | Salesforce |
|---|---|---|---|
| Contact `firstName`, `lastName` | `firstname`, `lastname` | `first_name`, `last_name` | `FirstName`, `LastName` |
| Contact `emails` | `email`, then `hs_additional_emails` | `emails`, primary first | `Email` |
| Contact `phones` | `phone`, `mobilephone` | `phones`, primary first | `Phone`, `MobilePhone` |
| Contact `jobTitle` | `jobtitle` | absent | `Title` |
| Contact `companyId` | `associatedcompanyid` | `org_id` | `AccountId` |
| Contact `addresses` | `address`, `city`, `state`, `zip`, `country` | absent | `Mailing…`, then `Other…` |
| Company `name` | `name` | `name` | `Name` |
| Company `website` | `website`, or else `domain` | `website` | `Website` |
| Company `employees` | `numberofemployees` | `employee_count` | `NumberOfEmployees` |
| Company `industry` | `industry` | absent | `Industry` |
| Company `addresses` | `address` and `address2`, `city`, `state`, `zip`, `country` | `address` | `Billing…`, then `Shipping…` |
| Deal `name` | `dealname` | `title` | `Name` |
| Deal `amount`, `currency` | `amount`, `deal_currency_code` | `value`, `currency` | `Amount`, `CurrencyIsoCode` |
| Deal `status` | `hs_is_closed_won`, `hs_is_closed` | `status` | `IsWon`, `IsClosed` |
| Deal `stageId`, `pipelineId` | `dealstage`, `pipeline` | `stage_id`, `pipeline_id` | `StageName`, absent |
| Deal `closeDate` | `closedate` | `close_time`, or else `expected_close_date` | `CloseDate` |
| Deal `companyId` | `hs_primary_associated_company` | `org_id` | `AccountId` |
| Deal `contactId` | absent | `person_id` | absent |
| Owner `name` | `firstName` and `lastName` | `name` | `Name` |
| Owner `email` | `email` | `email` | `Email` |
| Owner `active` | not `archived` | `active_flag` | `IsActive` |
| `ownerId` | `hubspot_owner_id` | `owner_id` | `OwnerId` |
| `createdAt`, `updatedAt` | the record's own `createdAt` and `updatedAt`, beside `properties` | `add_time`, `update_time`, and for an owner `created`, `modified` | `CreatedDate`, `LastModifiedDate` |

## Read stored records

`integrations.records` has no provider, so take it from the join:

```ts
const rows = await sql`select s.provider, r.payload from integrations.records r
  join integrations.syncs s on s.connection_id = r.connection_id and s.stream = r.stream
  where s.tenant_id = ${tenantId} and s.owner_id = ${ownerId} and r.stream = 'deals' and r.payload is not null`;
const deals = rows.map(({ provider, payload }) => crmRecord(provider, 'deals', payload));
```

The shape is computed when you read, not stored. A field added to it later is there for records copied before.

## Limits to know

- **Three providers:** HubSpot, Pipedrive and Salesforce, whose sandboxes are the provider `salesforcesandbox`. Any other throws `crm_unsupported: <provider> <stream>`, as does a stream other than the four.
- **A deleted record** has a null payload, and `crmRecord` throws `crm_record_invalid` for it. Filter on `payload is not null`.
- **Reading only.** Writing a contact or a deal goes through each entry's own operations.
- **HubSpot with a property list:** `hubspotCrm({ properties })` stores only the properties you name, and a common field whose property is not stored reads as empty. A deal's `status` needs `hs_is_closed` and `hs_is_closed_won`.
- **HubSpot's `closeDate`** is the UTC day of `closedate`. An account in a time zone ahead of UTC that closes a deal at its local midnight reads one day earlier.
- **Pipedrive's `industry`** is the number of an option of the account, so the common field is absent. The number is in `raw`.
- **Pipedrive's address** has its street as the route and then the number. One that Pipedrive could not find on the map has only its text, which is then the `street`.
- **A deal's contacts in HubSpot** are associations, not a property, so `contactId` is absent. [`hubspotClient`](hubspot.md) reads associations.
- **Owners are read in full in HubSpot and Pipedrive**, which have no way to ask only for the ones that changed: every hour with the default schedule, in a request or a few. In Salesforce they are read like the other three streams.
- **An owner who signs in can count as changed:** a Pipedrive user's record has `last_login`, and a Salesforce user's `LastLoginDate`.
- **A Pipedrive owner's times** come with no time zone and are read as UTC, which Pipedrive states for its other lists in that format and not for this one.
- **A HubSpot queue** is an owner with no name. Its `type` in `raw` is `QUEUE`.
- **No real account has listed its owners yet:** the three follow each provider's documentation, read 2026-12-28.
- **A connection enabled before the `owners` stream existed** has none until you call `enable` for it again.
- **Salesforce** has [its own limits](salesforce.md#limits-to-know): no real org has answered yet, a deal's `currency` is `null` in an org with one currency, and its `stageId` is the stage's name.
