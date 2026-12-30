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

Give the handler the HTTP basic auth that Pipedrive will send, as `user:password`, and its deliveries to the worker's [`onDelivery`](sync.md#follow-a-providers-webhooks-ondelivery). Give the worker the same address and secrets, and it creates the webhook at Pipedrive itself:

```ts
const hooks = { pipedrive: env.PIPEDRIVE_WEBHOOK_AUTH };
const app = integrations({ /* ... */ baseUrl, webhooks: { secrets: hooks, onDelivery: delivery => worker.onDelivery(delivery) } });
const worker = syncWorker({ app, store, query, sources: [pipedriveCrm()], webhooks: { baseUrl, secrets: hooks } });
```

- **One webhook per account:** before each full pass, the worker looks for the account's webhook to the handler and creates it when it is not there: one webhook for every event, of version 2.0, named `0-integrations`. Two passes that create one at the same moment leave one.
- **A password of its own:** Pipedrive shows a webhook's password to the account it is in. So the worker gives each account a password made for it from your secret, and the handler lets that one in only for deliveries that name that account: a customer who reads it cannot send your app a delivery about another customer. Your secret itself is let in for every account, so do not create a webhook with it by hand in a customer's account.
- **Kept right:** a webhook to the handler's address that has another user or password, only some events, or version 1.0, or that was made for another user of the company, is deleted and a new one created. A user who has all 40 webhooks taken keeps the place. So is one you created by hand with your secret itself. After you change the secret, each account's webhook is replaced before its next full pass: within the hour with the default schedule. With several secrets, the first is the one Pipedrive is given.
- **Taken back:** [`remove`](sync.md#operating-it) erases the records and then deletes the webhook, once no other connection to the same Pipedrive user is synced: they are woken by the same webhook. Call it before `disconnect`: with an API token, a webhook left behind keeps sending.
- **Refused:** when Pipedrive refuses to list or create the webhook, as for an OAuth app without the scope, the error goes to `onError` before each full pass and the stream is read on its schedule.
- **Whose webhook:** a delivery wakes the connection of the user who owns the webhook, in the company it names. One user's webhook does not wake another user's connection to the same company, so each connection has its own.
- **Which streams:** a person wakes `contacts`, an organization `companies`, a deal `deals`, a stage `stages`, a note `notes`, an activity `tasks` and `activities`, and a user `owners`. Other kinds of record wake nothing, and neither does a webhook of version 1.0.
- **Deletions:** a deleted record is marked deleted by the full passes, as without a webhook.
- **A webhook that fails:** Pipedrive stops one for 30 minutes after 10 failed deliveries and drops the events of that time, and deletes one that had no success for 3 days. The worker creates it again before the next full pass.
- **OAuth:** the app needs a scope that may create webhooks. Pipedrive's API reference names `admin`, and its page of scopes also `webhooks:full`.

## Fake (`0-integrations/pipedrive/fake`)

`fakePipedrive({ companyDomain, apiToken, persons?, organizations?, deals?, stages?, activities?, notes?, users?, webhooks? })` (or a function that returns it, to change the account between requests) is an account reached with a company domain and an API token. It answers the sign-in check, the five lists the source reads, by id, with `limit`, `cursor` and `updated_since`, the notes by position, with `start`, `limit` and `updated_since`, and the users in one answer, and refuses another token with a `401`. Each record needs a numeric `id`, and an `update_time` to be found by `updated_since`. It has no OAuth sign-in.
