# HubSpot

`hubspotClient` (`0-integrations/hubspot`) reads HubSpot CRM objects, batch records, associations, portal info, stages, owners, deal stage history, and linked activities.

## Client highlights

- **`changedRecords`** — Walks changed objects in ascending ID order (`afterId`) instead of search offsets, avoiding HubSpot's 10,000-result cap.
- **`owners()`** — Returns `{ id, email, name }` for owners with an email (`id` matches `hubspot_owner_id`).
- **`dealCompanies(ids)`** — Returns each deal's primary company (`HUBSPOT_DEFINED` type 5), falling back to the lowest numeric company ID.
- **`dealStageHistory(ids)`** — Returns `Map<string, HubSpotStageRevision[]>` ordered oldest-first (up to HubSpot's 20-revision retention), batched 50 IDs per request.
- **`recordActivities(object, activity, ids, properties)`** / **`activityAssociations(activity, object, ids)`** — Reads linked `emails`, `communications`, `meetings`, `calls`, or `tasks` for `companies`, `contacts`, or `deals` (follows association cursors in batches of 1,000 sources, reads distinct activities in batches of 100). Calls/meetings/tasks/communications require `crm.objects.contacts.read`; emails require `sales-email-read` or `crm.objects.emails.read` + `crm.schemas.emails.read` (not in default scopes).
- **`parseEmailHeaders(hs_email_headers)`** — Parses HubSpot's JSON header string into `{ from, sender, to, cc, bccCount, complete }` (normalizes addresses, preserves `to`/`cc` order with `null` for malformed entries, counts `bcc` without exposing addresses, rejects duplicate JSON keys).

## OAuth 2 connect

Sign in with `startConnect(hubspot, ...)` and `finishConnect(hubspot, ...)`:

- Default scopes read companies, contacts, deals, and owners (`hubspot.scopes.default`). To [write contacts, companies and deals](crm.md#write-a-record), sign people in with `withScopes(hubspot, ['write'])`.
- `Grant.grantedScopes` mirrors HubSpot's `scopes` array on exchange and refresh (`[]` if empty, `null` if malformed, omitted if absent).
- Identity resolves `hub_id` as `{ id: portalId, name: "Portal <portalId>" }`.
- `reusesGrant: true`: HubSpot can reuse an existing refresh token on re-consent, so failed-identity cleanup does not auto-revoke it. Call `revokeGrant(hubspot, { ...grant, client, fetch })` explicitly when disconnecting.

## Sync

`hubspotCrm()` is a source for `syncWorker` (`0-integrations/sync`), with the streams `contacts`, `companies`, `deals`, `notes`, `tasks`, `activities`, `owners` and `stages`:

```ts
const worker = syncWorker({ app, store, query, sources: [hubspotCrm()], onChanges });
await worker.enable(connectionId, owner, { streams: ['contacts', 'deals'] });
```

- **Properties:** By default each turn that finds records reads the account's property list once and asks for every property on it, custom ones too. HubSpot leaves sensitive properties off that list. The default also leaves out `hs_v2_time_in_current_stage`, described as the time spent in a stage so far; `hs_v2_date_entered_current_stage` says the same and stays. To store less, name the ones you want, and you get exactly those: `hubspotCrm({ properties: { contacts: ['email', 'firstname'] } })`. An object you do not name keeps the default. Naming fewer does not make fewer records count as changed: each record keeps its `updatedAt`, which moves with every edit.
- **Arguments:** The streams take none. One that is enabled with `args` asks HubSpot for nothing: each turn fails with `args_unsupported`, which reaches `onError`, and the stream shows `internal_error`. The `enable` call has already started the stream over, with no bookmark and no `freshAsOf`, so call `enable` again without them.
- **Empty values:** A property that is `null` or `''` is left out of the record, so adding a property to the account does not make every record a changed one.
- **Changes:** Between full passes, `contacts`, `companies`, `deals`, `notes`, `tasks` and `activities` read only what changed.
- **Activities:** The calls and then the meetings, each read as the three objects are and stored with the object it is under `object`: `calls` or `meetings`. Name the properties to read under `calls` and `meetings`. The logged emails need a scope the entry does not ask for and are not read.
- **Notes and tasks:** Read as the three objects are, with every property of the object or the ones named under `notes` and `tasks`. A stored note has its text in `hs_note_body`, a task its title in `hs_task_subject`, and neither names a contact, company or deal: those are associations.
- **Owners:** HubSpot has no way to ask only for the owners that changed, so every pass reads them all, a hundred a request: the live ones, then the archived ones, whom a record may still name. With the default schedule that is every hour. An owner is stored as HubSpot sent it, and one missing from two passes in a row is marked deleted.
- **Stages:** One request has every deal pipeline with its stages, so every pass reads them all, every hour with the default schedule. A stage is stored as HubSpot sent it, with its pipeline beside it under `pipeline`, and one missing from a pass is marked deleted. An answer with one stage id in two pipelines is refused: a deal names its stage with one property, so an id is taken to be one of the whole account.
- **Deletions:** A record is marked deleted when two full passes in a row do not find it, so with the default schedule that takes up to about two days. HubSpot says that a new or updated record may take a few moments to appear in its search, so missing from one pass does not prove that a record is gone.
- **Requests:** A page is up to 200 records: one search finds their ids, and a batch read for each 100 of them has their properties. A record deleted between the two is left out. If HubSpot leaves one out without saying that it was not found, the page fails and is read again later.
- **Pace:** One request every 200 ms, for HubSpot's limit of five searches a second. The streams of a connection share that interval only when the app's `keys` have `pace`. Without it each stream paces itself, and together they can exceed the limit. A first sync takes three requests per 200 records, so about 5 minutes per 100,000 records at best. When HubSpot refuses or fails a request, the turn ends, and a later one goes on from the last saved page. At the third failure in a row, unless HubSpot was only down or busy, the pass [starts over](sync.md#when-something-goes-wrong).
- **Scopes:** The default ones are enough, for the property list too. The owners need `crm.objects.owners.read`, which is one of them: a token without it fails that stream only.
- **One shape:** [`crmRecord`](crm.md) reads these records in the same shape as Pipedrive's and Salesforce's.

## Custom objects

`hubspotCrm()` also syncs the [kinds of record an account made itself](crm.md#records-of-a-customers-own-kind), as streams named by their type id: `custom:2-3465404`. They are searched and read as contacts are, with every property.

Only an Enterprise account has them, and HubSpot stops the sign-in of an account that has no access to a scope in `scope`. So ask for theirs as an optional one:

```ts
const app = integrations({ /* ... */ entries: [withScopes(hubspot, ['custom'])] });
```

- **In your HubSpot app,** add `crm.objects.custom.read` as an optional scope. HubSpot refuses the sign-in when the app's settings and the address do not agree on it.
- **An account without custom objects** still connects: HubSpot leaves the scope out.
- **An account that connected before** has to connect again to grant it.
- **An access token** of an app of one account needs the same scope, given in the app's settings.

## Webhooks

With a webhook, a change in HubSpot is stored seconds after it was made. The schedule stays, and reads what a webhook did not say.

HubSpot's webhooks belong to your app, not to each account: every account that installs the app is subscribed to what the app subscribes to. So the worker creates nothing at HubSpot. You set the app's webhooks once, and give the handler the app's client secret and its deliveries to the worker's [`onDelivery`](sync.md#follow-a-providers-webhooks-ondelivery):

```ts
const app = integrations({ /* ... */ baseUrl, webhooks: { secrets: { hubspot: env.HUBSPOT_CLIENT_SECRET }, onDelivery: delivery => worker.onDelivery(delivery) } });
const worker = syncWorker({ app, store, query, sources: [hubspotCrm()] });
```

- **In your HubSpot app:** set the target URL to `<baseUrl>/webhooks/hubspot`, exactly as the handler has it and with no query, and subscribe to the events of the objects you sync.
- **A `baseUrl` with escapes:** before it signs, HubSpot decodes twelve percent-encoded characters in the address (`%3A`, `%2F`, `%3F`, `%40`, `%21`, `%24`, `%27`, `%28`, `%29`, `%2A`, `%2C` and `%3B`). The handler checks the address as it is, so a delivery to a `baseUrl` whose path has one of them is refused. Keep them out of it.
- **Signature:** the handler checks `X-HubSpot-Signature-v3`, which HubSpot makes from the method, the address, the body and the time with the app's client secret, and refuses a delivery that is more than 5 minutes old. The address is taken from the handler's `baseUrl`, whatever host a proxy passes on, with the path and query of the request.
- **Which account:** each event names its account in `portalId`. The worker wakes every connection to that account and no other.
- **Which streams:** an event of a contact wakes `contacts`, of a company `companies`, of a deal `deals`. A generic subscription (`object.*`, which HubSpot marks as beta) wakes by its object type: those three, a note `notes`, a task `tasks`, and a call or a meeting `activities`. A generic change of an association wakes the streams of both its sides. A [custom object](#custom-objects) wakes its own stream by its type id. Other objects wake nothing, and no event wakes `owners` or `stages`.
- **Property changes:** HubSpot sends a property's change only when the app subscribes to that property, one subscription each. A change to another property waits for the schedule.
- **A moment too early:** HubSpot says that a new or updated record may take a few moments to appear in its search, which the streams read by. A woken pass that comes before it finds the record at the next scheduled pass.
- **Deletions:** a deleted record is marked deleted by the full passes, as without a webhook.
- **Repeats:** HubSpot may send an event more than once and says that an event's id is not guaranteed to be unique, so the handler keeps no record of deliveries seen. A repeat wakes the stream again.
- **Not yet proven:** this follows HubSpot's pages on webhooks and on validating requests. No delivery of a real HubSpot app has been verified yet.

## Fake (`0-integrations/hubspot/fake`)

`fakeHubSpot({ client, redirectUri, ...portalData })` (or callback form) simulates OAuth consent, single-use codes, refresh, revoke, and portal reads (enforcing the 50-ID history cap). Keep one instance per process across auth and API calls. Supports optional `dealStageHistory`, `dealContacts`, `dealCompanies`, `grantedScopes`, `activities`, `customObjects` (by type id: `{ name, label, records, properties? }`), and `properties` (the names on the property list; by default those its records have). An owner with `archived: true` is listed only when the request asks for the archived ones, and the owners come a page at a time. The tasks, calls and meetings the source reads are the records of those activities.
