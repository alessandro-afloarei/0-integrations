# HubSpot

`hubspotClient` (`0-integrations/hubspot`) reads HubSpot CRM objects, batch records, associations, portal info, stages, owners, and deal stage history.

## Client highlights

- **`changedRecords`** — Walks changed objects in ascending ID order (`afterId`) instead of search offsets, avoiding HubSpot's 10,000-result cap.
- **`owners()`** — Returns `{ id, email, name }` for owners with an email (`id` matches `hubspot_owner_id`).
- **`dealCompanies(ids)`** — Returns each deal's primary company (`HUBSPOT_DEFINED` type 5), falling back to the lowest numeric company ID.
- **`dealStageHistory(ids)`** — Returns `Map<string, HubSpotStageRevision[]>` ordered oldest-first (up to the 20 revisions HubSpot retains). Batches 50 IDs per request (plain batch reads use 100); a batch failure rejects the whole call.

## Linked activity

`recordActivities(object, activity, ids, properties)` returns a `Map<string, HubSpotActivity[]>` keyed by company, contact, or deal ID. Pass `companies`, `contacts` or `deals` and one of [`emails`](https://developers.hubspot.com/docs/api-reference/latest/crm/activities/emails/guide), [`communications`](https://developers.hubspot.com/docs/api-reference/latest/crm/objects/communications/guide), [`meetings`](https://developers.hubspot.com/docs/api-reference/latest/crm/activities/meetings/guide), [`calls`](https://developers.hubspot.com/docs/api-reference/latest/crm/activities/calls/guide) or [`tasks`](https://developers.hubspot.com/docs/api-reference/latest/crm/activities/tasks/guide).

```ts
const calls = await api.recordActivities('companies', 'calls', companyIds, [
  'hs_timestamp', 'hs_call_direction', 'hs_call_status',
]);
```

Each activity includes `id`, `createdAt`, `updatedAt` and only the requested properties HubSpot supplied. Request `hs_timestamp` or the activity's specific time fields to get the event time. Missing properties stay absent and nulls stay null.

The client follows [association cursors](https://developers.hubspot.com/docs/api-reference/latest/crm/associations/associate-records/batch/get-associations) per source ID, in batches of up to 1,000 sources. It reads distinct activities in batches of 100 and returns each activity once per linked source. An unassociated source maps to an empty array. A failed batch or missing activity rejects the call.

Grant read access to the source object. The calls, meetings, tasks and communications guides list `crm.objects.contacts.read` for reads. For emails, HubSpot requires `sales-email-read` for account-level access or a service key, or both `crm.objects.emails.read` and `crm.schemas.emails.read` for user-level access. The default scopes exclude those email permissions.

## OAuth 2 connect

Sign in with `startConnect(hubspot, ...)` and `finishConnect(hubspot, ...)` using `0-integrations/catalogue/hubspot`:

- Default scopes read companies, contacts, deals, and owners (`hubspot.scopes.default`).
- Identity resolves `hub_id` from the token response (falling back to account-info) as `{ id: portalId, name: "Portal <portalId>" }`.
- `reusesGrant: true`: HubSpot can return an existing refresh token on re-consent, so failed-identity cleanup does not auto-revoke it. Call `revokeGrant(hubspot, { ...grant, client, fetch })` to revoke a refresh token explicitly.

## Fake (`0-integrations/hubspot/fake`)

`fakeHubSpot({ client, redirectUri, ...portalData })` (or `fakeHubSpot(() => data)`) simulates OAuth consent, one-use codes, refresh, revoke, and portal reads (enforcing the 50-ID history batch cap):

```ts
import { hubspot } from '0-integrations/catalogue/hubspot';
import { startConnect, finishConnect } from '0-integrations/connect';
import { fakeHubSpot } from '0-integrations/hubspot/fake';
import { fakeFetch } from '0-integrations/testing';

const redirectUri = 'https://app.test/api/integrations/hubspot/callback';
const http = fakeFetch(fakeHubSpot({ ...portalData, client, redirectUri }));
const { url, codeVerifier } = await startConnect(hubspot, { clientId: client.clientId, redirectUri, state });
const consent = await http.fetch(url, { redirect: 'manual' });
const back = new URL(consent.headers.get('location') ?? '');
if (back.searchParams.get('state') !== state) throw new Error('state_mismatch');
const code = back.searchParams.get('code');
if (!code) throw new Error('missing_code');
const connected = await finishConnect(hubspot, {
  client, code, redirectUri, codeVerifier, fetch: http.fetch, onRevokeFailed,
});
```

Keep **one `fakeHubSpot` instance per process** across authorize, exchange, refresh, and revoke (grant and revocation state is process-local). Optional fixture maps include `dealStageHistory`, `dealContacts`, and `dealCompanies`.

Use `activities` to supply rows and their explicit links, for example `{ calls: { records: callRows, associations: { companies: { '10': ['101', '102'] } } } }`.
