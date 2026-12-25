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

- Default scopes read companies, contacts, deals, and owners (`hubspot.scopes.default`).
- `Grant.grantedScopes` mirrors HubSpot's `scopes` array on exchange and refresh (`[]` if empty, `null` if malformed, omitted if absent).
- Identity resolves `hub_id` as `{ id: portalId, name: "Portal <portalId>" }`.
- `reusesGrant: true`: HubSpot can reuse an existing refresh token on re-consent, so failed-identity cleanup does not auto-revoke it. Call `revokeGrant(hubspot, { ...grant, client, fetch })` explicitly when disconnecting.

## Sync

`hubspotCrm()` is a source for `syncWorker` (`0-integrations/sync`), with the streams `contacts`, `companies` and `deals`:

```ts
const worker = syncWorker({ app, store, query, sources: [hubspotCrm()], onChanges });
await worker.enable(connectionId, owner, { streams: ['contacts', 'deals'] });
```

- **Properties:** By default each turn reads the account's property list and asks for every property on it, custom ones too. HubSpot leaves sensitive properties off that list. To store less, name the ones you want: `hubspotCrm({ properties: { contacts: ['email', 'firstname'] } })`. An object you do not name keeps all of its properties.
- **Empty values:** A property that is `null` or `''` is left out of the record, so adding a property to the account does not make every record a changed one.
- **Changes:** Each stream reads only what changed, and a record deleted in HubSpot is found by the next full pass.
- **Pace:** One request every 200 ms per connection, HubSpot's limit of five searches a second. A search body holds 3,000 characters, so an account with many properties takes several searches for each page of 200 records.
- **Scopes:** The default ones are enough, for the property list too.

## Fake (`0-integrations/hubspot/fake`)

`fakeHubSpot({ client, redirectUri, ...portalData })` (or callback form) simulates OAuth consent, single-use codes, refresh, revoke, and portal reads (enforcing the 50-ID history cap). Keep one instance per process across auth and API calls. Supports optional `dealStageHistory`, `dealContacts`, `dealCompanies`, `grantedScopes`, `activities`, and `properties` (the names on the property list; by default those its records have).
