# Salesforce

`salesforceCrm()` (`0-integrations/salesforce`) is a source for [`syncWorker`](sync.md#syncworker), with the streams `contacts`, `companies`, `deals`, `notes`, `tasks`, `activities`, `owners` and `stages`: Salesforce's contacts, accounts, opportunities, classic notes, tasks, events and logged calls and emails, users and opportunity stages.

```ts
const worker = syncWorker({ app, store, query, sources: [salesforceCrm()], onChanges });
await worker.enable(connectionId, owner, { streams: ['contacts', 'deals'] });
```

- **One shape:** [`crmRecord`](crm.md) reads these records in the same shape as HubSpot's and Pipedrive's.
- **Custom objects:** The [objects an org made itself](crm.md#records-of-a-customers-own-kind) are streams named by their API name, `custom:Invoice__c`, and are read as contacts are, with every field. They need no other scope.
- **Fields:** Every field of the org, custom ones too, 200 records a request. `salesforceCrm({ fields: { contacts: ['FirstName', 'LastName', 'Email'] } })` reads only the fields you name, up to 2,000 records a request, and so uses fewer of the org's API requests.
- **A stored record** is the one Salesforce sent, with its id also under `id`, without `attributes` and without the fields that are empty.
- **Changes:** Between full passes, each stream but `stages` asks Salesforce only for what changed (`SystemModstamp`).
- **Stages:** The org's opportunity stages, a short list read in full on every pass, every hour with the default schedule. A stage is stored under its `ApiName`, which is what an opportunity has as `StageName`, so a deal's `stageId` is a stage's `id`. With named fields, `ApiName` is always read.
- **Deletions:** A record is marked deleted when two full passes in a row do not find it. One in the recycle bin is not found.
- **Arguments:** The streams take none. One that is enabled with `args` asks Salesforce for nothing: each turn fails with `args_unsupported`, which reaches `onError`, and the stream shows `internal_error`. The `enable` call has already started the stream over, with no bookmark and no `freshAsOf`, so call `enable` again without them.
- **Requests:** Salesforce sets no pace per second. It counts an org's API requests over 24 hours: 15,000 in a Developer Edition org, 100,000 plus an amount per licence in Enterprise Edition. When they are used up it answers `REQUEST_LIMIT_EXCEEDED`, which the client reports as `rate_limited`. A pass that finds nothing costs one request per stream.
- **Sign-in:** OAuth 2 with PKCE at `login.salesforce.com`, with the scopes `api` and `refresh_token`. You register the app as an external client app in an org of your own. The answer names the address of the person's org, and requests go there, to a host under `salesforce.com` only. An access token states no lifetime, so it is renewed when Salesforce refuses it.
- **Sandboxes:** A sandbox signs in at `test.salesforce.com`, so it has an entry of its own, [`salesforcesandbox`](../providers/salesforcesandbox.md), with the same operations. `salesforceCrm({ sandbox: true })` is its source, and `crmRecord` reads its records under the provider `salesforcesandbox`. Give the handler both entries to let a customer connect either.

Every other Salesforce operation is on the [catalogue entry](../providers/salesforce.md): `query` for any SOQL, the list and the description of the org's objects, a record of any object by id, and creating and updating contacts, accounts and opportunities.

## Limits to know

- **Not run against a real org yet.** The entry, the source and the common shape follow Salesforce's documentation, read 2026-12-28.
- **No webhook wakes the sync.** Salesforce has no call that registers an address for record changes. It publishes them as Change Data Capture events, which an app pulls over a stream of its own (the Pub/Sub API, which is gRPC, or the older CometD), and the library reads neither. A change in Salesforce is stored at the next scheduled pass, or when you call [`syncNow`](sync.md#run-a-stream-now-syncnow).
- **Named fields are plain names:** `Email` or `Tier__c`, not `Owner.Name`. The names travel in the address of the request, which Salesforce limits to 16,384 bytes together with the headers.
- **A deal's `currency`** is `null` in an org with one currency, which has no `CurrencyIsoCode`.
- **A deal's `stageId`** is the stage's `ApiName`, `pipelineId` is absent, and so is `contactId`: an opportunity's contacts are roles in a list of their own.
- **A deal's `status`** needs `IsClosed` and `IsWon` when you name the fields, and an owner's `active` needs `IsActive`.
- **Notes are the classic ones,** the object `Note`. Notes written in Lightning are `ContentNote`, whose text is a file of its own for each note, and are not read. A private note is read only when the connected person owns it or may see all data.
- **Tasks leave out the calls and emails that Salesforce logs as tasks,** whose `TaskSubtype` is `Call`, `Email` or `ListEmail`. Salesforce archives a closed task after about a year, and a plain query no longer lists it, so it is then marked deleted. A task's `status` needs `IsClosed` when you name the fields.
- **Activities are two objects,** read one after the other: the events, without the copies an event has for each person invited, and then the calls and emails Salesforce logs as tasks. The stream takes no named fields, since the two do not have the same ones: `fields: { activities }` throws `fields_invalid`. Salesforce archives an event about a year after it ended, and it is then marked deleted.
- **Owners are every user of the org,** also one of a portal or of Chatter only: `UserType` in `raw` tells them apart. Salesforce never deletes a user, it makes one inactive.

## Fake (`0-integrations/salesforce/fake`)

`fakeSalesforce({ domain, token, batch?, Contact?, Account?, Opportunity?, User?, OpportunityStage?, Note?, Task?, Event?, Invoice__c?, … })` (or a function that returns it, to change the org between requests) is an org at `https://<domain>.my.salesforce.com` reached with an access token. It answers who is signed in and the queries the source sends, by id, with their fields, `SystemModstamp >=`, `Id >` and `LIMIT`, and refuses another token with a `401`. `batch` is the most rows of one answer: the rest of a query is at its `nextRecordsUrl`. Each record needs an `Id` of 18 letters and digits, and a `SystemModstamp` to be found by a changes pass. It has no OAuth sign-in: [`fakeProvider`](testing.md) answers that for the entry.
