# Changelog

> [!NOTE]
> Release history, newest first, with upgrade notes for breaking changes.

## Unreleased

- **Screens for your own team, to look after every customer's connections.** `<Operations>` in `0-integrations/react-operations` shows what is broken and who has to act, finds a connection and how fresh its synced streams are, lets a held
  deletion through, and shows who did what. `operationsHandler` in `0-integrations/operations` answers it, for the people your app names. See the [guide](docs/modules/operations.md).
- **Events say whose they are wherever that is known:** `token.*`, `revoke.failed` and `sync.*` have the `ownerId`, and the `webhook.*` events of a connection's own address its `tenantId` and `ownerId`.
- **Export or erase all the library has of a person or a customer, in one call.** `personalData` in `0-integrations/personal-data` gives back sign-ins and deletes connections, synced records, problems, audit entries and waiting
  events. See the [guide](docs/modules/personal-data.md).
- **The key that protects every secret can stay in AWS KMS.** `awsKms` in `0-integrations/aws-kms` is a `keySource` that has KMS wrap and unwrap each tenant's key, so that your app never holds the key. `remoteKeys` does the same for another
  KMS with two functions of yours, and an app can move there while it runs. See the [guide](docs/modules/vault.md#keep-the-key-in-a-kms).
- **Each tenant's own key is changed when it grows old.** `app.rotateTenantKeys({ onError })`, run once a day, makes a new one after 90 days and seals the tenant's secrets with it, with no interruption. A store of your own needs
  `connections.reseal`, and has to keep two more fields of a tenant key. See the [guide](docs/modules/vault.md#change-the-tenants-keys).
- **A webhook address for each connection, with its own secret.** `app.webhook(connectionId, owner)` gives both, so that no customer can sign a delivery about another. `onDelivery` is told whose address a delivery came to, in `connection`, and
  the sync worker reads what changed for that connection only. `webhooks.secrets` is optional now. See the [guide](docs/modules/handler.md#a-webhook-address-for-each-connection). It needs the new [postgres-011.sql](src/postgres-011.sql).
- **Sign-ins that nobody uses stay alive.** `app.keepAlive({ onError })`, run once a day, renews every OAuth sign-in that was not renewed for a week, before the provider ends it, and asks whether each key is still accepted. What has
  ended is marked for the customer. `app.allConnections()` goes through every customer's connections. A store of your own needs `connections.all` for both. See the [guide](docs/modules/handler.md#every-customers-connections).
- **Who connected, read, changed or deleted what.** `auditTrail` in `0-integrations/audit` keeps it for a customer's security review: each change at once, and reads counted by the minute, never with what was read. Say who is calling
  with `app.open(entry, id, owner, { actor })`. See the [guide](docs/modules/audit.md). It needs the new [postgres-010.sql](src/postgres-010.sql).
- **`connection.disconnected` says who removed it,** in `actor`, and whether the provider reported it, in `deauthorized`.
- **What is broken right now, and who has to act.** `problemList` in `0-integrations/problems` keeps one problem for each cause and connection: a sign-in that ended, access the customer has to give, an outage, a held deletion. It closes by
  itself once it is over, and your app is told when one opens and when it ends. See the [guide](docs/modules/problems.md). It needs the new [postgres-009.sql](src/postgres-009.sql).
- **A synced stream that is refused with a `403` has the reason `access_denied`,** where it had `provider_error`. To upgrade: apply [postgres-009.sql](src/postgres-009.sql) before you run a worker of this version, and look for the
  new reason where your code compares `reason`.
- **Every call to a provider can be seen, with each of its tries.** `integrations` and `client` take `onCall`, told of each call once it has ended: whose connection it was, the operation, each request it took, how each was
  answered and how long it took, and never what was sent or answered. `callSpans` in `0-integrations/opentelemetry` puts them in your traces. See the [guide](docs/modules/opentelemetry.md).
- **Assistants that register themselves can sign people in, and each caller can send only so many requests.** `mcpAuthServer` takes `registration`, the addresses such an assistant may send a person back to, and `caller`,
  who a request comes from, for a limit of ten a second. Both are off until you set them. See the [guide](docs/modules/mcp-auth-server.md#assistants-that-register-themselves).
- **A person can end an assistant's sign-in, and the page that asks them is in your look and their language.** `mcpAuthServer` has `signOut(subject, client)`, which takes effect at the assistant's next request, a `/revoke`
  address for assistants that give their sign-in back, and a `page` option for CSS and words. Assistants that are signed in stay so. `authorize` now reads your key store once for each request, and rejects when it fails: answer `503` then.
  See the [guide](docs/modules/mcp-auth-server.md#ending-a-sign-in).
- **Lists of the tools a customer, a person or an assistant may use.** `allowedTools(tools, ...lists)` keeps the tools that every list has, by name or as `hubspot_*`. One that is off is neither listed nor run. Your app
  keeps the lists. See the [tools guide](docs/modules/tools.md#lists-of-what-is-allowed).
- **Values an assistant never reads.** `hideValues` in `0-integrations/hidden-values` keeps the fields you name, and card numbers, IBANs, email addresses or patterns of your own, out of a tool's results,
  and refuses a call that has them. Where it cannot tell which value is meant, it holds the whole result back. See the [guide](docs/modules/hidden-values.md).
- **A person says yes before an assistant's risky call runs.** `toolApprovals` in `0-integrations/approvals` guards the tools you give an assistant: a write or a deletion is kept, the person reads it on a
  page of your app, and their yes lets exactly that call through once. Other arguments are asked about again. See the [approvals guide](docs/modules/approvals.md).
- **An assistant sends a person to connect what is missing.** `agentTools(entry, api, { connectUrl })` takes the page of your app where a person connects a provider. A call without a connection, or with a sign-in
  the provider no longer accepts, then throws `ConnectRequired` with that link, and `mcpHandler` tells the assistant to pass it on and to call again afterwards. The tools are the same before there is a
  connection: give `null` in place of the client. See the [tools guide](docs/modules/tools.md#a-sign-in-that-is-missing).
- **`disconnect()` no longer answers `false` for a connection that is still there.** When a token refresh or a reconnect saves a new grant while it runs, it now throws
  `ConnectionChanged`, from `0-integrations/errors`; `false` means only that this owner has no such connection. Before, an app that took `false` for "gone" could
  tell a person so while the account was connected, or delete a user and leave the new grant unrevoked. Catch it and call `disconnect` again. The HTTP route
  still answers `409 connection_changed`. For a connection whose secret the store no longer has, it throws `SecretUnavailable`, as `open()` does.
- **`0-integrations/mcp` accepts `@modelcontextprotocol/server` from 2.0.0 on**, not only from 2.6.0. npm refused to install the library in an app with an
  older 2.x, although the peer is optional.
- **The guides say how to bound a call a person waits on** ([`client`](docs/modules/client.md#calls-a-person-waits-on)), and that listing connections, `open()` and
  `disconnect()` fail without [postgres-003.sql](src/postgres-003.sql).
- **A customer's own CRM fields, under the names your app gives them.** `crmRecord` takes a fourth argument, `{ tier: 'Tier__c' }`, and answers with their values in
  `custom`. Keep one list per customer or per connection: it is read with the record, so a change needs no new sync. See the
  [CRM guide](docs/modules/crm.md#a-customers-own-fields).
- **The fields a customer's CRM account has.** `crmFields(provider, stream, client)` lists them for contacts, companies and deals, with what the account calls
  each, its options, and the path `crmRecord` takes, so that a customer can choose from a list.
- **`closeCrm` reads the custom fields that several kinds of record share.** It asked Close for a lead's or a contact's own custom fields only, so a shared one was
  missing from the stored record. Leads and contacts with a value in one are handed over once as changed, with the next full pass.
- **A burst of writes survives a rate limit.** Where an entry declares retries, a write is sent again after a `429`, or a rate limit the entry declares on another `4xx`: the provider
  said that it did not do it. Before, only reads were, and the app had to. It is still never repeated after a timeout, a lost connection, a redirect or a `5xx`.
  To upgrade: a write that must be sent once whatever is answered takes `{ retry: { limit: 0 } }`.
- **A misspelt argument is refused.** An argument the operation does not declare throws `param_unknown: <name>`, before anything is sent. Before, it was left out in silence: a misspelt
  filter read the whole account, and a misspelt field was missing from the record. Agents get the code too, and can correct themselves. To upgrade: send a field that the entry leaves
  out with [`extra`](docs/modules/client.md#custom-fields), and look at the `args` you gave to `enable`: a synced stream with one its list does not have stops, and keeps what it stored.
- **A form that knows what each account requires.** `crmForm(provider, 'contacts', client)` lists the fields for a new contact, company or deal in one customer's CRM, with the account's own labels, options
  and required fields, by the names `crmCreate` takes. See the [CRM guide](docs/modules/crm.md#a-form-for-a-new-record).
- **Contacts, companies and deals are written in the common shape.** `crmCreate(provider, 'contacts', client, { firstName, emails })` and `crmUpdate` take the fields `crmRecord` reads, for HubSpot,
  Salesforce, Pipedrive, Attio and Close, and a customer's own fields by their path. What a CRM cannot keep is refused by its name before anything is sent. HubSpot has a scope set `write` for it. See the
  [CRM guide](docs/modules/crm.md#write-a-record).
- **Retries of your own.** `retry: { limit, maxWaitMs }` on a client, on `app.open` or on one call says how often it is sent again and how long it may wait. See the
  [client guide](docs/modules/client.md#retries-of-your-own).
- **A write that is made once, however often it is sent.** A write to a provider that knows a repeat by a key takes `{ idempotencyKey: 'order-7' }`: 29 writes of 20 providers, among
  them Stripe, Xero, Zendesk, PayPal, Square and Resend, each sent the provider's own way. With a key, the client sends a write whose answer was lost again by itself. Where the provider
  has none, the option throws `idempotency_key_unsupported`. Entries of your own declare it with `once`. See the [client guide](docs/modules/client.md#a-write-that-is-made-once).
- **A failed write says whether it may have been made.** `ProviderHttpError` has `outcome`: `not_sent`, `refused`, or `unknown` for a timeout, a lost connection, a `5xx` or an answer that
  cannot be read. It has the provider's `requestId` too. `mcpHandler` tells an assistant when a write may have been done. See the [guide](docs/modules/errors.md#was-it-done).
- **A skipped record says which field was wrong.** A list takes `onMisread`, and a page of `walk` and of `sync` has `misread`: the record's id, the path of the field, what was declared and the
  kind of what came, never the value. With `lenient: true` a record whose trouble is only in optional fields is kept without them. A call that answers with one object
  and throws `invalid_response` names the field in `detail`, which was `null`. See the [client guide](docs/modules/client.md#records-that-are-not-as-declared).
- **The kinds of record a customer made itself, in HubSpot and Salesforce.** `crmObjects(provider, client)` lists them, such as Cars or Invoices, and `enable` syncs one by its
  stream, `custom:2-3465404` or `custom:Invoice__c`, with every field and only what changed between full passes. `crmFields` lists their fields and `crmRecord` reads them. For
  HubSpot, ask for the scope with `withScopes(hubspot, ['custom'])`: it is sent as an optional one, so an account that has no custom objects still connects. See the
  [CRM guide](docs/modules/crm.md#records-of-a-customers-own-kind).
- **A CRM of your own in the common shape.** `crmRecord` and `crmGaps` take a `CrmShape` in place of the provider's name: write how the records of a CRM you added with
  `defineProvider` read, and its contacts, companies and deals come out as HubSpot's do. See the [CRM guide](docs/modules/crm.md#a-crm-of-your-own).
- **A misspelt name in the sync or in the CRM shape no longer compiles.** The operation and `args` of `catalogueSource`, the streams given to `enable`, `syncNow`, `restart` and
  `confirmDeletions`, and the provider given to `crmRecord`, `crmGaps` and `crmFields` are checked by the compiler, and `onChanges` is told which `provider` and
  `stream` it can get. Before, each failed as the app ran, and a misspelt filter in `args` of `catalogueSource` was left out in silence. A name typed as `string` compiles as before, and so does a call with type arguments of its own, such as `crmRecord<'contacts'>(…)`.
  To upgrade: a new compile error here names something that failed or did nothing. `hubspotCrm().streams[name]` and the same on the other ready sources now need a `name` typed as
  `CrmStream`.
- **Fields and kinds of record that a customer switches off never reach your database.** `enable` takes `omit`, such as `{ contacts: ['phone'] }`: the worker takes those fields
  out of each record before it stores it or hands it over. Switched off later, they are erased from the stored records too. `remove` takes a list of streams, to erase one
  kind of record and go on with the others. It needs the new [postgres-008.sql](src/postgres-008.sql), which adds a column to `integrations.syncs`: apply it before
  you deploy this version, since `enable` fails without it. See the [sync guide](docs/modules/sync.md#switch-off-fields-and-kinds-of-record).
- **Events sent out to your own services.** `eventOutbox`, in the new `0-integrations/events`, keeps the events of the handler and of the sync worker in
  Postgres and sends each to the addresses you name, signed as Standard Webhooks, until the receiver answers 2xx: after 5 seconds, then at growing waits up
  to 4 hours apart, for a day. Give its `add` as `onEvent`, and call `run` or `tick`. An event that is given up stays in its table and goes to `onError`.
  It needs the new [postgres-007.sql](src/postgres-007.sql), which adds `integrations.outbox`. See the [events guide](docs/modules/events.md).
- **Eight more lists read only what changed.** They declare [`since`](docs/modules/client.md#a-list-that-reads-only-what-changed), so a walk that resumes from a
  finished one, and the sync worker between full passes, asks only for what changed: Asana `tasks.list` (`modified_since`), Loyverse `items.list`,
  `receipts.list`, `customers.list` and `inventoryLevels.list` (`updated_at_min`), Paddle `transactions.list` (`updated_at[GTE]`), Square `payments.list`
  (`updated_at_begin_time`) and 7shifts `shifts.list` (`modified_since`). Each follows the provider's reference: none has been read on a real account yet.
  A finished walk of one of them now hands back a `next` that holds the time to read from, where it handed back `null`: tell the end of a walk by `done`.
  The parameter is new on all but the 7shifts list.
- **A list's change filter can take a Unix time or a day.** An operation's `since` may declare a `unit` of `'epochSeconds'`, `'epochMs'` or `'date'`, and the walk
  writes the time it reads from in that form. Eight more lists read only what changed with it: Chargebee `customers.list`, `invoices.list`,
  `transactions.list`, `subscriptions.list` and `items.list` (`updated_at[after]`, Unix seconds), Lever `opportunities.list` (`updated_at_start`, Unix
  milliseconds), Factorial `employees.list` (`updated_at_gteq`, a day) and 7shifts `users.list` (`modified_since`, a day). A day is sent 12 hours early, so
  such a list reads again what changed in up to 50 hours before, depending on the account's time zone. Each follows the provider's reference: none has been read on a real account yet.
- **A list's change filter can sit inside a larger one.** An operation's `since` may declare a `value`, a text or an object with `{since}` where the time goes, and
  its parameter may be a GraphQL variable or one sent on the first page only. Twenty more lists read only what changed with it: Zuora `accounts.list`,
  `invoices.list`, `payments.list`, `subscriptions.list` and `products.list` (`filter[]`), Bill `customers.list`, `invoices.list`, `bills.list`, `items.list` and
  `chartOfAccounts.list` (`filters`), Shopify `products.list`, `orders.list` and `customers.list` (`query`), Saleor `products.list`, `orders.list` and
  `customers.list` (`filter`), Plain `threads.list` and `customers.list` (`filters`), Square `orders.search` (`query`) and Wix `orders.search` (`search`). Square
  `inventoryCounts.list` does too, with a plain `updated_after`. Each follows the provider's reference: none has been read on a real account yet.
  A finished walk of one of them now hands back a `next`, as above. With a filter of your own in the same place, as Bill's `filters`, the list is still read in full
  and ends with `null`; in the sync worker, give such a stream an `every`, since the default for these lists is now five minutes instead of an hour.
  As with the eight above, a finished walk of one of them now hands back a `next` that holds the time to read from. See
  [the client guide](docs/modules/client.md#a-list-that-reads-only-what-changed).
- **HubSpot's webhooks wake the sync.** The HubSpot entry declares how HubSpot signs a webhook (`X-HubSpot-Signature-v3`, with the app's client secret
  as `webhooks.secrets.hubspot`), and `hubspotCrm()` has `wakes`: a delivery wakes the streams of the objects its events are about, for every connection to
  the account each event names. HubSpot's webhooks belong to your app, so you set them there once, with `<baseUrl>/webhooks/hubspot` as the target URL, and
  the worker creates none. It follows HubSpot's pages: no delivery of a real app has been verified yet. See the [HubSpot guide](docs/modules/hubspot.md#webhooks).
- **Fixed: during an upgrade from before 0.18.0, a late deauthorization notice could remove a newer sign-in.** [postgres-003.sql](src/postgres-003.sql) gave
  `authorized_at` a default. With the file applied and the old code still running, a person who removed the app at Zoom, the one entry with such a notice,
  and signed in again kept the time of the first sign-in, so new code that then handled the notice removed the new grant. The file sets no default now, and
  applied again it removes the one it set: do so if you applied it from 0.18.0 to 0.21.0 and older code still runs. An app that already runs 0.18.0 or
  later everywhere has nothing to do. The file cannot cover everything while the old code still
  writes. A row whose `authorized_at` is already filled, by the old default or by a write of the new code, keeps it when the old code replaces its grant,
  and a grant the old code replaces inside a long transaction is dated to the start of that transaction. Applying the file again repairs neither, so keep
  the time with both versions running short.
- **A customer's custom fields survive a typed call, both ways.** `rawOf(record)`, from `0-integrations/client`, gives the whole object the provider sent for a
  typed record, one of a list or an object inside it; before, only a page of `walk` or a sync had it. The `extra` option of a create or an update sends fields the
  entry does not declare beside the typed ones: `api.contacts.create({ name }, { extra: { 'custom.cf_tier': 'gold' } })`. It cannot replace a declared field.
  Results and arguments are otherwise as they were. See [custom fields](docs/modules/client.md#custom-fields).

## 0.21.0

### Upgrade

From a version before 0.20.0, follow the upgrade notes of 0.20.0 and of each version in between first.

- **`syncWorker` users must apply [postgres-006.sql](src/postgres-006.sql)** after `postgres-005.sql` and before starting the new code. It adds one column to
  `integrations.syncs` and rewrites no row. Without it no pass can end, and `syncNow` and `onDelivery` fail.
- **The id of a Pipedrive webhook delivery now begins with its account,** as in `8087566:12094821:2.0:<event>`. If you keep these ids, the ones from
  before do not match the new ones.
- **`syncWorker` users: `enable` without `streams` now starts eight streams** for a connection to HubSpot, Pipedrive or Salesforce, where it
  started three. The new ones store the text of notes, tasks, calls, meetings and emails. To keep the three, pass
  `streams: ['contacts', 'companies', 'deals']`. A connection enabled before the upgrade keeps the streams it has until you call `enable` for it again.
- **Pipedrive's new streams need more scopes with OAuth:** `users:read` for `owners`, `activities:read` for `tasks` and `activities`, and `deals:read` or
  `contacts:read` for `notes`. A stream whose scope is missing fails, and the others go on.
- **An app that overrides Notion's entry** to send the client ID and secret plain can remove the override.
- **A client ID with a `:` is now refused** by Notion and the fifteen providers listed below, as the plain pair cannot carry one.
- **In TypeScript, `CrmStream` has five more names.** A `switch` or a `Record` that must cover every stream needs them.

### Fixes and additions

- **Fixed: connecting Notion with OAuth 2 no longer fails with `rejected`.** Notion's authorization guide gives the header as the base64 of the
  plain `CLIENT_ID:CLIENT_SECRET`; the library encoded the dashes of the ID and the underscore of the secret first, and Notion answered `invalid_client`.
  The code exchange, the refresh and the revoke now send the pair as it is. An app connected
  a real Notion account with this header on 2026-12-30; the refresh and the revoke have not been run on one yet.
- **Fixed: `clientAuth: 'basic'` leaves `*`, `-`, `_` and `.` as they are** in the client ID and secret, as the URL Standard serializes a form. Before, they
  were percent-encoded too, which a token server that does not decode the pair refuses. This changes the header 23 entries sign in with, and
  the one 5 more send with their revoke. A server that decodes the pair reads the same values; no real account has signed in with the new header yet.
- **Fifteen more providers get the client ID and secret plain, as their own page describes them:** Airtable, AWeber, Chatwork, Figma, Fortnox, Front, GoTo Meeting,
  Greenhouse, Klaviyo, Mollie, Pipedrive, Pleo, QuickBooks, Ramp and Xero now declare `clientAuth: 'basicRaw'`, the plain pair in base64. This changes what is
  sent only for an ID or secret with a character such as `+`, `/`, `=` or `~`, and a client ID with a `:` is refused. Airtable's page
  says base64url where the library sends base64: they differ only when the base64 holds a `+` or a `/`. No real account has signed in with it yet.
- **A provider's webhook wakes the sync.** `syncWorker` has `onDelivery`, to give the handler's deliveries to: it finds the connections to the account a
  delivery names and makes the streams that read that kind of record due 5 seconds later, so a change is stored seconds after it was made, not at the next
  scheduled pass. The deliveries of one bulk edit make one run, and the schedule still reads what a lost webhook missed. `pipedriveCrm()` reads Pipedrive's
  webhooks of version 2.0, and a source of your own says what a delivery is about with `wakes`.
- **The worker creates Pipedrive's webhook.** With `webhooks: { baseUrl, secrets }`, the handler's own, `syncWorker` has each synced Pipedrive account send
  its webhooks to the handler: before each full pass it looks for the account's webhook and creates it when it is gone, as after Pipedrive deleted one that
  kept failing, and replaces one with another password. Each account's webhook has a password of its own, made from your secret (`accountSecret` in
  `0-integrations/webhooks`): Pipedrive shows a webhook's password to the account it is in, and the handler lets this one in only for deliveries that
  name that account. Your secret itself is still let in for every account, so keep it out of your customers' accounts. `remove` deletes the webhook,
  once no other connection to the account is synced. The id of a Pipedrive delivery now begins with its account, as in `8087566:12094821:2.0:<event>`:
  if you keep these ids, the ones from before do not match the new ones. A refusal goes to `onError` and the stream is read on its schedule. A source of
  your own does the same with `follow` and `unfollow`. `fakePipedrive` keeps an account's webhooks. See the [Pipedrive guide](docs/modules/pipedrive.md#webhooks).
- **A change that comes during a pass is read right after it.** A webhook that arrives while a pass of its stream is under way, or a `syncNow` call
  then, no longer waits for the next scheduled pass: the stream is read again 5 seconds after that pass ends. `syncNow` counts such a stream as moved, for
  the first call during the pass. A stream is also read 5 seconds after its confirmed deletion is done. **`syncWorker` users must apply [postgres-006.sql](src/postgres-006.sql)** after `postgres-005.sql` and before starting the
  new code. It adds one column and rewrites no row. Without it no pass can end, and `syncNow` and `onDelivery` fail.
- **Close in the common CRM shape.** `closeCrm()`, in the new `0-integrations/close`, is a source for `syncWorker` with the same eight streams: Close's
  contacts, leads as companies, opportunities, users, opportunity statuses, notes, tasks, and its calls, meetings and emails as `activities`.
  `crmRecord('close', stream, raw)` reads each in the common shape. Close stops a list read by position at 15,000 contacts and at 35,000 leads for some
  organisations, so the source reads by the time of the records and an organisation of any size is read in full. Contacts, leads, opportunities and tasks
  are read by change between full passes; notes and activities are read in full each time. `0-integrations/close/fake` has `fakeClose`.
  It follows Close's reference: no real organisation has been read through the source yet.
- **Attio in the common CRM shape.** `attioCrm()`, in `0-integrations/attio`, is a source for `syncWorker` with the same eight streams as the other three:
  Attio's people, companies, deals, workspace members, deal stages, notes, tasks, and its meetings and phone calls as `activities`.
  `crmRecord('attio', stream, raw)` reads each in the common shape, and `crmGaps` says why a field has no value. Attio keeps no time of a record's last
  change, so every pass reads every list and `updatedAt` is absent. A record is stored under its own id, and a note or a task with the slug of the object
  it names. Emails are not read: Attio lists them only for named records. `fakeAttio` now lists every task and every meeting when no record is named, and
  takes `objects`, `stages` and `calls`. It follows Attio's reference: no real workspace has been read through the source yet.
- **A common CRM field with no value says why.** `crmGaps(provider, stream, raw, read?)`, in `0-integrations/crm`, names the reason for each one:
  `unsupported` (the CRM has no place for it), `unmapped` (it keeps the thing in a form the field does not read), `unread` (none of the fields it
  reads from were read, by the list you pass as `read`) or `empty`. `crmRecord` reads every record as before.
- **`hubspotCrm` and `salesforceCrm` no longer trust the app's clock when an answer has no usable date.** The time a pass began, which later passes read
  changes from, used to fall back on the clock of the app, and one that runs ahead could skip changes until the next full pass. Now that time stays where
  it was, as in a walk of the catalogue, and a first pass with no dated answer is followed by another full pass.
- **Owners in the common CRM shape.** `hubspotCrm`, `pipedriveCrm` and `salesforceCrm` have a fourth stream, `owners`: HubSpot's owners, archived ones too,
  Pipedrive's users and Salesforce's users. `crmRecord(provider, 'owners', raw)` reads one as `CrmOwner`: `name`, `email`, `active`, `createdAt` and
  `updatedAt`, under the `id` that a contact, a company and a deal have as `ownerId`. HubSpot and Pipedrive read all their owners on every pass.
  It follows each provider's documentation: no real account has listed its owners yet.
  `enable` without `streams` starts the new stream too, for a connection it is called for. With Pipedrive's OAuth the app needs the scope `users:read`.
- **Deal stages in the common CRM shape.** The three sources have a fifth stream, `stages`, and `crmRecord(provider, 'stages', raw)` reads one as `CrmStage`:
  `name`, `pipelineId`, `order`, `probability` from 0 to 1, `status` and `active`, under the `id` a deal has as `stageId`. All three read their stages in full
  on every pass. A Salesforce stage is stored under its `ApiName`. Pipedrive gains the operation `stages.list`.
  It follows each provider's documentation: no real account has listed its stages yet.
- **Notes in the common CRM shape.** The three sources have a sixth stream, `notes`, read by change between full passes, and `crmRecord(provider, 'notes', raw)`
  reads one as `CrmNote`: `body`, `ownerId`, `createdAt`, `updatedAt` and, where the record names them, `contactId`, `companyId` and `dealId`.
  Salesforce's are the classic notes: the ones written in Lightning are not read. A HubSpot note names no record, which there is an association.
  `hubspotCrm({ properties })` takes `notes`. It follows each provider's documentation: no real account has listed its notes yet.
- **Tasks in the common CRM shape.** The three sources have a seventh stream, `tasks`, read by change between full passes, and `crmRecord(provider, 'tasks', raw)`
  reads one as `CrmTask`: `subject`, `body`, `status` (`open` or `done`), `dueDate`, `completedAt`, `priority`, `type`, `ownerId` and, where the record names
  them, `contactId`, `companyId` and `dealId`. A task is a to-do: Pipedrive's are its activities that are no call, meeting or email, read through the new
  operation `activities.list`, and Salesforce's leave out the calls and emails it logs as tasks. `hubspotCrm({ properties })` takes `tasks`.
  It follows each provider's documentation: no real account has listed its tasks yet.
- **Activities in the common CRM shape.** The three sources have an eighth stream, `activities`: the calls, meetings and emails, which are no tasks.
  `crmRecord(provider, 'activities', raw)` reads one as `CrmActivity`: `type` (`call`, `meeting` or `email`), `subject`, `body`, `startAt`, `endAt`,
  `direction`, `ownerId` and, where the record names them, `contactId`, `companyId` and `dealId`. HubSpot's are its calls and meetings, Pipedrive's its
  activities of those three types, Salesforce's its events and the calls and emails it logs as tasks. HubSpot's logged emails are not read yet.
  It follows each provider's documentation: no real account has listed its activities yet.

## 0.20.0

### Upgrade

- **`postgresKeys` users** must apply [postgres-004.sql](src/postgres-004.sql) before deploying, and grant the
  app's role the same rights on `integrations.paces` as on the other tables. Without the table, `pruneKeys()` fails
  for everyone, and every call through `open()` fails for an entry that declares `http.minIntervalMs`, as 16
  catalogue entries do. Sign-in, locks, webhooks and calls for entries with no interval keep working without it.
  The table is unlogged: a crash or a failover empties it, which only lets each connection's next request leave at once.
- **Calls for those entries can be slower.** With `keys` that have `pace`, clients from separate `open()` calls now
  share one connection's interval, in any process that shares the keys. Before, each `open()` started its own clock,
  so the declared interval did not hold across them.
- **A rate limit on one of those connections now pauses new calls from every client of that connection**, for the
  wait the provider states, up to 60 seconds unless the entry's `retry.maxWaitMs` says otherwise. A call that would
  wait longer than that on the shared pace fails at once with `rate_limited`, and `retryAfterMs` says when to try again.
- **`redisKeys` users** need Redis 5 or later. On an older server, calls through `open()` fail for those same
  entries.
- **`syncWorker` users** must apply [postgres-005.sql](src/postgres-005.sql) after `postgres-004.sql` and before starting a
  worker, on PostgreSQL 12 or later, and grant the app's role the same rights on `integrations.syncs` and `integrations.records` as on the other tables.
- **Pipedrive's `persons.list`, `organizations.list` and `deals.list` now read only what changed.** This concerns you if
  you store their checkpoints for `sync()` or `walk`:
  - A checkpoint saved in the middle of one of these lists is refused once with `from_invalid`. Reset it to `null`.
  - A finished pass now returns a `next` that is not `null`, and a run from it returns only changed records. If you
    delete or replace whatever a finished pass did not return, pass `from: null` for that run, or you will delete
    records that still exist.
  - A run that reads only changes does not reveal deletions. To find them, pass `from: null` regularly.
- **Calls with a `signal` are now retried** like calls without one, when the entry declares `http.retry` and the call is
  idempotent. Such a call can take longer than before: up to `retry.maxWaitMs`, 60 seconds by default. An abort ends the wait.
- **A revoked API key now marks its connection `needs_reauth`**, and a `syncWorker` stops asking the provider until the
  person signs in again. After a `401`, `open()`'s client repeats the entry's `identify` request once, and flags the
  connection only if that is refused too.

### Fixes and additions

- Callers that meet an expired token while another one refreshes it wait up to 5 seconds for the new token. Before,
  all but one failed at once with `RefreshBusy`.
- `0-integrations/sync` has [`syncWorker`](docs/modules/sync.md#syncworker): it keeps a connection's records in
  `integrations.records`, marks deletions, hands each change to your `onChanges`, and reports why a stream is stale.
- `catalogueSource` builds a source for it from the paged operations of any catalogue entry. `hubspotCrm`, from
  `0-integrations/hubspot`, is one for HubSpot's contacts, companies and deals.
- `0-integrations/crm` has [`crmRecord`](docs/modules/crm.md): it reads a synced contact, company or deal in one shape,
  whichever CRM it came from, and keeps the provider's record beside it in `raw`. It covers HubSpot and Pipedrive.
  `pipedriveCrm`, from the new `0-integrations/pipedrive`, is Pipedrive's source under the same three stream names.
- `0-integrations/tools` has [`agentTools`](docs/modules/tools.md): the operations of an entry as tools an AI agent can
  call on one connection, each with a name, a JSON Schema of its arguments and a `kind` of `read`, `write` or `delete`.
  Only reads unless you allow more. `searchTools` puts two tools, one to search and one to run, in place of many.
- `0-integrations/mcp` has [`mcpHandler`](docs/modules/mcp.md): an MCP endpoint on a route of your app, which serves
  the tools you give it for each request to MCP clients of the stateless 2026-07-28 revision and of the ones before.
  It needs the optional peer `@modelcontextprotocol/server`.
- `0-integrations/mcp-auth` has [`mcpAuth`](docs/modules/mcp-auth.md): the endpoint's half of an OAuth sign-in, so that
  assistants such as Claude and ChatGPT can connect. It serves the protected resource metadata, answers a request
  with no good token with where to sign in, and checks the access tokens of an authorization server you bring.
- `0-integrations/mcp-auth-server` has [`mcpAuthServer`](docs/modules/mcp-auth-server.md): that authorization server, inside
  your app, for apps whose identity provider does not speak OAuth. A person signs in with your app's own login, is asked
  whether to let the assistant in, and the assistant gets a token the endpoint accepts.
- [Salesforce](docs/modules/salesforce.md) is in the catalogue, with OAuth sign-in, `query` for any SOQL and typed writes for contacts, accounts and opportunities.
  `salesforceCrm`, from the new `0-integrations/salesforce`, is its source for `syncWorker`, and `crmRecord` reads its records in the common shape.
  A sandbox org signs in through the entry `salesforcesandbox`, with `salesforceCrm({ sandbox: true })` as its source.
  It follows Salesforce's documentation: no real org has answered yet.
- `crmRecord` reads `addresses` on a contact and a company, and `industry` on a company. Pipedrive has an address for a company only, and no industry.
- `walk` takes `lookbackMs`, to read again from a little before the stored time when a provider shows a change late.
- `Keys` has an optional `pace`, the shared request interval. `memoryKeys`, `postgresKeys` and `redisKeys` have it,
  and `open()` takes a fourth argument, `{ minIntervalMs }`.
- A walk page has `raw`, the provider's items before they are trimmed to the declared shape.
- `open()` throws `SecretUnavailable` when a stored key or token field is missing or blank. The vault refuses
  a sealed secret whose format it does not know.
- OAuth calls read at most 10 MiB of any answer. A refused refresh is `GrantRevoked` even when the provider
  writes `application/json` in another letter case or with extra spaces.
- `Keys.add` on Postgres and Redis throws `ttl_invalid` unless the TTL is a whole number of at least 1. Postgres
  stops at 2,147,483,647.
- `sync` throws `until_invalid` for a deadline of `-Infinity`.
- The Unipile, Google, Microsoft, GitHub, Attio and Granola adapters throw `id_invalid` for a blank, `.` or `..` id.
  Such an id could reach a different endpoint.
- `guardedFetch` throws `body_length_mismatch` for an invalid `content-length` before it connects.
- Granola pages a transcript only after HTTP 413 on the inline read. Other 413 answers reach the caller.
- Google and Microsoft calendar events match Zoom and Teams links by exact domain, so `evilzoom.us` is no longer `zoom`.
- The `screen` functions accept a `base` that ends in a slash.
- `Account` is exported from `connect` and `vault`, `Checkpoint` from `client` and `FirefliesTranscript` from `fireflies`.
- `foreignFetch` on `ClientOptions` is deprecated. The client always ignored it; pass `fetch`.
- `pnpm new <id>` takes `--auth key|oauth2|token`.

## 0.19.0

- [HubSpot](docs/modules/hubspot.md) adds `activityAssociations` to read companies, contacts or deals linked
  to activities. Add the method to custom replacements for the full `HubSpotClient`. The bundled fake supports both directions.
- `parseEmailHeaders` reads HubSpot email participants and reports blind copies by count only.
- HubSpot OAuth code exchange and refresh return `Grant.grantedScopes` when the token response reports them.
  The default scopes are unchanged.

## 0.18.1

- [Unipile](docs/modules/unipile.md) verifies signed account creation and reconnect events. Account reads
  can confirm an exact, running, unlocked account. Email list and thread reads check for one sender and
  one recipient before filtering addresses, without exposing BCC recipients.

## 0.18.0

### Upgrade

- **Postgres users** should apply [postgres-003.sql](src/postgres-003.sql) after 002 and before starting the new code.
  It adds the authorization time, a key verification flag and a partial account lookup index. Without it, listing
  connections, `open()` and `disconnect()` fail. See the
  [Postgres guide](docs/modules/postgres.md) for large tables. Older key rows show as unverified until checked again.
- **Custom stores** must [guard removal atomically](docs/modules/vault.md) by secret version and authorization time,
  preserve the original authorization time across refreshes and store the key check result on each new authorization.
  Webhooks with delivery IDs or deauthorization require a non-consuming [`Keys.get`](docs/modules/credentials.md).
  Check adapters with `checkConnectionStore` and `checkKeys` before deployment.
- **Sync workers** should upgrade together. Matching 0.17.0 checkpoints still resume, including Stripe's. Older
  readers cannot read new checkpoints. Restart Zoho CRM list walks with `from: null` to use page tokens.
  Restart a rejected 0.17.0 manually dated Help Scout or 7shifts checkpoint with `from: null` and the original date.
  See [resuming a walk](docs/modules/client.md) for the next pass.
- **Aircall** now validates `calls.transcript` and exposes `transcription.content.utterances`. Use the raw client
  for extra response fields outside the declared shape.
- **Custom client mocks** for Unipile, Attio, Breakcold and HubSpot need the new methods if they implement the
  full client type. The bundled fakes support them. Include `whatsapp` in exhaustive Unipile sign-in provider lists.
  Attio now checks that `pageSize` is an integer from 1 to 1,000. HubSpot association fixtures need `status: 'COMPLETE'`.

### Fixes and additions

- [Unipile](docs/modules/unipile.md) supports hosted WhatsApp sign-in. Read chat metadata separately from
  participants and messages, and read LinkedIn profiles, the account owner's posts, comments and reactions.
- [Attio](docs/modules/attio.md) reads tasks, email metadata and meetings linked to a record.
  [Breakcold](docs/modules/breakcold.md) adds record tasks, timeline events, conversations and messages.
  Meeting reads distinguish scheduled and actual end times.
- [HubSpot](docs/modules/hubspot.md) adds `recordActivities` for emails, communications, meetings, calls and tasks
  linked to companies, contacts or deals. Association reads follow each record's cursor and reject partial batches.
- Zoom deauthorization retries preserve later authorizations. Disconnect refuses a concurrent replacement
  (`409 connection_changed` over HTTP). Slack event retries use `event_id`. Duplicate reads leave completion markers intact.
- Short OAuth grants remain usable until the renewal window or expiry. Built-in token sources share in-flight
  requests and respect expiry across calls. A definitive provider revocation can mark the affected grant `needs_reauth`.
- Pagination rejects a repeated cursor before saving the page. Stripe and Zoho CRM require explicit continuation
  flags. GitHub accepts additional Link header forms. New checkpoint digests tolerate editorial changes.
- The handler infers public OAuth clients. Firecrawl and Unipile check keys. Exa and Granola save keys as
  `unverified`. React preserves account names during failed refreshes and ignores late replies after disconnect or user changes.
- Use a connected client with `slackClient` or `graphMailbox`. Slack also has typed `conversations.list` and
  `chat.postMessage`. Provider guides link to dedicated modules and show replay evidence per scenario.
- The [Linear sync example](examples/linear-sync/store.ts) saves records and their checkpoint together.
  Release verification now includes adapter tests and packed consumers on Node 22, 24 and 26.

## 0.17.0

- New: a hashed endpoint challenge: `challenge.hmac` answers the echoed body value beside its hex HMAC-SHA256, keyed
  with the secret that verified the request, and a body `echo` may be a dotted path, answered under its last key.
  Zoom's webhook answers its `endpoint.url_validation` with it (`{ plainToken, encryptedToken }`), in the handler and
  through `challengeAnswer`.
- New: `webhook.deauthorize`, a provider's notice that a person removed the app. A fresh delivery it matches removes
  every owner's OAuth 2 connection to that account, revoking nothing, and emits `connection.disconnected` for each
  before `onDelivery` runs. Zoom declares it for `app_deauthorized` (`payload.user_id`). It reads the store's new
  optional `connections.withAccount(provider, accountId)`, which `postgresStore`, `memoryStore` and
  `checkConnectionStore` cover; `integrations()` throws `store_account_lookup_missing: <id>` for a store without it
  once such an entry has a webhook secret.
- New: Zoom's `meetings.delete` (`DELETE /meetings/{meetingId}`, `schedule_for_reminder`), whose 404 answers `null`;
  the `delete` scope set asks its scope.
- Changed: an operation's `DELETE` that declares `notFound: 'null'` is retried as a read is (429, 5xx, a network
  failure): a retry after a first try that landed answers the 404 it reads as done.

## 0.16.0

- Migration: apply `0-integrations/postgres-002.sql` after `0-integrations/postgres.sql`. It adds a connection's
  health (`status`, `last_error`, `last_refreshed_at`) and leaves the first file untouched for checksummed migration
  runners; every statement is idempotent.
- Breaking: Notion lists OAuth 2 first (`Notion-Version` header, HTTP Basic, the access token's revoke) and its API key
  second: a key-only app that passed `notion` whole passes `signInWith(notion, 'key')`.
- Breaking: Zoom's first sign-in is OAuth 2, a General app a person adds for their own account (identify reads
  `/users/me`), with `meetings.list`, `meetings.get`, `recordings.list`, `meetings.create` and `meetings.update`, a
  revoke of the access token, named scope sets `read` and `delete`, and its signed webhook (five minutes old at most,
  the deauthorization notice deduped on its `payload.signature`). The user operations take `userId`: `me` on OAuth 2,
  a user ID or email on the Server-to-Server token, which is second: an app that used `zoom` whole passes
  `signInWith(zoom, 'token')`.
- New: a connection's health. A revoked grant (`GrantRevoked`) marks an OAuth 2 connection `needs_reauth`, and a
  refused token request marks a `token` connection; a refresh or a reconnect makes it `active` again. Connections carry
  `status`, `lastError` (an allowlisted `ReauthReason`) and `lastRefreshedAt`, and `markNeedsReauth(connectionId,
  owner, reason?)` sets it by hand. `POST /connect/:id?reconnect=<connectionId>` reconnects that connection, and
  `<ConnectionList>` shows its state with a reconnect form.
- New: `onEvent` on `integrations()`, one event per connection, token, webhook and failed revoke, carrying allowlisted
  error codes only, never an exception or a secret; a throw or rejection in it is isolated.
- New: webhook secrets rotate without downtime: `verifyWebhook`, `challengeAnswer` and `webhooks.secrets` take a
  secret or a list of them (an empty list is refused).
- New: `prune()` on `postgresKeys` and `memoryKeys`, wired as `app.pruneKeys()`, deletes expired keys through the
  `keys_expires` index.
- New: KEK rotation: `TenantKeyStore.list`, `vault.rewrapAllTenantKeys()` (bounded retries, answering `{ rotated,
  skipped, conflicts }`), and `rewrapTenantKey` / `rewrapAllTenantKeys` on `integrations()`.
- New: an OAuth 2 entry's `headers`, sent on the code exchange, the refresh and an RFC 7009 revoke (Notion's
  `Notion-Version`); `parseGrant` takes `refresh_token: null`.
- New: JWT and JWS signed webhooks (`kind: 'jwt'`): HS256, RS256 and ES256 over `node:crypto`, detached (RFC 7515)
  or raw-payload (RFC 7797) signatures, the issuer, a body hash claim, a time window and a JWKS key id; a header JWT
  must bind the body. Netlify, Saleor and Wix use it.
- New: named scope sets: an entry's `scopes.sets` and `withScopes(entry, sets)` from `0-integrations/catalogue` ask
  optional scopes only where an app wants them (HubSpot `tickets`, Brevo `marketing`, Shopify `inventory`).
- New: a whole JSON array as a request body (`whole: true` on one `in: 'body'` parameter), kept across paged calls;
  Encharge's `people.create` uses it.
- Changed: `zod` is the only runtime dependency: `ky` and `oauth4webapi` were replaced by `fetch` and `node:crypto`.
  Every public export, type and `dist/catalogue.json` is unchanged.

## 0.15.0

- Changed: revoke follows one standard, OAuth 2.0 Token Revocation (RFC 7009 §2.1), written in the
  [entry rules](docs/entry-rules.md): an entry declares a revoke wherever the provider documents one, refresh token first, with the client
  authentication its page or metadata names, else HTTP Basic (RFC 8414 §2), the id and secret form-encoded first (RFC
  6749 §2.3.1). The table test refuses a revoke whose `token` list (RFC 7009's or a `client` revoke's) names `access`
  before `refresh`, a kind twice or none, and an RFC 7009 revoke with no `refresh` where the entry asks
  `offline_access` or `offline`.
- New: a `client` revoke takes `clientAuth: 'basic'`, the client's id and secret by HTTP Basic, each form-encoded
  first, as the token requests' `clientAuth: 'basic'` sends them; and its `token` may be a list, read as an RFC 7009
  revoke's is: the first kind the grant holds. Buffer, Factorial, Lever, ShipBob and Trello use both, so a client
  secret holding `+`, `/`, `=` or `%` is sent as the RFC says, and a grant holding only an access token is revoked.
- New: `revokeGrant` takes a `signal`, which ends every request the revoke sends; a request revoke's call carries it,
  and so is sent once, as any call with a caller's signal.
- New: a disconnect now revokes the grant on AWeber, Brevo, Brex, Buffer, Calendly, Factorial, FreshBooks, Front,
  Greenhouse, Lever, Razorpay, ShipBob, Timely, Trello, Wistia and Zettle, and revokes the access token on Easyship,
  Kustomer (user), Thinkific, Todoist and Zendesk, whose endpoints take only that token and may leave the
  refresh token live.
- Changed: Lexware Office, Outline and Zernio revoke the access token when a grant holds no refresh token (before,
  they revoked nothing then).
- Fixed: a revoke sent as a request is done on an empty 2xx, as Zendesk, Kustomer and Zettle answer (204 No Content);
  before, it was `invalid_response`, reported to `onRevokeFailed`.
- Changed: `disconnect` waits on its revoke 10 seconds at most, counted from before the grant is read: a revoke still
  unanswered then has its request aborted, a grant read late is not revoked, and `unavailable` is reported to
  `onRevokeFailed`; the connection is deleted. The revoke is sent once, never again after a wait (a 429 is reported as
  it is). A grant the vault cannot open (`SecretUnavailable`) is reported there too and the connection deleted; before,
  it was thrown and the connection kept. The connection is deleted before `onRevokeFailed` runs, so a hook that throws
  has its error thrown after the delete; before, the connection was kept.


## 0.14.0

Includes all changes from unpublished `0.13.0`. Summary below; for the complete per-provider entry log between `0.12.0` and `0.14.0`, see the `v0.14.0` tag history.

### Highlights

- **Catalogue (`0-integrations/catalogue`):** Declarative plain-data provider entries at `0-integrations/catalogue/<id>`, `defineProvider`, `signInWith`, `0-integrations/catalogue.json`, and generated per-provider guides (`docs/providers.md`, `docs/providers/<id>.md`, via `pnpm providers`).
- **Typed client (`0-integrations/client`):** `client(entry, options)` exposes typed operations, raw `json`/`request`/`paginate`, resumable `walk(id, args, { from })` checkpoints, `since` incremental bounds, `guardedFetch` SSRF protection, and streaming uploads/downloads.
- **Turnkey handler & UI:** Added `0-integrations/handler` (`integrations(config)`), `0-integrations/screen`, `0-integrations/react` (`<Connect>`), `0-integrations/postgres` (`postgresStore`, `postgresKeys`, `postgres.sql`), `0-integrations/redis` (`redisKeys`), `0-integrations/sync`, and `fakeProvider` / `fakeDelivery` in `0-integrations/testing`.

### Breaking changes (from 0.12.0)

- **Entries replace `0-integrations/providers`:** Import entries from `0-integrations/catalogue/<id>`. `ProviderDefinition` → `Entry`, `OAuth2Definition` → `Auth` (`oauth2`), `RetryPolicy` → `Retry`, `HmacScheme` → `Webhook`. `GOOGLE_SCOPES`, `MICROSOFT_SCOPES`, `HUBSPOT_SCOPES`, `SLACK_SCOPES`, and `GOOGLE_CALENDAR_BASE` move onto `<entry>.scopes.default` and `google.http.bases.calendar`.
- **Connect:** `startConnect(entry, options?)` and `finishConnect(entry, input)` take catalogue entries directly; `googleConnect`, `microsoftConnect`, `hubspotConnect`, and `slackConnect` are removed. `finishConnect` returns `{ secret, values, account }` (`values` replaces `details`), validates declared fields strictly, and supports numeric account IDs.
- **Multi-auth entries & `app: true` fields:** Entries declaring OAuth 2 first (Attio, GitHub, Firecrawl, Intercom, Outline, Trello) require `signInWith(entry, 'key')` for API-key usage. App-registration fields (`app: true` on Cronofy, Nylas, Remote, Slack, Square OAuth 2) are configured in `oauth.<id>.values` rather than user forms.
- **Client replaces `0-integrations/http`:** Use `client(entry, options)` (`Client<E>`) from `0-integrations/client`. Rejects blank tokens (`token_missing`), relative paths (`url_path_relative`), cross-origin URLs (`url_outside_origin`), undeclared `values`, and `walk` operation-name clashes. Reads `values` once on build, reads `token` lazily on first request, caps non-download response bodies, maps unexpected custom `fetch` rejections to `unavailable`, returns async iterators for paged list operations, and drops retries for `idempotent: false` GETs and waits exceeding `retry.maxWaitMs`.
- **OAuth & credentials:** `authorizeUrl`, `exchangeCode`, `refreshGrant`, `revokeGrant(entry, options)`, and `accessToken` take entries. `google` declares no revoke (project-wide revocation). `exchangeCode` returns only `extras` read by `identify`/`save`/`requireGranted`; `refreshMarginMs` is removed.
- **Webhooks:** `verifyWebhook`, `challengeAnswer`, and `deliveryId` take `entry.webhook`. `challengeAnswer` verifies signatures unless `unsigned: true`. Unknown webhook kinds return `false`. Signed schemes dedupe on signed body paths; Breakcold `parseWebhook` is removed.
- **Testing & stores:** `memoryStores()` → `memoryStore()`; `memoryLock()` → `lockFrom(memoryKeys())`.
- **Modules:**
  - `hubspot`: `HubSpotOwner` adds required `id`; `owners()` returns `{ items, skipped }`.
  - `fireflies`: `identify(client)` removed (use `client.user()`); `FirefliesUser.email`/`name` are `string | null`; `deliveryId` removed.
  - `slack`: `slackClient(...).revoke()` and `identify` removed (use `revokeGrant` and `finishConnect`).
  - `unipile`: `unipileConnect` removed (use `client.authLink` / `client.account`); entry declares `apiKey` field.
  - `microsoft`: account ID is lowercased Graph `id`.
  - `aircall` / `notion`: validate `callId` (safe integer) and `pageId` (non-empty, non-dot segment) before sending.

## 0.12.0

- The package is now `0-integrations`, on npm and at github.com/alessandro-afloarei/0-integrations.
  `@alessandro-afloarei/integrations` stops receiving releases; 0.11.1 is its last.
  - It stays ESM only, Node 22 or later, with the same subpaths, so an app moving from the old name changes only its
    import specifier (`@alessandro-afloarei/integrations/hubspot` becomes `0-integrations/hubspot`), or keeps it
    through a package-manager alias: `"@alessandro-afloarei/integrations": "npm:0-integrations@0.12.0"`.
- The library is licensed under Apache 2.0 (`LICENSE`, and `NOTICE` in the package).
- A test checks every recorded fixture holds only synthetic emails and phone numbers (reserved domains, the fictional
  555-01xx numbers), after decoding JSON and URL escapes; the fixtures that held real ones are rewritten.
- The docs are split: a shorter README, a page per module under `docs/modules/`, and `ROADMAP.md`, `CONTRIBUTING.md`,
  `SECURITY.md` with issue and pull request templates.
- CI runs on GitHub-hosted runners only, since a public repository must not run forked code on self-hosted ones;
  releases are staged on npm with provenance.
- GitHub calls send `User-Agent: 0-integrations`.
- No API changes.

## 0.11.1

- unipile: a next page sends its cursor alone, with the page size. Unipile V2's `next_cursor` holds the first page's
  filters and refuses any sent beside it with a 400 (`api/invalid_parameters`, live on 2026-11-24), so every events or
  mail listing longer than one page failed on its second page. The offset path keeps its filters.
  - `unipile/fake` refuses a cursor sent beside anything but `limit`, and its cursor resumes the first page's filters.

## 0.11.0

- unipile: the client speaks Unipile V2 only (`https://api.unipile.com/v2`, now the `unipile` provider's `baseUrl`), the workspace's V2 key in
  `X-API-KEY`. Breaking:
  - `unipileClient({ apiKey, fetch })`: no `dsn`; `unipileOrigin` is gone with it.
  - `HostedSignIn` is `{ state, redirectUri, expiresOn, scopes? }` with `providers` (lowercase: `linkedin`, `google`,
    `outlook`) for a new account or `accountId` to sign one in again. Unipile sends the browser back to `redirectUri` with
    `account_id`, `provider` and `state`; there is no notify, success or failure address any more. `scopes` is the whole
    list each OAuth provider is asked for.
  - `parseAccountNotification` and `AccountNotification` are gone: nothing is made from a notice.
  - `account()` answers `{ createdAt, provider, email, scopes }`: `provider` replaces `type`, `email` is the mailbox's
    primary sender (one more request, for a mailbox), `scopes` what the account granted.
  - `emails()` takes no `threadId` (Unipile V2 ignores it on the list) and a `limit` of 1 to 100; `thread(accountId,
    threadId)` reads a thread whole. A message's `role` is read from its folders' roles; `id` and `provider_id` are both
    Unipile V2's id (the provider's own); `in_reply_to` comes from the `In-Reply-To` header.
  - `events()` takes a `limit` of 1 to 100. A time without an offset is read in its zone rather than skipped.
  - A refusal's `detail` is Unipile's type with its thrower (`provider.insufficient_permissions`).
  - A list without a cursor stops at `total_count`, and ends where an offset is refused as a bad request: Outlook pages by
    cursor and gives none on its last page.
  - `unipile/fake` answers V2: `fakeUnipile` takes no `dsn`; `hostedConsent` is `{ consentUrl, redirectUris, accountId }`; an
    account names `provider`, `email` and `scopes`.
- The Unipile mail and calendar recordings are synthetic V2 answers, their key sets checked against live V2 on 2026-11-23.

- mailbox: `MailboxEmail`, `MailboxCalendar`, `MailboxEvent` and `MailboxReader`, one member's mailbox and calendar read
  the same way over every transport; the `Unipile*` mail types are now aliases of them, and `unipileMailbox` reads a
  workspace account as a reader.
- microsoft: `graphMailbox` reads Outlook mail and calendar through Microsoft Graph on a member's delegated grant, and
  `microsoftConnect` signs a member in (PKCE; `MICROSOFT_SCOPES`). `microsoft/fake`: `fakeMicrosoft`, the sign-in and Graph
  on synthetic mailboxes.
- google: `googleMailbox` reads Gmail and Google Calendar on a member's grant, and `googleConnect` signs a member in and
  revokes (PKCE; `GOOGLE_SCOPES`). `google/fake`: `fakeGoogle`. `providers` gains `microsoft`, `google` and
  `GOOGLE_CALENDAR_BASE`; Google's 403 quota refusals read as `rate_limited`.
- The provider kit runs `graph-mail`, `graph-calendar`, `google-mail` and `google-calendar` on synthetic recordings and the
  fakes; `record.test.ts` records them from a test mailbox's access token.
- mailbox: `MailboxEvent.visibility`, `public` or `private`, on every transport, so an app can leave out what a member marked
  private. Unipile answers it as it is (as in 0.10.1); Google's `private` and `confidential` are private; Outlook's every
  sensitivity label but `normal` is, `personal` included. An event from Unipile or Graph that does not say is skipped. The
  fakes answer it as each provider does.

## 0.10.1

- unipile: an event carries Unipile's `visibility`, `public` or `private`, so an app can leave out what a member marked
  private. An event that does not say is skipped. Compatibility: `UnipileEvent` gains the required field, so an app that
  builds events (a fixture for `unipile/fake`) must add it.

## 0.10.0

- unipile: `emails`, `calendars`, `events` and `deleteAccount` read a member's Gmail, Google Calendar, Outlook mail and
  Outlook Calendar, signed in through the hosted link, which now takes `providers` (`GOOGLE`, `OUTLOOK`; `LINKEDIN` when
  omitted, so its wire is unchanged). Mail keeps the five headers an app filters on and drops the rest; `metaOnly` lists the
  metadata alone; `list-unsubscribe` is kept with its value blanked. Dates must be ISO times with an offset, and an event
  whose time comes without one is skipped rather than read in the host's time zone. Events and
  calendars page by Unipile's cursor or offset behind one cursor, each instance of a series on its own; by offset a list
  ends on an empty page or a repeated page. A Unipile refusal's `detail` is its error type (`disconnected_account`).
  `account` also answers the account's `type` and mailbox `email`, and they are `unipileConnect`'s details. unipile/fake:
  `apiKey`, an account's `type` and `email`, `mailboxes`, account deletion, and a `hostedConsent.accountId` given
  `{ state, providers }`, which may be async. Compatibility: `UnipileClient` gains the four methods, so a structural
  implementation must add them; an account answer must carry Unipile's `type`; the legacy `authLink` callback also
  receives `providers`.

## 0.9.0

- fathom: `fathomClient` lists a member's meetings (ten a page, filtered by creation time and recorder) and reads a
  recording's transcript; `fathom/fake` serves both. The provider paces calls a second apart and waits out one 429.
- attio: `attioClient` names a token's workspace (an unknown token is `rejected`), pages an object's records oldest first
  (or those created after a time; the record id breaks ties), and lists notes and workspace members; `attio/fake` serves them.
- aircall: `aircallClient` names the key's company, pages calls oldest first with their contact (past the 10,000 calls one
  listing serves, from a second before the last call read), and reads a call's transcript (null while it has none; a
  company without AI Assist is `request_failed` 403 `ai_assist_required`); `aircall/fake` serves them.
- notion: `notionClient` names a connection's bot and workspace, pages the pages shared with it, most recently edited
  first (an incremental read ends where older ones begin, to the minute Notion rounds edit times to), and reads a page as
  Markdown with a `cut` flag; `notion/fake` serves them. The provider paces calls 350 ms apart and waits out one 429.
- github: `githubClient` names a token's person, pages the repositories it reads and a repository's issues and pull
  requests in creation order, updated since a time, by GitHub's `Link` header; `github/fake` serves them. GitHub's 403
  rate limit is `rate_limited` with the wait GitHub asks for, never `rejected`, and neither a rate limit nor a 401 is retried.
- providers: a definition's `rateLimit(status, headers, body)` names a rate limit its status may not (GitHub's 403), and the
  wait it asks for when no `Retry-After` does (GitHub's `x-ratelimit-reset`, or a minute for a secondary limit).
- `parseEntries` reports a skipped entry's numeric id as a string, and takes the id's reader where a provider does not call it
  `id` (Fathom's `recording_id`).
- A provider kit for every new provider's tests: sign in, a bad key, the first page, paging to the end, an incremental
  read and a 429, on a recording (synthetic until recorded from a test account) and on the fake.
- apollo: `apolloClient` proves a key at no credit (`profile`), enriches a person without personal emails, phones or the
  waterfall (at most one credit; the person's details travel in the body, never the URL) and an organization by domain (one
  credit); no match is null, and a refusal's detail is Apollo's `error_details.code`. `apollo/fake` serves them.
- lusha: `lushaClient` on v3 reads the key's credits (`usage`), a person by email, LinkedIn URL or name and company domain
  (contact search: no emails or phones) and a company by domain (no premium reveals), each as `{ match, creditsCharged }`
  with null for no match. An account without v3 access is `request_failed` 403 `v3_not_enabled`. `lusha/fake` serves them.
- A lookup kit for providers without pages: the key proof, a bad key, a person found and one not, a company and a 429.

## 0.8.1

- hubspot: `dealCompanies` picks the primary company, else the lowest id; was the first association in HubSpot's
  answer, which HubSpot does not order. Primary is HubSpot's own deal-to-company association type
  (category `HUBSPOT_DEFINED`, typeId `5`, per the [associations v4 guide](https://developers.hubspot.com/docs/api-reference/crm-associations-v4/guide)).
  Ids compare as numbers; two primaries (malformed) resolve to the lowest of them; an answer without
  `associationTypes` falls back to the lowest id. The return type is unchanged. `dealContacts` is unchanged.
- hubspot/fake: `dealCompanies` (and the cohort's) also accept a deal's companies as `{ id, primary? }[]`, served
  with association types. The existing one-company string form answers byte for byte as before.

## 0.8.0

- hubspot: `dealStageHistory(ids)` reads retained dealstage revisions in batches of 50, returning a map of
  deal IDs to `{ value, timestamp, sourceType? }` revisions ordered oldest first. Provider timestamps are preserved;
  no history is synthesized. HubSpot documents up to 20 retained revisions per deal property, not lifetime history.
- hubspot/fake: accept a data callback so one fake can serve changing portal data without resetting OAuth state.
  Optional `dealStageHistory` and sync `dealContacts` maps support history and associations for sync deals as well
  as the existing cohort. Existing static fake data and ordinary record responses are unchanged.
- Compatibility: `HubSpotClient` gains the required `dealStageHistory` method. Structural implementations and
  typed wrappers must add it when upgrading.
- History batches use the 50-input limit observed in [Pipedream's HubSpot error report](https://github.com/PipedreamHQ/pipedream/pull/8462),
  consistent with the [Deals OpenAPI warning](https://raw.githubusercontent.com/HubSpot/HubSpot-public-api-spec-collection/main/PublicApiSpecs/CRM/Deals/Rollouts/424/v3/deals.json)
  that requesting history lowers the request maximum. The fake refuses history requests above 50 inputs with 400;
  plain reads retain their 100-input batch size.

## 0.7.0

- breakcold/fake: optional readable-only notes and meetings support direct reads without changing ingestion lists;
  normal listed records win duplicate ids and missing items remain 404.
- unipile: add `unipileConnect` for the shared hosted start/finish contract; account ids remain app-owned secrets.
- unipile/fake: optionally bind hosted consent to registered destinations, expiring single-use tickets and the
  app-supplied notification callback; reject parameter overrides and never follow notification redirects.
- errors: optional `ProviderHttpError.retryAfterMs` preserves the final response's valid retry hint, including
  Fireflies GraphQL and Slack HTTP-200 refusals. Missing/invalid hints are null; existing retry policy is unchanged.
- hubspot: retain admitted `MISSING_SCOPES` and `VALIDATION_ERROR` categories in error detail without changing
  rejection classification or exposing messages, context, credentials or unknown categories.

## 0.6.0

- hubspot: a typed client for object searches, batch reads, associations, portal identity, stages and owners. `changedRecords` resumes an id-paged scan and
  `hubspotConnect` composes with the shared OAuth start/finish flow, identifies the portal with its existing `Portal <id>` label,
  and preserves potentially shared refresh grants after identity failures (`reusesGrant: true`). Portal IDs reject zero and leading zeros in token extras and account-info.
- hubspot/fake: requires a registered OAuth client and HTTP(S) redirect URI, serves the real authorize URL, and binds one-use codes to
  the client and callback. Token and revoke requests require matching client credentials; authorization requires the read scopes. Token requests validate their grant type; revocation accepts only issued refresh tokens,
  is idempotent, and prevents further refreshes. Fixture callers must authorize before exchanging a code.
- hubspot: export `HUBSPOT_SCOPES`; shared OAuth completion supports additive `reusesGrant?: true` to skip unsafe cleanup.
- hubspot/fake: reuse one refresh token per client/portal across consents, issuing a new one after revoke. Allowlist
  portal fixture refresh shapes plus the legacy seed; isolate codes per instance. Document per-process revocation.

## 0.5.0

- Connect: one start/finish contract for OAuth, API-key forms and hosted flows, with Slack OAuth as its first consumer.

- Slack provider module: typed posting, bounded channel listing with skipped ids, cursor checks and `channelsCut`, idempotent revocation and identity, with a fake that binds authorization codes to the registered callback and client.
- OAuth completion revokes unowned grants after identity failures and reports failed cleanup through required `onRevokeFailed`; shared OAuth functions refuse blank state and missing PKCE verifiers. `GrantRevoked.detail` preserves the provider token-gone code on both OAuth and Web API paths.

## 0.4.0

- fireflies: search requests all declared list fields; resumable cursors are bound to their query and caller
  inputs are validated before requests. Codeless GraphQL errors are failures, and the fake refuses unknown users.

- fireflies, breakcold: parse verified webhook payloads / delivery headers without taking ownership of signature
  verification, routing, deduplication or the original stored bytes.

- fireflies: typed GraphQL client, identity lookup, offset sync at 50 records per page, and the provider fake.
  GraphQL failure codes take precedence over HTTP status. Transcript normalization preserves sentence attribution
  and decimal start times; apps keep their stored-payload validation and page budgets.

## 0.3.0

- granola, breakcold: provider modules for the two API-key sources. Each client returns typed values under the
  provider's own field names, since an app stores them; the schemas drop every key they do not name, so Granola's
  summary and an owner's private notes never leave the client. A list answers one `Page` at a time with the ids of the
  entries the client could not read, so the app decides what an unreadable entry means. Granola reads a transcript too
  large to inline page by page, up to 50 pages, and says when that cap cut it (`transcriptCut`); Breakcold refuses a
  page that claims more with no cursor (`cursor_missing`).
  `granola/fake` and `breakcold/fake` answer the calls their clients make.
- paginate: `paginate(load)` yields every page until the last and refuses a cursor it has seen (`cursor_repeated`);
  the caller stops whenever its own budget says so. Broken paging carries no status, so an app tells the library's
  `cursor_*` tokens from a provider's own code.
- http: `createClient` takes `beforeRequest(url)`, run once per call before anything is sent (an app's metering);
  what it throws reaches the caller unchanged. `ProviderHttpError.detail` carries the provider's own code for a refusal
  where the catalogue reads one: Breakcold's `usage_limit` and `organization_moved`.

## 0.2.0

- exa, firecrawl, unipile: the first provider modules. Each holds the provider's typed client and answer parsing, so
  an app no longer builds the provider's requests or reads its answers. Firecrawl sends no browser actions to a
  document and reads a page once more as it loads when its render fails. Unipile parses the hosted sign-in's account
  notification; `unipileOrigin`, in `providers` so a boot check loads no client, reads the workspace's address as its
  dashboard shows it, https only.
- testing: `respondFrom` answers a request from routes, or null, so a provider's fake serves an app's fixture mode as
  well as `fakeFetch`. `exa/fake`, `firecrawl/fake` and `unipile/fake` export `fakeExa`, `fakeFirecrawl` and
  `fakeUnipile`, which answer the calls their clients make; each client's own tests pin its exact requests.
- zod 4 validates provider answers inside the library. It is a dependency, never part of the public types: an answer
  in the wrong shape is a `ProviderHttpError` with code `invalid_response`.

## 0.1.1

- http: follow a redirect that stays on the same origin and keeps the request (307/308, or 301–303 for a GET), at
  most five hops; a redirect to another host is still never followed. Breakcold's universal endpoint redirects a
  signed-in request to its region, which 0.1.0 refused.

## 0.1.0

- errors: shared, coded failures without secret-bearing causes.
- providers: eight provider definitions with existing timing and retry values.
- vault: AES-256-GCM envelope encryption, legacy reads, AAD, key cache and KEK rewrapping.
- oauth: authorization URLs, PKCE, exchange, refresh and revocation through oauth4webapi.
- credentials: locked refresh, version-fenced saves and a 5-second window for a concurrent winner.
- http: ky client with token reuse, timeouts, pacing and capped 429 retries.
- webhooks: data-driven HMAC verification and bounded raw-body reads.
- testing: fetch scripts, memory stores and locks, and a real-store contract check.
