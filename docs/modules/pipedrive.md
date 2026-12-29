# Pipedrive

`pipedriveCrm()` (`0-integrations/pipedrive`) is a source for [`syncWorker`](sync.md#syncworker), with the streams `contacts`, `companies`, `deals`, `notes`, `tasks`, `activities`, `owners` and `stages`: Pipedrive's persons, organizations, deals, notes, activities, users and stages.

```ts
const worker = syncWorker({ app, store, query, sources: [pipedriveCrm()], onChanges });
await worker.enable(connectionId, owner, { streams: ['contacts', 'deals'] });
```

- **One shape:** [`crmRecord`](crm.md) reads these records in the same shape as HubSpot's and Salesforce's.
- **Changes:** Between full passes, `contacts`, `companies`, `deals`, `tasks` and `activities` ask Pipedrive only for what changed (`updated_since`).
- **Tasks:** Pipedrive's activities that are no call, meeting or email, each with its own type in `type`. The list has no filter by type, so every activity is read and those three types are left out. They are the stream `activities`, read from the same list the same way. Both streams take `owner_id`, `deal_id`, `person_id`, `org_id`, `done` and `limit`. With OAuth, the app needs the scope `activities:read`.
- **Owners:** One request has every user of the company, with no way to ask only for the ones that changed, so every pass reads them all: every hour with the default schedule. A user missing from one pass is marked deleted. With OAuth, the app needs the scope `users:read`.
- **Stages:** The stages of every pipeline, read in full on every pass, every hour with the default schedule. A stage is marked deleted when two passes in a row do not find it. The stream takes `pipeline_id` and `limit`.
- **Notes:** Read 500 a request, by position in the order of their ids, and between full passes only the ones that changed (`updated_since`). A note is marked deleted when two full passes in a row do not find it. With OAuth, the app needs one of the scopes `deals:read` and `contacts:read`.
- **Deletions:** A record is marked deleted when two full passes in a row do not find it.
- **Arguments:** `contacts`, `companies`, `deals`, `tasks` and `activities` take those of their list, such as `limit`: `enable(connectionId, owner, { args: { contacts: { limit: 500 } } })`. A filter such as `org_id` makes the stream hold only what it lists, and [narrowing it deletes the rest](sync.md#limits-to-know). `owners` and `notes` take none, and fail each turn with `args_unsupported` if they are given any.
- **Pace:** One request every 150 ms. The least Pipedrive allows an API token is 20 requests in 2 seconds, and it answers the next one with a `429`. The streams of a connection share that interval only when the app's `keys` have `pace`.
- **Sign-in:** The entry signs in with OAuth 2, or with a company domain and an API token: [`signInWith(pipedrive, 'key')`](connect.md#an-entry-with-two-sign-ins). The source works with both.

Every other Pipedrive operation is on the [catalogue entry](../providers/pipedrive.md).

## Webhooks

With a webhook, a change in Pipedrive is stored seconds after it was made. The schedule stays, and reads what a lost webhook missed.

1. Give the handler the HTTP basic auth that Pipedrive will send, as `user:password`, and its deliveries to the worker's [`onDelivery`](sync.md#follow-a-providers-webhooks-ondelivery):

   ```ts
   webhooks: { secrets: { pipedrive: env.PIPEDRIVE_WEBHOOK_AUTH }, onDelivery: delivery => worker.onDelivery(delivery) },
   ```

2. Create one webhook for each connected account, as the user who connected it: in that user's Pipedrive settings, or with the connection's own client.

   ```ts
   const api = await app.open(pipedrive, connectionId, owner);
   await api?.json('/v1/webhooks', { method: 'POST', json: { name: 'Sync', subscription_url: `${baseUrl}/webhooks/pipedrive`, event_action: '*', event_object: '*',
     version: '2.0', http_auth_user: user, http_auth_password: password } });
   ```

- **Whose webhook:** a delivery wakes the connection of the user who owns the webhook, in the company it names. Leave `user_id` out when you create it, so that it is its creator's. One user's webhook does not wake another user's connection to the same company.
- **Which streams:** a person wakes `contacts`, an organization `companies`, a deal `deals`, a stage `stages`, a note `notes`, an activity `tasks` and `activities`, and a user `owners`. Other kinds of record wake nothing, and neither does a webhook of version 1.0.
- **Deletions:** a deleted record is marked deleted by the full passes, as without a webhook.
- **A webhook that fails:** Pipedrive stops one for 30 minutes after 10 failed deliveries and drops the events of that time, and deletes one that had no success for 3 days. Create it again then.
- **OAuth:** the app needs a scope that may create webhooks. Pipedrive's API reference names `admin`, and its page of scopes also `webhooks:full`.

## Fake (`0-integrations/pipedrive/fake`)

`fakePipedrive({ companyDomain, apiToken, persons?, organizations?, deals?, stages?, activities?, notes?, users? })` (or a function that returns it, to change the account between requests) is an account reached with a company domain and an API token. It answers the sign-in check, the five lists the source reads, by id, with `limit`, `cursor` and `updated_since`, the notes by position, with `start`, `limit` and `updated_since`, and the users in one answer, and refuses another token with a `401`. Each record needs a numeric `id`, and an `update_time` to be found by `updated_since`. It has no OAuth sign-in.
