# `crm`

`crmRecord` (`0-integrations/crm`) reads a contact, a company, a deal, an owner, a deal stage, a note, a task or an activity in one shape, whichever CRM it came from. It works on the records a [`syncWorker`](sync.md#syncworker) stores and hands to `onChanges`.

```ts
import { attioCrm } from '0-integrations/attio';
import { closeCrm } from '0-integrations/close';
import { crmRecord } from '0-integrations/crm';
import { hubspotCrm } from '0-integrations/hubspot';
import { pipedriveCrm } from '0-integrations/pipedrive';
import { salesforceCrm } from '0-integrations/salesforce';

const worker = syncWorker({ app, store, query, sources: [hubspotCrm(), pipedriveCrm(), salesforceCrm(), attioCrm(), closeCrm()],
  onChanges: async ({ provider, stream, records }) => {
    if (stream !== 'contacts') return;
    for (const { raw } of records) await saveContact(crmRecord(provider, stream, raw));
  } });
```

The five sources name their streams `contacts`, `companies`, `deals`, `owners`, `stages`, `notes`, `tasks` and `activities`, so the same `enable`, `status` and SQL work for any of the providers.

## The shape

Every record has `id` as text, and `raw`: the record as the source handed it over, with every field of the provider, custom ones too. Nothing is hidden behind the common fields. For a record read with a [`client`](client.md#custom-fields) instead of the sync, pass `rawOf(record)`.

| Record | Common fields |
|---|---|
| `CrmContact` | `firstName`, `lastName`, `emails`, `phones`, `jobTitle`, `companyId`, `addresses`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmCompany` | `name`, `website`, `employees`, `industry`, `addresses`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmDeal` | `name`, `amount`, `currency`, `status`, `stageId`, `pipelineId`, `closeDate`, `companyId`, `contactId`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmOwner` | `name`, `email`, `active`, `createdAt`, `updatedAt` |
| `CrmStage` | `name`, `pipelineId`, `order`, `probability`, `status`, `active`, `createdAt`, `updatedAt` |
| `CrmNote` | `body`, `contactId`, `companyId`, `dealId`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmTask` | `subject`, `body`, `status`, `dueDate`, `completedAt`, `priority`, `type`, `contactId`, `companyId`, `dealId`, `ownerId`, `createdAt`, `updatedAt` |
| `CrmActivity` | `type`, `subject`, `body`, `startAt`, `endAt`, `direction`, `contactId`, `companyId`, `dealId`, `ownerId`, `createdAt`, `updatedAt` |

- **Why a field is empty:** a field the CRM has no place for is absent from the record. A field it has and left empty is `null`, or `[]` for a list. [`crmGaps`](#why-a-field-has-no-value) names the reason for each one.
- **Ids** are text, also where the provider sends numbers. `companyId`, `contactId` and `ownerId` are ids of the same provider: `ownerId` is the `id` of a record of the `owners` stream.
- **Times** are ISO 8601 in UTC with milliseconds. `closeDate` is a day, `YYYY-MM-DD`, the UTC day of what the provider has.
- **`emails` and `phones`** have the primary one first, where the provider says which it is.
- **`addresses`** is a list of `{ street, city, region, postalCode, country }`, each part text or `null`, with the main address first. An address with no part known is left out, and `street` can have several lines.
- **`industry`** is the provider's own value, such as `COMPUTER_SOFTWARE` in HubSpot and `Technology` in Salesforce. The values are not translated into one list.
- **`status`** is `open`, `won` or `lost`. `stageId` is the `id` of a record of the `stages` stream, and `pipelineId` is the provider's own id: stages differ in every account.
- **`amount`** is a number in `currency`, which is `null` when the record does not state one.
- **An owner** is a person of the CRM account: a HubSpot owner, a Pipedrive user, a Salesforce user, a member of an Attio workspace, a Close user. `active` is `false` for one who can no longer sign in, whom older records may still name.
- **A stage** is a step of a deal on its way. `order` is its place among the stages of its pipeline, `probability` goes from 0 to 1, and `status` says whether a deal in that stage is open, won or lost. `active` is `false` for a stage that is archived, deleted or no longer offered.
- **A note** is what a person wrote on a contact, a company or a deal. `body` is the text as the provider keeps it, which is HTML in Pipedrive and Close, may be in HubSpot, and is Markdown in Attio. `ownerId` is who wrote it.
- **A task** is something to do. Its `status` is `open` or `done`, `dueDate` is a day, `YYYY-MM-DD`, and `completedAt` is when it was done. `priority` and `type` are the provider's own values, such as `HIGH` and `TODO` in HubSpot, `High` and `Task` in Salesforce, and `task` in Pipedrive. `ownerId` is who is to do it.
- **An activity** is a call, a meeting or an email with a contact, a company or a deal: `type` is `call`, `meeting` or `email`. `startAt` and `endAt` are times, and `direction` is `inbound` or `outbound`, seen from the people of the CRM account. A meeting has no `direction`, and a call or an email that has no place for an end has no `endAt`. A task and an activity are two lists in every CRM: something to do is a task, something that takes place is an activity.

## A customer's own fields

Each customer keeps things in fields they added to their CRM, under names of their own. Give `crmRecord` the names your app uses and where that customer keeps each one, and the values are in `custom`:

```ts
import { crmRecord } from '0-integrations/crm';

// Yours to keep, with the customer or the connection: { tier: 'tier__c', seats: 'licensed_seats' }
const fields = { ...customer.fields, ...connection.fields };
const { custom } = crmRecord('hubspot', 'companies', raw, fields);
custom.tier; // 'gold'
```

| CRM | Where a field is | Example |
|---|---|---|
| HubSpot | the property's internal name | `tier` |
| Salesforce | the field's API name | `Tier__c` |
| Pipedrive | `custom_fields.` and the field's key, then `.value` for an amount, a range or an address | `custom_fields.d4de…90a6.value` |
| Attio | the attribute's slug, then the first value | `tier.0.option.title`, `seats.0.value` |
| Close | `custom.` and the field's id | `custom.cf_abc` |

`crmFields` lists the fields an account has on its `contacts`, `companies` or `deals`, or on a [kind of record of its own](#records-of-a-customers-own-kind), so that a customer can choose one by its label:

```ts
import { crmFields } from '0-integrations/crm';

const api = await app.open(hubspot, connectionId, owner);
const fields = await crmFields('hubspot', 'companies', api);
// [{ path: 'tier', label: 'Tier', type: 'enumeration', custom: true, options: [{ value: 'gold', label: 'Gold' }] }, …]
```

- **`path`** is what `crmRecord` takes. `custom` is `true` for a field the account added, `type` is the provider's own word, and `options` has the values a field may have, as a record has them.
- **Which fields:** HubSpot, Salesforce and Attio list every field. Pipedrive and Close list only the ones the account added. A field HubSpot hides from its own screens, one Attio has archived and an option Salesforce no longer offers are left out.
- **In Attio** a path reads the first value of an attribute, and `options` is absent: a record has the title of the option.
- It asks the provider each time, once for most accounts.
- **A value is as the provider has it:** HubSpot sends every property as text, and Pipedrive the number of an option. One the record does not have is `null`.
- **It is computed when you read,** from the record as it was stored. A customer who changes a name needs no new sync.
- **The sync must have read the field.** All five sources read a customer's own fields unless you give `hubspotCrm({ properties })` or `salesforceCrm({ fields })` a list: then name them there too.
- **To not store one at all,** give the same path to the sync as a [field to switch off](sync.md#switch-off-fields-and-kinds-of-record). A common field that reads from it is then empty, and `crmGaps` says `empty` for it.
- **The common fields are not replaced.** A name in `fields` that is also a common one is only in `custom`.

## Write a record

`crmCreate` makes a contact, a company or a deal from the fields `crmRecord` reads, and `crmUpdate` changes one, in any of the five CRMs:

```ts
import { crmCreate, crmUpdate } from '0-integrations/crm';

const api = await app.open(hubspot, connectionId, owner);
const { id } = await crmCreate('hubspot', 'contacts', api, { firstName: 'Ana', lastName: 'Lima', emails: ['ana@lumen.test'], companyId: '901' });
await crmUpdate('hubspot', 'contacts', api, id, { jobTitle: 'Buyer', phones: [] });
```

- **Only what you give is written.** In an update `null` or empty text empties a field, and a list is the whole list, apart from the two cases below: `emails: ['new@lumen.test']` leaves the contact with that one. A create leaves out what is empty, so a form can hand over every field it has.
- **Nothing is dropped in silence.** A field the CRM has no place for throws `crm_field_unsupported: <provider> <stream> <field>`, and a value it cannot keep `crm_value_invalid: <field>`, before anything is sent. The table below has each.
- **A customer's own fields** go in `custom`, by the `path` that `crmFields` gives: `custom: { Tier__c: 'gold' }`. A path that is also a common field you gave throws `crm_field_twice`.
- **What the account itself requires** is the provider's to refuse, as a `ProviderHttpError`. [`crmForm`](#a-form-for-a-new-record) says what that is. Salesforce needs a `lastName` for a contact, a `name` for a company, and a `name`, `stageId` and `closeDate` for a deal. Attio needs a `name`, `stageId` and `ownerId` for a deal.
- **A create is never repeated by itself** when it may have been done. None of the five takes a key against duplicates here, so look for the record before you send a create again whose [`outcome`](errors.md#was-it-done) is `unknown`.
- **The stored record follows with the next sync.** Both take `{ signal, retry }` as their last argument, as any [call](client.md#retries-of-your-own).
- **HubSpot asks for more permissions to write:** sign people in with `withScopes(hubspot, ['write'])`. For Pipedrive and Attio, give your app the write scopes in the provider's developer console.

| CRM | Not written | Only in a create | Cannot be emptied |
|---|---|---|---|
| HubSpot | a deal's `status`, which follows its stage | `companyId`, `contactId` | a company's `website`: without one its domain is read |
| Salesforce | a deal's `status` and `pipelineId` | a deal's `contactId` | |
| Pipedrive | | | everything but the names of a person, `emails`, `phones`, `addresses`, `companyId` and `contactId` |
| Attio | `ownerId` of a contact or a company, a company's `employees` and `industry`, a deal's `currency`, `status`, `pipelineId` and `closeDate` | a deal's `contactId` | everything but `emails` and `phones` |
| Close | a contact's `addresses` and `ownerId`, a company's `employees`, `industry` and `ownerId`, a deal's `name`, `currency` and `status` | a contact's `companyId`, a deal's `companyId` and `pipelineId` | everything but `emails`, `phones` and `addresses` |

- **How many a CRM keeps:** HubSpot has one email, two phones and one address, Salesforce one email, two phones and two addresses, Pipedrive and Attio one address. More than that is refused.
- **Names:** Attio and Close keep a person's name whole, so an update takes `firstName` and `lastName` together.
- **In Close** an `amount` has at most two decimals, and a phone at least one digit.
- **Without a `companyId`** Close makes a new lead for a contact or a deal. Attio links a person to the company of their email's domain, and makes it when there is none.
- **In HubSpot** an update of `emails` changes the main address only. The others that a contact may have are read too, and HubSpot states no way to change them here.
- **In Pipedrive** an update of a deal's `closeDate` takes its `status` too: the day a deal closed is kept apart from the day it is expected to. A `jobTitle` and a contact's `addresses` are refused with a `403` where the account has no contact sync. Its reference does not say whether an update of `emails` or `phones` takes the old ones away. An `industry` is the number of an option.
- **In Attio** a phone number starts with `+`, and a `country` has two letters. A `website` is a domain, with no path or port. It is added before a company's other domains, so it cannot be given together with a list of the workspace's own. A link to a record in a field of its own is not written. A Salesforce org may take only the countries and regions on its own list.

## A form for a new record

Each account asks for other things. `crmForm` lists the fields to put on a form for one customer: the common ones their CRM has a place for, then the ones they added:

```ts
import { crmCreate, crmForm } from '0-integrations/crm';

const fields = await crmForm('salesforce', 'contacts', api);
// [{ name: 'lastName', label: 'Last Name', custom: false, required: true, type: 'string' }, …,
//  { name: 'Tier__c', label: 'Tier', custom: true, required: true, type: 'picklist', options: [{ value: 'Gold', label: 'Gold' }] }]

const { id } = await crmCreate('salesforce', 'contacts', api, { lastName: 'Lima', custom: { Tier__c: 'Gold' } });
```

- **`name`** is what `crmCreate` takes the value by: beside the others, or in `custom` where `custom` is `true`. Give what a person left empty as it is.
- **`label`** and `options` are the account's own words. A common field that is several of the CRM's, such as `addresses`, has a plain English label, and `parts` with the account's word for each and whether it is required: the phones in their order, with every one before a required one required too, and the parts of an address by name. A second `street` is there when a HubSpot account requires a second line of it: give both in `street`, with a line break between.
- **`required` is absent where the CRM does not say.** Show such a field as you would an optional one, and be ready for the provider to refuse the record.
- **A field the account does not have is not on the form:** a currency in an account with one, a job title in a Pipedrive account without contact sync, an attribute archived in Attio, a field the person may not see in Salesforce.
- **A field that the CRM itself has made** and that is no common one is on the form only when the account requires it. In Pipedrive and Attio one that cannot be written this way is left out even then: Pipedrive's own, and Attio's links to other records.
- **The lists behind an id are yours to offer:** `ownerId`, `companyId` and `contactId`, and `stageId` where it has no `options`, are records of the [synced](sync.md) `owners`, `companies`, `contacts` and `stages`.
- It asks the provider each time, once for most accounts. HubSpot is asked twice, and Attio once more for each field with options.

| CRM | Where `required` comes from | What it does not say |
|---|---|---|
| HubSpot | the properties an admin marked as required for a new record, which HubSpot enforces. The list is in a preview version of its API | a rule that depends on another field. Nothing beyond what every account needs, or nothing at all, where the account or the grant has no access to the list |
| Salesforce | a field that cannot be empty and that Salesforce does not fill in | a validation rule, which Salesforce enforces, and a page layout, which it does not |
| Pipedrive | the fields an account marked as required. Only Pipedrive's own screens enforce it | a deal's field that is required in some stages only is not marked |
| Attio | the attributes marked as required | |
| Close | nothing is required | |

## A CRM of your own

A CRM the library has no source for is read in the same shape once you say how its records read. Describe the provider with [`defineProvider`](catalogue.md), sync it with [`catalogueSource`](sync.md#syncworker), and write a `CrmShape` with the streams it has:

```ts
import { crmRecord, type CrmShape } from '0-integrations/crm';

const known = (value: unknown) => (typeof value === 'string' ? value : null);
const acmeShape: CrmShape<'contacts'> = { streams: { contacts: {
  firstName: fields => known(fields.given_name), lastName: fields => known(fields.family_name),
  emails: fields => (typeof fields.mail === 'string' ? [fields.mail] : []),
  updatedAt: fields => known(fields.changed), createdAt: 'unsupported',
  phones: 'unmapped', jobTitle: 'unsupported', companyId: 'unsupported', addresses: 'unsupported', ownerId: 'unsupported',
} } };

const worker = syncWorker({ app, store, query, sources: [hubspotCrm(), catalogueSource(acme, { contacts: { operation: 'people.list' } })],
  onChanges: async ({ provider, stream, records }) => {
    if (stream !== 'contacts') return;
    for (const { raw } of records) await saveContact(crmRecord(provider === 'acme' ? acmeShape : provider, stream, raw));
  } });
```

- **Every common field is stated:** a function that reads it, `'unsupported'` where the CRM has no place for it, or `'unmapped'` where it keeps it in a form you do not read. The compiler names the ones you left out. [`crmGaps`](#why-a-field-has-no-value) takes the shape too and gives these reasons.
- **What a function gets:** the record's fields, then the whole record. They are the same unless the shape has `at`, which says where the fields are: `at: raw => raw.data`. Its answer is used as it is, so give times as ISO 8601 text and ids as text, as the other CRMs' records have them.
- **`null` or absent:** answer `null`, or `[]` for a list, for a field the record left empty, and `undefined` for one that a record of its kind cannot have.
- **A customer's own fields** work as above: the paths start where the fields are. `crmFields` lists only the five CRMs' fields.

## Records of a customer's own kind

A HubSpot or a Salesforce account can have kinds of record it made itself: cars, projects, invoices. `crmObjects` lists them, so that a customer can choose which to sync:

```ts
import { crmFields, crmObjects, crmRecord } from '0-integrations/crm';

const api = await app.open(hubspot, connectionId, owner);
await crmObjects('hubspot', api);                              // [{ stream: 'custom:2-3465404', label: 'Cars' }]
await crmFields('hubspot', 'custom:2-3465404', api);           // the fields of a car, as for a contact
await worker.enable(connectionId, owner, { streams: ['contacts', 'custom:2-3465404'] });

const car = crmRecord('hubspot', 'custom:2-3465404', raw, { price: 'price' });
car.custom.price; // '12000'
```

- **The stream** is `custom:` and the provider's name for the kind: the type id in HubSpot, such as `2-3465404`, and the API name in Salesforce, such as `Invoice__c`. Another name throws `stream_unknown`.
- **It is synced only when you name it:** `enable` without `streams` starts the eight common ones.
- **What is in common** is `ownerId`, `createdAt` and `updatedAt` (`CrmObject`). The rest is in `raw`, and in `custom` for the fields you ask for. A Salesforce record that belongs to another has no owner of its own, so `ownerId` is `null`.
- **Everything else works as for a contact:** only what changed is read between full passes, [fields can be switched off](sync.md#switch-off-fields-and-kinds-of-record), and a [HubSpot webhook](hubspot.md#webhooks) about the kind wakes its stream.
- **HubSpot needs one more scope,** which [only an Enterprise account can give](hubspot.md#custom-objects). Without it `crmObjects` throws a `ProviderHttpError` with the detail `MISSING_SCOPES`.
- **Salesforce** lists what the connected person may see. The settings of a package are left out.

## What each provider fills

| Field | HubSpot | Pipedrive | Salesforce | Attio | Close |
|---|---|---|---|---|---|
| Contact `firstName`, `lastName` | `firstname`, `lastname` | `first_name`, `last_name` | `FirstName`, `LastName` | `first_name` and `last_name` of `name` | absent |
| Contact `emails` | `email`, then `hs_additional_emails` | `emails`, primary first | `Email` | `email_addresses` | `emails` |
| Contact `phones` | `phone`, `mobilephone` | `phones`, primary first | `Phone`, `MobilePhone` | `phone_numbers` | `phones` |
| Contact `jobTitle` | `jobtitle` | absent | `Title` | `job_title` | `title` |
| Contact `companyId` | `associatedcompanyid` | `org_id` | `AccountId` | `company` | `lead_id` |
| Contact `addresses` | `address`, `city`, `state`, `zip`, `country` | absent | `Mailing…`, then `Other…` | `primary_location` | absent |
| Company `name` | `name` | `name` | `Name` | `name` | `name` of the lead |
| Company `website` | `website`, or else `domain` | `website` | `Website` | the first of `domains` | `url` |
| Company `employees` | `numberofemployees` | `employee_count` | `NumberOfEmployees` | absent | absent |
| Company `industry` | `industry` | absent | `Industry` | absent | absent |
| Company `addresses` | `address` and `address2`, `city`, `state`, `zip`, `country` | `address` | `Billing…`, then `Shipping…` | `primary_location` | `addresses` |
| Deal `name` | `dealname` | `title` | `Name` | `name` | absent |
| Deal `amount`, `currency` | `amount`, `deal_currency_code` | `value`, `currency` | `Amount`, `CurrencyIsoCode` | `value` | `value`, from cents, and `value_currency` |
| Deal `status` | `hs_is_closed_won`, `hs_is_closed` | `status` | `IsWon`, `IsClosed` | absent | `status_type` |
| Deal `stageId`, `pipelineId` | `dealstage`, `pipeline` | `stage_id`, `pipeline_id` | `StageName`, absent | `stage`, absent | `status_id`, `pipeline_id` |
| Deal `closeDate` | `closedate` | `close_time`, or else `expected_close_date` | `CloseDate` | absent | `date_won` |
| Deal `companyId` | `hs_primary_associated_company` | `org_id` | `AccountId` | `associated_company` | `lead_id` |
| Deal `contactId` | absent | `person_id` | absent | absent | `contact_id` |
| Owner `name` | `firstName` and `lastName` | `name` | `Name` | `first_name` and `last_name` | `first_name` and `last_name` |
| Owner `email` | `email` | `email` | `Email` | `email_address` | `email` |
| Owner `active` | not `archived` | `active_flag` | `IsActive` | `access_level` is not `suspended` | absent |
| Stage `name` | `label` | `name` | `MasterLabel` | `title` | `label` |
| Stage `pipelineId` | the `id` of the pipeline it is listed in | `pipeline_id` | absent | absent | `pipeline_id` |
| Stage `order` | `displayOrder` | `order_nr` | `SortOrder` | absent | absent |
| Stage `probability` | `metadata.probability` | `deal_probability`, as a share | `DefaultProbability`, as a share | absent | absent |
| Stage `status` | won at a probability of 1, lost at 0, else open | absent | `IsWon`, `IsClosed` | absent | `type` |
| Stage `active` | not `archived` | not `is_deleted` | `IsActive` | not `is_archived` | absent |
| Note `body` | `hs_note_body` | `content` | `Body` | `content_markdown` | `note_html`, or else `note` |
| Note `contactId`, `companyId`, `dealId` | absent | `person_id`, `org_id`, `deal_id` | `ParentId`, for the one it names | `parent_record_id`, for the one `parent_object` names | `contact_id`, `lead_id`; no deal |
| Task `subject`, `body` | `hs_task_subject`, `hs_task_body` | `subject`, `note` | `Subject`, `Description` | `content_plaintext`, absent | `text`, absent |
| Task `status` | `hs_task_status`: done when `COMPLETED` | `done` | `IsClosed` | `is_completed` | `is_complete` |
| Task `dueDate` | `hs_timestamp` | `due_date` | `ActivityDate` | `deadline_at` | `date` |
| Task `completedAt` | absent | `marked_as_done_time` | `CompletedDateTime` | `completed_at` | absent |
| Task `priority` | `hs_task_priority` | absent | `Priority` | absent | `priority` |
| Task `type` | `hs_task_type` | `type` | `TaskSubtype` | absent | absent |
| Task `contactId`, `companyId`, `dealId` | absent | `person_id`, `org_id`, `deal_id` | `WhoId` when a contact, `AccountId`, `WhatId` when an opportunity | the first person and the first company of `linked_records`; no deal | `contact_id`, `lead_id`; no deal |
| Activity `type` | `call` or `meeting`, by the object | `type` | `meeting` for an event, `call` or `email` by `TaskSubtype` | `meeting`, or `call` for a phone call | `call`, `meeting` or `email`, by `_type` |
| Activity `subject`, `body` | `hs_call_title`, `hs_call_body`, or `hs_meeting_title`, `hs_meeting_body` | `subject`, `note` | `Subject`, `Description` | `title`, `description`; a call has no body | `title` and `note` of a meeting, `subject` and `body_text` of an email, `note` of a call, which has no subject |
| Activity `startAt` | `hs_timestamp` of a call, `hs_meeting_start_time` | `due_date` and `due_time` | `StartDateTime` of an event; `CompletedDateTime`, or else `ActivityDate`, of a logged call or email | `start` of a meeting, `timestamp` of a call | `starts_at` of a meeting, `date_sent` of an email, `activity_at` of a call |
| Activity `endAt` | `hs_meeting_end_time`; absent for a call | the start plus `duration` | `EndDateTime` of an event; absent for a logged call or email | `end` of a meeting, `end_timestamp` of a call | `ends_at` of a meeting; absent for a call and an email |
| Activity `direction` | `hs_call_direction`; absent for a meeting | absent | `CallType`; absent for an event | `direction` of a call; absent for a meeting | `direction` of a call and of an email; absent for a meeting |
| Activity `contactId`, `companyId`, `dealId` | absent | `person_id`, `org_id`, `deal_id` | `WhoId` when a contact, `AccountId`, `WhatId` when an opportunity | the first person, company and deal of `linked_records` | `contact_id`, `lead_id`; no deal |
| `ownerId` | `hubspot_owner_id` | `owner_id`, and for a note `user_id` | `OwnerId` | a deal's `owner`, a task's first assignee, the member who created a note, a meeting or a call; absent for a person and a company | `user_id`, and for a task `assigned_to`; absent for a contact and a lead |
| `createdAt`, `updatedAt` | the record's own `createdAt` and `updatedAt`, beside `properties` | `add_time`, `update_time`, and for an owner `created`, `modified` | `CreatedDate`, `LastModifiedDate` | `created_at`, absent | `date_created`, `date_updated`; absent for a stage |

## Read stored records

`integrations.records` has no provider, so take it from the join:

```ts
const rows = await sql`select s.provider, r.payload from integrations.records r
  join integrations.syncs s on s.connection_id = r.connection_id and s.stream = r.stream
  where s.tenant_id = ${tenantId} and s.owner_id = ${ownerId} and r.stream = 'deals' and r.payload is not null`;
const deals = rows.map(({ provider, payload }) => crmRecord(provider, 'deals', payload));
```

The shape is computed when you read, not stored. A field added to it later is there for records copied before.

## Why a field has no value

`crmGaps(provider, stream, raw, read?)` answers with a reason for every common field of a record that has no value. A field with a value is not in the answer.

```ts
import { crmGaps } from '0-integrations/crm';

crmGaps('pipedrive', 'companies', raw);
// { industry: 'unmapped' }
crmGaps('hubspot', 'deals', raw, ['dealname', 'amount']);
// { status: 'unread', closeDate: 'unread', contactId: 'unmapped', currency: 'unread', ... }
```

| Reason | What it means | In the record |
|---|---|---|
| `unsupported` | The CRM has no place for it, or a record of that kind has none: a meeting has no `direction`. | absent |
| `unmapped` | The CRM has it, in a form the field does not read: an association in HubSpot, the number of an option in Pipedrive. It is in `raw`, or one more request away. | absent |
| `unread` | None of the provider's fields it reads from were read for this record. | `null` or `[]` |
| `empty` | It was read, and the CRM has nothing in it. | `null` or `[]` |

- **`read`** is what tells `unread` from `empty`: the names of the provider's fields that were read. Pass the list you gave the source, `hubspotCrm({ properties })` or `salesforceCrm({ fields })`, or the fields the connection may see. Without it a field that was not read counts as `empty`: a stored record does not say which of its fields were left out.
- **The names in `read`** are compared without regard to case, as Salesforce takes them.
- **A field that reads several of the provider's fields** is `unread` only when none of them was read. A HubSpot deal's `status` reads `hs_is_closed_won` and `hs_is_closed`.
- **The times of a HubSpot record** are beside its properties and always read, so they are never `unread`.
- **Pipedrive's, Attio's and Close's records have every field the source reads,** so leave `read` out for them: a list you pass is taken at its word there too.
- It throws what `crmRecord` throws, for a provider or stream with no shape and for a record with no id.

## Limits to know

- **Five providers by name:** HubSpot, Pipedrive, Salesforce, whose sandboxes are the provider `salesforcesandbox`, Attio and Close: the type `CrmProvider`. Any other needs [a shape of your own](#a-crm-of-your-own). A misspelt name does not compile. One that is only known as text, such as a column of a stored row, throws `crm_unsupported: <provider> <stream>`, as does a stream other than the eight and those of [a customer's own kind](#records-of-a-customers-own-kind).
- **A deleted record** has a null payload, and `crmRecord` throws `crm_record_invalid` for it. Filter on `payload is not null`.
- **Reading only.** Writing a contact or a deal goes through each entry's own operations.
- **HubSpot with a property list:** `hubspotCrm({ properties })` stores only the properties you name, and a common field whose property is not stored reads as empty: [`crmGaps`](#why-a-field-has-no-value) says `unread` for it when you pass that list. A deal's `status` needs `hs_is_closed` and `hs_is_closed_won`.
- **HubSpot's `closeDate`** is the UTC day of `closedate`. An account in a time zone ahead of UTC that closes a deal at its local midnight reads one day earlier.
- **Pipedrive's `industry`** is the number of an option of the account, so the common field is absent. The number is in `raw`.
- **Pipedrive's address** has its street as the route and then the number. One that Pipedrive could not find on the map has only its text, which is then the `street`.
- **A deal's contacts in HubSpot** are associations, not a property, so `contactId` is absent. [`hubspotClient`](hubspot.md) reads associations.
- **Owners are read in full in HubSpot and Pipedrive**, which have no way to ask only for the ones that changed: every hour with the default schedule, in a request or a few. In Salesforce they are read like the other three streams.
- **Stages are read in full in all five:** every hour with the default schedule, in one request for most accounts.
- **A Pipedrive stage has no `status`:** a deal there is won or lost in any stage. A Salesforce stage has no `pipelineId`: the stages are one list for the org.
- **A Salesforce stage's `id`** is its `ApiName`, which is what a deal has as `StageName`. Its 18-character id is `Id` in `raw`.
- **Salesforce notes are the classic ones,** the object `Note`. Notes written in Lightning are another object, `ContentNote`, and are not read. A classic note is on one record, so at most one of `contactId`, `companyId` and `dealId` is set, and a private one is read only when the connected person may see it.
- **Where each CRM keeps its activities:** HubSpot has calls and meetings as objects of their own, read one after the other. Pipedrive has one list, where the types `call`, `meeting` and `email` are activities and every other type is a task. Salesforce has events, which are the meetings, and keeps a logged call or email as a task, which is read as an activity here.
- **HubSpot's logged emails are not read:** they need a scope the entry does not ask for. A HubSpot call has no stated end, so its `endAt` is absent.
- **A Pipedrive activity's day and time of day** are read as UTC, which its reference does not state. One with no time of day starts at midnight UTC and has no end.
- **A logged Salesforce call or email** has no time of its own: it starts when it was saved as done, or else on its day, and has no end. The copies an event has for each person invited are left out.
- **Pipedrive's tasks are its activities that are no call, meeting or email.** Any other type, one the account added too, is a task with its own `type`. An activity turned into a call, a meeting or an email stays a task here until two full passes have missed it. Its `priority` is the number of an option of the account, so the common field is absent.
- **Salesforce's tasks leave out the calls and emails it logs as tasks,** which it tells apart by `TaskSubtype`. A closed task is archived by Salesforce after about a year and is then no longer listed, so it is marked deleted here.
- **HubSpot's `dueDate`** is the UTC day of `hs_timestamp`, as with a deal's `closeDate`. HubSpot's guide names no property for when a task was completed, so `completedAt` is absent.
- **A HubSpot note, task or activity names no record:** what it is on are associations, so the three ids are absent. [`hubspotClient`](hubspot.md) reads associations.
- **An owner who signs in can count as changed:** a Pipedrive user's record has `last_login`, and a Salesforce user's `LastLoginDate`.
- **A Pipedrive owner's and note's times** come with no time zone and are read as UTC, which Pipedrive states for its other lists in that format and not for this one.
- **A HubSpot queue** is an owner with no name. Its `type` in `raw` is `QUEUE`.
- **Attio keeps no time of a record's last change,** so `updatedAt` is absent and every pass reads every list: [what that costs](attio.md#crm-sync). A record that changed is still handed over only once, by its content.
- **An Attio record is stored under its own id:** `raw.id` is the `record_id`, the `note_id` and so on, where Attio's answer has an object with the workspace's id beside it.
- **Attio's `website` is a domain,** such as `lumen.test`, with no scheme. The `country` of an address is a two-letter code, and a phone is in the international form Attio keeps beside what was typed.
- **Attio has no number of employees and no single industry:** a range and a list of categories, each an option of the workspace, are in `raw`. A person and a company have no owner.
- **An Attio deal has no `status`, `closeDate` or `pipelineId`,** and may be with several people, so `contactId` is absent. Its stage does not say whether a deal in it is won or lost, and has no order of its own: the stages come in the order Attio lists them.
- **An Attio task is one text,** read as its `subject`, and is linked to people and companies, not deals. A note is on one record.
- **Attio's activities are its meetings and its phone calls,** both of which Attio marks as beta. Emails are not read: Attio lists them only for records, addresses or a domain that you name. A meeting of whole days starts and ends at midnight UTC of its dates, and a time that states no offset is read in the time zone the meeting names, or not at all when it names none.
- **A Close contact has one name,** which the shape does not split in two, so `firstName` and `lastName` are absent: the name is `name` in `raw`. An opportunity has no name at all.
- **In Close the company is the lead.** A contact, an opportunity, a note, a task and an activity are on a lead, so `companyId` is its id, and none of them names a deal. A lead has no owner, and its size and industry are custom fields where an organisation keeps them.
- **A Close opportunity's `amount`** is its `value`, which Close keeps in cents, in the one currency of the organisation. Its `closeDate` is the day it was won, or the day it is expected to close while it is open.
- **A searched Close lead or contact** has the fields the source asks for: the standard ones and the organisation's custom fields, as `custom.<id>` in `raw`. [The Close guide](close.md) has the rest of what its sync does not read.
- **A Close task with no due day** has no `dueDate`, though Close keeps a `date` on it.
- **A Close task has no time it was done,** which Close keeps on another record, and a user does not say whether the person is still a member: both are absent. A call has no subject and no stated end.
- **Close's emails include drafts and scheduled ones,** which have no `startAt`.
- **No real account has listed its owners, its stages, its notes, its tasks or its activities yet:** they follow each provider's documentation, read 2026-12-28. No real Attio workspace has been read through `attioCrm` at all, and no real Close organisation through `closeCrm`.
- **A connection enabled before `owners`, `stages`, `notes`, `tasks` and `activities` existed** has none of them until you call `enable` for it again.
- **Salesforce** has [its own limits](salesforce.md#limits-to-know): no real org has answered yet, a deal's `currency` is `null` in an org with one currency, and its `stageId` is the stage's `ApiName`.
