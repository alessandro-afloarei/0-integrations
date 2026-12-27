# Pipedrive

`pipedriveCrm()` (`0-integrations/pipedrive`) is a source for [`syncWorker`](sync.md#syncworker), with the streams `contacts`, `companies` and `deals`: Pipedrive's persons, organizations and deals.

```ts
const worker = syncWorker({ app, store, query, sources: [pipedriveCrm()], onChanges });
await worker.enable(connectionId, owner, { streams: ['contacts', 'deals'] });
```

- **One shape:** [`crmRecord`](crm.md) reads these records in the same shape as HubSpot's.
- **Changes:** Between full passes, each stream asks Pipedrive only for what changed (`updated_since`).
- **Deletions:** A record is marked deleted when two full passes in a row do not find it.
- **Arguments:** Each stream takes those of its list, such as `limit`: `enable(connectionId, owner, { args: { contacts: { limit: 500 } } })`. A filter such as `org_id` makes the stream hold only what it lists, and [narrowing it deletes the rest](sync.md#limits-to-know).
- **Pace:** One request every 150 ms. The least Pipedrive allows an API token is 20 requests in 2 seconds, and it answers the next one with a `429`. The three streams of a connection share that interval only when the app's `keys` have `pace`.
- **Sign-in:** The entry signs in with OAuth 2, or with a company domain and an API token: [`signInWith(pipedrive, 'key')`](connect.md#an-entry-with-two-sign-ins). The source works with both.

Every other Pipedrive operation is on the [catalogue entry](../providers/pipedrive.md).

## Fake (`0-integrations/pipedrive/fake`)

`fakePipedrive({ companyDomain, apiToken, persons?, organizations?, deals? })` (or a function that returns it, to change the account between requests) is an account reached with a company domain and an API token. It answers the sign-in check and the three lists the source reads, by id, with `limit`, `cursor` and `updated_since`, and refuses another token with a `401`. Each record needs a numeric `id`, and an `update_time` to be found by `updated_since`. It has no OAuth sign-in.
