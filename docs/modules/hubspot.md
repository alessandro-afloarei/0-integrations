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

`activityAssociations(activity, object, ids)` reads links in the other direction. It returns a `Map<string, string[]>` keyed by activity ID, with each linked record ID once. It does not fetch the records.

```ts
const companiesByCall = await api.activityAssociations('calls', 'companies', callIds);
```

Both methods follow [association cursors](https://developers.hubspot.com/docs/api-reference/latest/crm/associations/associate-records/batch/get-associations) per source ID, in batches of up to 1,000 sources. Each unassociated source maps to an empty array. A partial batch, missing continuation or repeated cursor rejects the call. `recordActivities` reads distinct activities in batches of 100, returns each once per linked record and rejects a missing activity.

Grant read access to the source object. The calls, meetings, tasks and communications guides list `crm.objects.contacts.read` for reads. For emails, HubSpot requires `sales-email-read` for account-level access or a service key, or both `crm.objects.emails.read` and `crm.schemas.emails.read` for user-level access. The default scopes exclude those email permissions.

## Email headers

Request `hs_email_headers` when reading `emails`. Pass the [JSON property](https://developers.hubspot.com/docs/api-reference/latest/crm/activities/emails/guide) to `parseEmailHeaders` from `0-integrations/hubspot`.

```ts
const { from, sender, to, cc, bccCount, complete } = parseEmailHeaders(email.properties.hs_email_headers);
```

- `from` and the optional `sender` are normalized lowercase addresses or `null`. The reader accepts a bare address or a single address in angle brackets after a display name.
- `to` and `cc` preserve order and duplicates. A malformed address keeps a `null` slot. An empty list returns `[]`, and a missing or malformed list returns `null`.
- `bccCount` counts all blind-copy entries, including malformed entries. An empty list gives `0` and a missing or malformed list gives `null`. Blind addresses never appear in the result.
- `complete` means the property has a valid author and all three lists with valid addresses. A supplied sender must match the author. A group can be complete. Check the list lengths and blind-copy count separately for the number of recipients.
- Repeated fields in the same JSON object make the header ambiguous. As with invalid JSON, the reader returns `complete: false` and all participant fields are `null`.

## OAuth 2 connect

Sign in with `startConnect(hubspot, ...)` and `finishConnect(hubspot, ...)` using `0-integrations/catalogue/hubspot`:

- Default scopes read companies, contacts, deals, and owners (`hubspot.scopes.default`).
- On code exchange and refresh, `Grant.grantedScopes` reflects HubSpot's [`scopes` array](https://developers.hubspot.com/docs/apps/developer-platform/build-apps/authentication/oauth/oauth-quickstart-guide). An empty array means HubSpot reported no granted scopes. A malformed value returns `null`. If HubSpot omits the field, the grant omits it too. Read the grant from `finishConnect`'s `secret`, `exchangeCode`'s `grant` or the result of `refreshGrant`.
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

Set `grantedScopes` in the fixture to report scopes on a token response. Use `null` to simulate malformed scope data. The callback form reads it again on refresh.

Use `activities` to supply rows and their explicit links, for example `{ calls: { records: callRows, associations: { companies: { '10': ['101', '102'] } } } }`. The fake uses those same links for `recordActivities` and `activityAssociations`.
