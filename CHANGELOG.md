# Changelog

> [!NOTE]
> **Full release history.** Entries are ordered newest-first, with migration notes next to every breaking change.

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
  It adds the authorization time, a key verification flag and a partial account lookup index. See the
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

- Changed: revoke follows one standard, OAuth 2.0 Token Revocation (RFC 7009 §2.1), written in CONTRIBUTING.md and the
  design: an entry declares a revoke wherever the provider documents one, refresh token first, with the client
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
  Kustomer (user), Thinkific, Todoist and Zendesk, whose endpoints take only that token (the waiting list records the
  refresh token each may leave live).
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

- New: a page per provider, `docs/providers/<id>.md`, generated from its entry by `pnpm providers` and linked from
  `docs/providers.md`: its tier and docs, each sign-in's fields and who fills each, its consent line, scopes, refresh
  and revoke, each operation's request, parameters, what it returns or yields and its paging, and its webhook.
  `pnpm check` fails while a page is missing or differs from its entry, and for a page whose entry is gone.
- Breaking: Cronofy's data centre, Nylas's region, Slack's domain and the production or sandbox host of Square's OAuth 2
  sign-in are fields only the app sets (`app`, below): the handler no longer lists them in `GET providers` or takes them
  from a person, and a start that posts one lands on `value_undeclared`. An app that let its users choose one sets it in
  `oauth` to the value its client is registered for (`oauth: { cronofy: { client, values: { apiHost: 'api-de.cronofy.com' } } }`);
  left unset, the field's default is used (`api.cronofy.com`, `api.us.nylas.com`, `slack.com`, `connect.squareup.com`),
  and a client registered for another value is refused by the provider at consent, not by `integrations()`. Connections
  already made keep their stored value. Square's personal access token still asks the person for its environment.
- Breaking: Remote's production or sandbox host is a field only its OAuth 2 sign-in's app sets (`app`): Remote sets a
  partner's environment by the host called and the credentials provisioned. The handler no longer lists it for that
  sign-in or takes it from a person (a start that posts one lands on `value_undeclared`). An app that offers Remote's
  OAuth 2 sign-in sets it in `oauth` (`oauth: { remote: { client, values: { host: 'gateway.remote-sandbox.com' } } }`)
  or gets the default, `gateway.remote.com`. Connections already made keep their stored value. The API token sign-in
  declares its own fields and still asks the person for the environment. Every request the entry sends is unchanged.
- New: `app: true` on a field: a plain field whose value is the app's own OAuth 2 client registration, never the
  person's. The handler never lists it or takes it at the start, and `integrations()` refuses one with no default that
  the config leaves unset, empty or blank (`oauth_value_missing`). It stands only on a plain, required field no key or
  token sign-in reads (refused by the table test, and as `app_field_unplaced` by `integrations()`, `client()` and the
  connects). See [handler](docs/modules/handler.md).
- Breaking: `hubspotClient(...).owners()` returns each owner's HubSpot `id` (`HubSpotOwner` is `{ id, email, name }`),
  the value a deal's `hubspot_owner_id` property holds. An owner whose `id` is not a string is now malformed: skipped and
  reported. `fakeHubSpot`'s `owners` take an `id` each; migrate by adding one to every fake owner.
- New: `0-integrations/postgres`. `postgresStore(query)` and `postgresKeys(query)` are the handler's `ConnectionStore`
  and `Keys` on Postgres, through the app's own client passed as one function, `Query` (one line for `pg` or
  `postgres`): no driver, pool or dependency of the library's. Each method is one statement, every write answered by its
  `returning` rows; expiry is the database's clock; the refresh lock is `lockFrom(postgresKeys(query))`, a lease row,
  never an advisory lock. The tables ship as `0-integrations/postgres.sql`, in a schema of their own, `integrations`,
  for the app's own migration tool to apply (applying it again changes nothing). See [postgres](docs/modules/postgres.md).
- New: `0-integrations/redis`. `redisKeys(command)` is the handler's `Keys` on Redis, through the app's own client passed
  as one function, `Command` (one line for `ioredis` or `redis`): no client or dependency of the library's. An add is
  one `SET … NX EX`, a take one script that reads and deletes in one step; expiry is the server's clock; every key is
  under `integrations:`; a reply of another type is thrown as `redis_reply_unexpected`. Redis 2.6.12 or later.
  Connections stay on Postgres. See [redis](docs/modules/redis.md).
- New: `0-integrations/sync`. `sync({ client, operation, args, from, lock, key, until, onPage })` reads a paged
  operation inside the app's own job (a cron script, a queue worker, a serverless function): from the value the app
  stored, each page handed to `onPage` with its `next`, the next page asked for only once `onPage` returned, and no page
  started after `until` (counted on a clock that never goes back). It answers `{ next, done }`, or `'busy'` while
  another run holds `key`'s lease, which it takes through `lockFrom(keys)` for the time left to `until` and four minutes
  of slack. Requests are sent as a plain walk sends them, retries included. It saves nothing: the app writes a page's
  records and its `next` in one write that advances a revision kept beside the stored value and succeeds only while that
  revision is the one the run read, so a run that lost a race stops. `Checkpoint` is the stored value's type. See
  [sync](docs/modules/sync.md).
- New: `since` on an operation: `{ param }`, the optional `string` `query` or `body` parameter its provider reads as
  "modified after" (or since, or at or after) an ISO 8601 UTC instant. A walk of it that reaches the end can hand back
  a `next` that is not null, `{ page: null, since, call }`, which starts the next pass with that parameter set to a
  bound taken from the pass's first answer: a second before the earlier of the provider's `Date` less the time the
  request took and the app's clock as it was sent, floored to the second. With no `Date` that is an HTTP date the
  bound does not move: the next pass sends this one's, or reads the whole list. The bound is carried across a resume
  (`started`) and sent on
  every page the engine builds in the next pass; on a list that follows the provider's link, a query bound goes on
  the first request and later pages use the link as given. Nothing is read from the records. `sync` needs no new argument, and `from: null` starts
  a full pass. An app's own value of the parameter is sent on a full pass and refused beside a stored bound
  (`param_invalid`). The table test and `client()` accept `since` only on a `cursor` or `last` list (or a link
  list marked `linkCursor: true`, below), never on a required or any other parameter (`since_unplaced`). 7shifts `timePunches.list` declares it. See
  [client](docs/modules/client.md#a-list-that-reads-only-what-changed).
- New: `linkCursor: true` on a `nextUrl` or `linkHeader` paging shape: the provider's link carries a cursor, never a
  page number or an offset. `since` is accepted on such a list too: a `query` bound goes on the first page only, then
  the provider's link is followed as given; a `body` bound is sent on every page. A link that drops the filter makes
  later pages unfiltered: where the provider keeps the cursor's position without it, the pass reads more, never less.
  The mark stands on no other kind: `client()` refuses it there (`link_cursor_unplaced: <name>`), as the table test
  does. Help Scout `customers.list` declares `since` (`modifiedSince`) on a shape of its
  own with the mark. See [entries and engine](docs/design/entries-and-engine.md#since-a-list-bounded-by-modification-time).
- Changed: each page `walk` yields carries `done`, true on a pass's last page, and `sync` reads it: it answers
  `{ next, done: true }` with the last page's `next` (null, or on a `since` list the next pass's start).
- New: `walk(id, args, { from })` on a client reads a paged operation page by page: `{ records, skipped, next }`, where
  `next` is plain JSON to store and hand back as `from`, with the same operation and arguments, to read on after that
  page in another run. It carries what a list that stops at a count has read, so a resumed walk stops there too, and a
  next link in it never holds a query credential. A next value equal to the one the walk started from, or a page equal
  to the one before it, is refused (`cursor_repeated`, `page_repeated`) before that page is handed out. A `from` that
  is not what a walk of the same call wrote, or a next link the walk would no longer write, is `from_invalid` before
  anything is sent: start again from null. `paginate(load, from)` starts at a cursor a page named.
  See [client](docs/modules/client.md#a-walk-that-resumes).
- Breaking: `walk` is the client's own call: an app's own entry with an operation id whose first segment is `walk` is
  refused (by the types, and by `client()` as `operation_clash`). No catalogue entry has one.
- New: `0-integrations/handler`. `integrations(config)` gives an app one Web handler, mounted once at its `baseUrl`, for
  the OAuth 2 start and callback, the key and token connect, webhooks, and a person's connections listed and deleted,
  with `open(entry, connectionId, owner)`, a typed client of a kept connection for its owner (a `token` entry's token
  source kept per connection and secret version, so opening per request asks for one token), and
  `disconnect(connectionId, owner)`, which revokes and deletes it. The start is a POST behind an Origin check; the
  connect in flight is sealed, used once and kept ten minutes, bound to a `__Host-` cookie and to the person who started
  it; a delivery is verified over its raw bytes before its ids are claimed for five minutes, marked handled for a week
  once `onDelivery` returns, and freed when it throws, its error thrown on, so the provider sends it again (a copy
  arriving meanwhile is answered 503 `delivery_in_progress`). `errorResponse` answers a
  provider's refusal, or one of the library's refusals of a person's own input, as its status and code alone, never its
  detail or another error's text; any other error, a refusal of the app's config among them, is thrown. `handler`, `open` and `disconnect` are function properties, so
  `export const GET = app.handler` mounts it. A `keySource` that does not write format 2 is refused
  (`key_format_unsupported`). The OAuth 2 start takes, as a form of at most 2 KiB, the plain values a person types or
  chooses (a Shopify shop, a Zoho data centre): only the fields `GET providers` lists for the entry, those its `oauth`
  values do not set, none on an entry whose host is typed whole (GitLab's, Mattermost's, Pydio Cells'), each held to the
  entry's host pattern or choices; a body that is not empty and not a form is 415 `form_required`, and a refused value lands on `returnTo`
  with its code, keeping nothing and setting no cookie. Every landing names the entry as `provider` and one outcome:
  `connected`, `error`, `provider` and `field` in `returnTo`'s own query are the handler's. A required value with
  no default that the config pins empty or to spaces alone, or a host typed whole it leaves unset, is refused (`oauth_value_missing`). See [handler](docs/modules/handler.md).
- New: what a connect screen needs from the handler. `GET providers` lists an OAuth 2 sign-in's `help`, the line a
  person reads before consenting, as the entry declares it, and leaves it out where there is none. A refusal of a
  field a person fills, `connect_field_required` or `connect_field_invalid`, names it: the key connect answers
  `{ error, field }` and the OAuth 2 start's landing carries `field=<name>`. The name is the entry's own, compared whole and
  never read out of an error's message; every other code is still answered as the code alone.
- New: `0-integrations/screen`, what a connect screen needs to talk to the handler, with no dependency and no DOM:
  `listProviders` and `listConnections`; `connectKey`, a key or token connect that sends each listed field as a secret or
  a plain value by its own mark; `disconnect`; `readLanding`, the outcome on the page a connect lands on and that page's
  URL without the handler's parameters; `controlOf`, the input a listed field needs (a choice with no default opens on
  an empty option); `connectPath`, an OAuth 2 start form's action; and `WORDS` and `wordsFor`, an English line for each
  code and for a screen's own labels (`label:…`), an app's own table read over it. A refusal
  is answered as `{ error, field? }`, never thrown, with `network_failed` and `answer_invalid` for no answer and one
  that is not the handler's (a success of the wrong shape, or a redirect, which no request follows). The handler exports the rows it lists as `ListedProvider` and `ListedConnection`. See
  [screen](docs/modules/screen.md).
- New: `0-integrations/react`, the connect screen for React, unstyled, on `screen`: `<Connect base>` draws the landing,
  the person's connections with a confirmed disconnect, and a form for each provider the handler lists; the hook
  `useIntegrations` and the parts `ProviderForm`, `ConnectionList` and `Landing` draw a layout of the app's own. An
  OAuth 2 form is a plain POST to the start, so it works before the script runs; a key or token form posts too, and is
  sent as JSON by script. Each part takes `className` and marks itself with `data-slot`, `data-state` and
  `data-provider`; the words are `wordsFor`'s, an app's own table passed as `words`. The module is a client module
  (`'use client'`) and renders on a server as its loading state. React (`^18.2.0 || ^19.0.0`) is an optional peer
  dependency; the package's runtime dependencies are unchanged. See [react](docs/modules/react.md).
- New: the `ConnectionStore` seam in `vault`, `{ connections, tenantKeys }`, with `Connection`, `NewConnection` and
  `Connections`: a `SecretStore` that also inserts (a reconnect of the same account answers the kept row), gets, lists
  and removes connections, and never answers a secret; its ids are case-sensitive. `memoryStore()` and
  `checkConnectionStore(store)` in `testing`.
- Breaking: `memoryStores()` is `memoryStore()`, answering `{ connections, tenantKeys }`; its `secrets.put` is
  `connections.insert`. `checkCredentialStore({ secrets, tenantKeys, connectionId, freshTenantId })` is
  `checkConnectionStore(store)`, which also checks insert, get, list and remove and needs no seeded row.
- The reference app is the handler mounted at `/integrations` through a Node bridge, beside its own call route,
  `POST /calls/:provider/:connection/:operation`, which opens the connection for its owner and acts only from the app's
  own origin. The bridge refuses a request target that would read as another authority (`//host`). Its `AppConfig` and
  `stateCookie` are gone.
- New: `Keys`, a store of keys that expire, each taken once, and `lockFrom(keys)` in `credentials`, the lock built on
  it: a lease under a random token, released by its own holder only, so a lease that expired mid-work never frees the
  next holder's. The same store can keep pending connects and seen webhook deliveries.
- New: `keySource(keys)` in `vault`: the app's key-encryption keys by version (32 bytes each, as exactly their
  standard base64 or a `Uint8Array`, copied in and out) as a `KeySource`, the highest version current and format 2
  written. No key, a version that is not a positive integer, or any other key is refused when it is built, the message
  holding no key and no invalid label.
- New: `memoryKeys()` in `testing`, `Keys` in the process's memory, its time read from `Date.now()`; an add whose
  `ttlSeconds` is not a whole number of seconds, 1 or more, rejects with `ttl_invalid`.
- New: `checkKeys(keys)` in `testing`, the contract an app's own `Keys` keeps (add and take, expiry, adds and takes at
  once, keys up to 512 characters and values up to 8 KiB, and the lock built on it), as `checkConnectionStore` is the
  store's.
- Breaking: `memoryLock()` is now `lockFrom(memoryKeys())`, and its lease ends after its `ttlSeconds`, as a shared
  lock's does: a holder still working past it no longer keeps a second caller out. `accessToken`'s refresh lease is
  now the entry's request timeout plus 30 seconds for the read inside the lock and the save (60 by default, was 30);
  past it the lock is a lease like any other.
- New: the `marketing` category's links half: a link shortener's links read and created, and its domains and the
  workspaces a link list or create names, read. A link create is a POST and the link is public at once; no link update
  or delete is declared, and no result is a signed, private, internal, download or upload address or a link creator's
  or owner's contact.
- New: the `marketing` category's referral half, reads only: an affiliate or partner program's programs, partners,
  referrals, commissions and payouts. A partner's name and email are read only on its partners reads, its phone and
  address nowhere, and a referred customer's nowhere; no result is a payout email or method, a tax or VAT id, a bank
  detail, a token, an API key or a secret.
- New entries (links): Bitly (groups, domains, and links listed, read and created; OAuth 2 or the account's access
  token), Dub (links read and created, one page of the list, and its webhook, `hmac`; OAuth 2 or a workspace key),
  Rebrandly (workspaces, domains, and links listed, read and created) and Short.io (domains and links, one page of
  each list, links read and created). Every entry is `declared`.
- New entries (referral): FirstPromoter (campaigns, promoters, referrals, commissions and payouts, and its webhook,
  `token`, on a header the person adds), PartnerStack (groups, partnerships, referred customers and rewards; no payouts
  list) and Rewardful (campaigns, affiliates, referrals, commissions and payouts, and its webhook, `hmac`). Every entry
  is `declared`.
- New: `link` on a download: the engine reads the file's link from the answer and fetches it bare; the link never
  reaches the app. Bynder downloads an asset.
- Seafile and Frame.io download a file (`files.download`).
- Seafile downloads a file as it was at a commit (`versions.download`, through the link its answer names).
- Breaking: an error an app's own `fetch` throws is passed on only where the engine made it (the address guard's
  refusal, `invalid_response`), and on a call an error of the HTTP dependency's own type (ky's `HTTPError`) is still read
  as the provider's answer; anything else is `unavailable` with no message or cause, so no request header reaches an
  app's logs. An app that caught its own `fetch`'s error through a client, by its message or its type, now gets
  `unavailable`, or `redirect_host_answered` on a hop away, and reads its error inside its `fetch`, where it throws
  it. Through a client, the test kit's `fakeFetch` "no route" error now reads `unavailable` too.
- New entries: 13 providers, each with the operations of its category's template the engine can say (what waits is
  in the waiting list): hr (certn, hibob, lattice, oysterhr, teachable, thinkific), finance (mercury, wise), crm (keap),
  marketing (encharge, flodesk), code (netlify) and analytics (metabasekey). Every entry is `declared`. Each signs in
  with a key or token kept to the account's own use, its help opening "For your own …"; Flodesk connects with OAuth 2
  first, its client issued once Flodesk accepts the partner's application. Wise reads its profiles and balances; Keap
  creates a contact, Flodesk adds or updates a subscriber with nothing sent to them, and Netlify starts a draft build
  that is never published. Metabase (API key) is a Metabase group's API key in `X-API-Key`, beside `metabase`'s
  password session, and declares its sign-in and no operation.
- ShipBob connects with OAuth 2 first: its code is posted to the app's callback (`response_mode=form_post`), with
  PKCE, six read scopes and `offline_access`; the personal access token stays second. Its entry now lists OAuth 2
  first: an app that used `shipbob` for its token names that sign-in, `signInWith(shipbob, 'key')`.
- Shippo and Easyship take their own API key as a second sign-in ("For your own … account"), beside their partner
  OAuth 2; Shippo's is sent as `ShippoToken`.
- Squarespace connects with OAuth 2 first (its client taken live after Squarespace's review), the key second, for your
  own site. Its entry now lists OAuth 2 first: an app that used `squarespace` for its key names that sign-in,
  `signInWith(squarespace, 'key')`. It reads customers from its Contacts API (`customers.list`, `customers.get`; the
  OAuth 2 sign-in asks `website.contacts.read` of every connection) and verifies its webhook (HMAC-SHA256 under the
  subscription's hex secret).
- Thinkific connects with OAuth 2 first, on the site's own host (`https://{subdomain}.thinkific.com`, the subdomain
  typed) beside the fixed API host: PKCE, the client by Basic, a JSON token request and a refresh token that works once;
  the app sets its scopes in Thinkific's Partner Portal. The API Access Token stays second, for your own site. Its entry
  now lists OAuth 2 first: an app that used `thinkific` for its token names that sign-in,
  `signInWith(thinkific, 'key')`.
- Wix reads customers from its Contacts API (`customers.list`, `customers.get`; the key needs Read Contacts).
  commercetools reads inventory entries and reviews (`inventory.list`, `reviews.list`, `reviews.get`) under the scope
  it already asks.
- BigCommerce and Gist verify their webhooks by a header the subscriber sets with a secret of its own
  (`x-webhook-token`; Gist's webhooks are on its Premium plans): a true answer vouches for the sender only.
- Tiendanube's `orders.list` takes `created_at_min` and `created_at_max`.
- Visma e-conomic's `accounts.get`, `customers.get` and `invoices.get` answer `null` for a number that does not exist.
- Azure DevOps still asks `.default`: its help now says the app's registration decides what a connection is granted,
  and names the three permissions an app registers (`vso.code_write`, `vso.profile`, `vso.project`).
- New: `publicKey` webhooks, signed with the provider's RSA key (SHA-256 or SHA-512); the app passes the key, or the
  key set it fetched with `keyId` choosing the key; the engine fetches none. Lexware Office verifies its webhooks.
- Breaking: `verifyWebhook` refuses a webhook whose `kind` it does not know (`false`); until now a kind it did not
  recognise fell through to the HMAC verifier (keyed by the secret, SHA-256 by default), so with a provider's public
  key as that secret anyone could sign it. The types admit no other kind; an app's own entry that names one (a wrong
  case, a cast) declares `kind: 'hmac'` where it means the HMAC. Every catalogue entry's kind is known.
- Freshchat, ShipStation and ShipStation API verify their webhooks (`publicKey`, RSA-SHA256). ShipStation's two pick
  the key from the key set the app fetches, check a timestamp within 5 minutes, and read a freight tracking event's
  `data.event_id` as its delivery id.
- New: `unit: 'httpDate'` for a reset header and a webhook timestamp, read as `Retry-After` is. GoCardless waits for
  its stated reset.
- New: a base whose path ends in `/` keeps it for a GraphQL call (Saleor's `/graphql/`). Saleor connects.
- Breaking: a base ending in `/` keeps that `/` on a call with no path (every GraphQL call, a raw `json('')`, an
  operation, identify or revoke with an empty path), whether it is the entry's, a named base or an app's own `baseUrl`:
  `https://test.example/graphql/` is now sent to as written, where its `/` was dropped; pass an app's own without the `/`
  for the old address. Any base whose path ends in `//` is `base_host_refused`, before the token is read.
- Breaking: a cursor walk whose answer names its next page with an object, a list or `true` fails
  (`invalid_response`); it ended quietly after that page. A next value of `0` ends the walk, and beside a truthy
  `more` fails it (`cursor_missing`); it was sent as `0`.
- New: `firstPage` on a paged operation's query or body parameter: the walk sends it on its first request only (a
  filter a provider refuses beside its cursor). BILL's lists take their filters and sort.
- BILL's invoices, chart of accounts, bills and items lists, Anrok's `transactions.list`, Recharge's customers, orders,
  subscriptions and products lists, Squarespace's `orders.list` and Yotpo's orders, customers and products lists take
  their filters on the first page only, as each page refuses them beside its cursor.
- Saleor reads products, orders, customers and warehouses; `products.list` and `products.get` take an optional
  `channel`. A 200 carrying GraphQL `errors` is a failure, and one coded `PermissionDenied` is `rejected`.
- Cloudinary: a 420 is `rate_limited`, carrying its stated reset; a read waits for a reset within the minute and is
  retried once. Its reads are now also retried once after a 408, 429, 500, 502, 503 or 504, or a network failure.
- Klaviyo verifies its system webhook (`Klaviyo-Signature`, over the body then the HTTP-date `Klaviyo-Timestamp`);
  each event's `external_id` is read with `eventIds()`.
- Fixed: the Google and Microsoft calendar modules keep an event whose meeting link the URL parser refuses; in a process
  that had already parsed many URLs, such a link failed the whole events page. Its `provider` is then read from the event
  alone (Google's `google_meet` for a `hangoutLink` or a Meet conference, else its conference solution's name lowercased;
  Microsoft's `teams` for `teamsForBusiness`, else its `onlineMeetingProvider`), and is `unknown` only when the event
  names none.
- Fixed: a walk's next link the URL parser refuses is `invalid_response` (`next_link_foreign`); in a long-running
  process the released version could throw a raw `TypeError` that named the link.
- Fixed: a download's `Location` the URL parser refuses is the redirect answer it is, never followed; in a long-running
  process the released version could throw a raw `TypeError` that named the `Location`.
- Fixed: a redirect is followed as same-origin only on the request's own scheme too: a `Location` such as
  `blob:https://api.example.com/x` shares that host's origin, and the released version followed it carrying the
  credential (such an address reaches no host); it is now handed back on a call, as any redirect not followed, and
  `redirect_refused` on a download.
- New entries: 18 providers, each with the operations of its category's template the engine can say (what waits is
  in the waiting list): sales (smartlead, snovio, woodpecker), crm (streak), mail (mailgun, sparkpost), calendar
  (cronofy, oncehub), meetings (gong, grain, jiminny, tldv), support (drift, gladly, kustomer, userlike), docs
  (helpscoutdocs) and marketing (simpletexting). Every entry is `declared`. Smartlead declares its sign-in and its
  signed webhook, and no operation.
- New: `client(entry, { timeoutMs })` sets each attempt's timeout for that client.
- New: `hosts` on a chosen field: a region's sign-in host and API host chosen together by one value, never mixed.
  Clover connects in Europe and Latin America, commercetools in all five Regions and Cronofy in all six data centres
  (the app sets the data centre its Cronofy client was registered in).
- Breaking: an app's own entry with two fields that each choose a host is `host_split`: keep one choosing field and
  name the other host it fills in that field's `hosts`.
- Breaking: a Clover, commercetools or Cronofy connection kept before its regions came (none of the three is released
  yet) has no `apiHost`, and no default is applied at a call: without it a call, a refresh or a token request is
  `template_missing` and sends nothing (a blank or `null` one is `base_host_refused`). An app sets `apiHost` on each
  kept connection to the host it used, its field's default: `api.clover.com` for Clover,
  `api.us-central1.gcp.commercetools.com` for commercetools, `api.cronofy.com` for Cronofy.
- New: a typed host under the provider's own domain may stand beside a fixed sign-in host or API host, or beside
  another host the same value fills, when the one typed value fills every typed host and no token a host that is not
  typed issues, at the token URL or at the refresh URL, reaches a typed one. Kustomer's OAuth 2 connects as its own
  entry, its two hosts typed from one value with no fixed host.
- New entries: kustomeruser (support), Kustomer's OAuth 2 as its own entry, acting as the person who signs in:
  conversations, their messages and customers, read, asking Kustomer's customer, conversation and message roles and
  `offline_access`, with no revoke; lightspeedx (ecommerce), Lightspeed Retail (X-Series)'s OAuth 2 on Lightspeed's
  sign-in host and the store's own token host: products, sales, customers and outlets, read. Every entry is `declared`.
- Breaking: every answer but a download is read once and bounded: 256 MiB for a JSON 2xx, 10 MiB for an XML 2xx and
  every error body; past it a 2xx is `invalid_response` and an error is classified by its status and headers alone. An
  error body a retry reads is the one the answer reads, within one timeout.
- Fixed: an app's or a call's own `content-length` and `transfer-encoding` are dropped from every request, as a HEAD's
  already were: the engine frames each body it sends (a file's length is its size), and a request with no body sends neither.
- Breaking: `client()` reads the connection's `values` once, when built: an object the app changes later changes
  nothing it sends.
- Breaking: `client()` reads its `token` option once, where a call first needs it, no longer when it is built: an app
  that changes the option after building the client now sends the token it changed it to.
- New: `tokenSource()` reads the connection's `values` once, when built, so a renewal's secret never goes to a host the
  calls do not use. When built, it checks the entry and the names of the values, and throws what those checks refuse (a
  value it does not declare, hosts that split, an entry it refuses) synchronously, as `client()` does: build the source
  where the app catches a throw. What a value holds (a typed host's port, a blank value) is checked at the first request,
  which rejects (`base_value_invalid` for a host), as a call on the base does; a value that chooses a region's hosts
  is checked when built, by `tokenSource()` and by `client()` alike (`base_host_refused` unless it is exactly one of the
  field's choices, a blank or `null` one included).
- New: a signed entry may declare a download (`result: 'bytes'`); DigitalOcean Spaces, Amazon S3, Backblaze B2,
  Scaleway Object Storage and Tigris download an object (`objects.download`, GetObject). A missing object is
  `not_found`.
- Changed: the derived fake names an uploaded object by its path values and the query values its operation does not
  fix, and an upload that names none is what a download of an unnamed object reads. Google Drive uploads a file
  (`files.create`), and Google Cloud Storage an object (`objects.create`, never over a live object, with no
  `predefinedAcl`); Google Cloud Storage now asks `devstorage.read_write` in place of `devstorage.read_only`.
- Changed: Google Cloud Storage's `devstorage.read_write` reads, adds, replaces and deletes any object the person may,
  in every bucket they reach; it cannot read or change an access control list or an IAM policy. An object it adds is as
  public as the bucket it goes in.
- Breaking: `google` declares no revoke: `revokeGrant(google, …)` sends nothing, and a failed connect no longer revokes
  the fresh grant. Google's revocation ends every grant the person gave the app's project, so that cleanup ended the
  person's other live Google connections; an app that means to end the whole grant calls Google's revoke itself.
  The test fake (`./google/fake`) serves no revoke route.
- New: the `ecommerce` category, reads only: a shop's or seller's products, orders and customers, and its locations,
  inventory, shipments, carriers, subscriptions, reviews and returns where its pages have them; buyer contact data only
  in its customers reads.
- New entries: 30 ecommerce providers (aftership, allegro, bigcommerce, cafe24, clover, commercetools, easypost,
  easyship, loopreturns, loyverse, medusa, mercadolibre, prestashopadmin, printify, recharge, sendcloud, shipbob,
  shipengine, shippo, shipstation, skio, squarespace, sumup, swell, tiendanube, vendure, wix, woocommerce, yotpo,
  zettle). Every entry is `declared`.
- Shopify declares the rest of its reads (orders and customers, beside products) and its webhook (`hmac`), asks
  `read_orders` and `read_customers` beside `read_products`, and takes an existing admin-created app's token as a second
  sign-in.
- Square holds `ecommerce` second, with its orders (`orders.search`, `orders.get`), locations and inventory counts read.
  It now asks `ORDERS_READ` and `INVENTORY_READ` of every connection: a connection made before reads them only once the
  person connects again and consents to the two scopes; its other reads keep working.
- Testing: `kitValues` fills a value the token answer names that the base places in its path (`kit-<name>`, as a
  plain field), and the derived fake's token answer carries it at each path a `save` reads, a list's paths included,
  so the connection's values hold it and the calls go under it. Before, such an entry failed `template_missing`.
- New: `exchangeParams`, fixed values an OAuth 2 code exchange sends. Shopify connects (expiring offline tokens).
- New: an OAuth 2 sign-in may carry a `help` line for the person consenting.
- New: `{appKey}`, the app's own key a provider requires on every call, passed as `appKey` and never kept with a
  connection. Visma e-conomic connects: its account, a customer and a booked invoice, read (`accounts.get`,
  `customers.get`, `invoices.get`).
- New entries: BILL (finance), on a customer's AP & AR sync token, which cannot pay, and the app's developer key as
  `appKey`: customers, invoices, bills, the chart of accounts and items, read; Google Meet (meetings), its own entry on
  Google's sign-in: conference records and their recordings, read, with no revoke; Jira Service Management (support),
  its own entry beside Jira: customer requests and their comments, read; Postscript (marketing), on a shop's Private
  API Key and the app's partner key as `appKey`: subscribers, read; Shopify (ecommerce) and Visma e-conomic (finance),
  as above.
- The OAuth 2 sign-ins of Azure DevOps, Box, Brex, Bynder, Checkr, Deel, Deputy, Dropbox, Employment Hero, Everhour,
  Factorial, Fortnox, Frame.io, FreeAgent, FreshBooks, Front, Google (Gmail and Calendar), Google Cloud Storage, Google
  Drive, Greenhouse, Gusto, Help Scout, Kit, Lever, Mollie, Moneybird, Okta, OneDrive, Pydio Cells, Ramp, Remote, Sage
  Accounting, Salesloft, Timely, Transloadit, TriNet, Webex, Wistia, Xero, Yandex Disk, Zoho Books, Zoho Recruit and
  Zoho WorkDrive carry a `help` line: what the consent reaches beyond the declared operations, or who may give it or
  connect.
- New: an operation may be a `HEAD` read, its result the answer's headers. New: an XML leaf or a header declared
  `'integer'` or `'boolean'` is read as one, canonical forms only. DigitalOcean Spaces reads an object's metadata
  (`objects.get`), and its sizes are integers and `IsTruncated` a boolean; a missing object answers `null`, and so does
  a bucket that no longer exists.
- New: a cursor, `nextUrl` or `linkHeader` walk reads an absent optional records list as an empty page. Google Cloud
  Storage's bucket and object lists walk their pages (their `pageToken` parameters leave, and `objects.list`'s
  `delimiter`, whose folder names a walk does not return).
- Amazon S3, Backblaze B2, Scaleway Object Storage and Tigris read an object's metadata (`objects.get`, a HEAD read). A
  missing object answers `null`, and so does a bucket that no longer exists, since a HEAD's error carries no code; on
  Scaleway, whose pages state no answer for a missing object, both are `not_found`. Amazon S3 and Tigris need
  `s3:GetObject` for it and for a download, Backblaze B2 a key with `readFiles`, as each key's help says; Backblaze
  B2's help now asks first for a key that can only list files and their details. Amazon S3's and Tigris's
  listed `Size` is an integer.
- Square's `customers.list`, `invoices.list`, `payments.list`, `items.list` and `subscriptions.search` walk their pages
  (their `cursor` parameters leave); a list with nothing in it answers no records.
- New: a typed host (`http.host: '*'`) may carry a port and a path prefix (`gitlab.example.com:2443`,
  `example.com/gitlab`); the port is part of the origin, the prefix goes before every path the host fills. GitLab
  connects on another port or under a relative URL. Every typed host's help (Chatwoot, GitLab, Invoice Ninja,
  Mattermost, Metabase, Outline, Pydio Cells, Seafile, Sentry, Zammad, Zulip) says to add its port when it is not
  443, and GitLab's, Mattermost's and Metabase's the path their pages state a server may be installed under
  (Metabase does not officially support one). Metabase's help says it is not for a Metabase Cloud account.
- New: a key sign-in may sign every request with AWS Signature Version 4 (`send: { sigv4 }`). A signed request carries
  no file's bytes: a raw or a multipart file body is refused before the secret is read; a signed download is declared,
  and a signed upload is not. A signed object key may hold several segments (`segments`), each encoded as S3 signs a
  key, and a raw path holding an encoded slash (`%2F`) is refused before the secret is read. A host value no field
  chooses (a bucket) is one lowercase label: a dot or a capital letter is refused before the secret is read, never
  lowercased.
- New: an entry's answers may be XML (`http.xml`), read strictly, every leaf as text but one declared `'integer'` or
  `'boolean'`; an answer and an error body are read up to 10 MiB as received and no further, once for the retry and the
  answer alike, within one `timeoutMs`, and decoded as UTF-8 whatever its `content-type` says; an XML entry's download
  is handed over unread.
- New: an operation may name a fixed base of `http.bases` (`base`): its request and the sign-in's credential go to that
  base, and an app's own `baseUrl` never moves it. OneSignal lists and reads its messages (`messages.list`,
  `messages.get`).
- New: a download answers the platform `Response` with its body unread (`result: 'bytes'`); a path value may hold
  several segments (`segments`), an empty segment, `.` or `..` refused before anything is sent. The call's `signal`
  stops the body for as long as it can be read, once the call has returned too.
- New: a download's redirect to another origin is followed with no credential and none of the entry's, the app's or the
  call's headers, and is never signed; no later hop carries the credential or a signature. A `Location` that holds the
  credential in any form it was sent (on a signed request the access key id, each signature header and its parts too),
  compared as bytes, is refused; an error the other host answers, and any failure of that hop's fetch but an address
  refusal or the caller's abort, is `request_failed`.
- New: `multipart: true` sends an operation's form parameters as parts, a file part from a `Blob`, and a `body`
  parameter of type `'bytes'` sends a file's bytes as the whole body. A file is passed as a `Blob` (a `File` is one),
  never a stream, and a request that carries one is a write: never retried after a 429, a 5xx or a network failure; a
  token renewal (after a 401 answered before the upload's end, too) or a same-origin 307 or 308 sends the same bytes
  again. An upload is never paged.
- New: the `storage` category (file storage and sync, object storage, media and asset storage): its entries declare
  nothing that deletes, overwrites, moves, shares or publishes data, and no result names a link to content.
- New entries: ImageKit, OneDrive (it downloads a file) and Supabase Storage (it lists buckets, uploads a new object and
  downloads one; a path in use is refused, and no `x-upsert` header is sent).
- Supabase Storage, OneDrive and ImageKit gain storage operations: Supabase Storage walks a bucket's objects and
  creates a private bucket; OneDrive lists drives, a folder's items and an item's versions and reads an item; ImageKit
  lists and reads files and their versions, reads its usage and creates a folder. ImageKit declares no
  upload: a private file is still served through a named transformation, which carries no signature.
- New entries: 23 storage providers (apivideo, box, brandfolder, bunnystorage, bunnystream, bynder, cloudflarer2,
  cloudinary, couchdrop, dropbox, filescom, frameio, googlecloudstorage, googledrive, imgix, linodeobjects, mux, pydio,
  seafile, transloadit, wistia, yandexdisk, zohoworkdrive), each with its category's operations. Every entry is
  `declared`. None declares anything that deletes, overwrites, moves, shares or publishes data, and no result names a
  link to content but Mux's direct upload URL, a write credential for one new asset.
- DigitalOcean Spaces is a new entry: one bucket per connection, every request signed, and it reads one page of
  ListObjectsV2 (`objects.list`).
- New entries: Amazon S3, Backblaze B2, Scaleway Object Storage and Tigris list a bucket's objects (`objects.list`),
  each one bucket per connection, every request signed. Amazon S3, Backblaze B2 and Tigris walk ListObjectsV2;
  Scaleway reads one page of ListObjects. Tigris also verifies its webhook: the `Authorization` header its
  notifications send, compared whole.
- Hiver adds a note to a conversation (`notes.create`, a multipart body). Salesloft adds a person to a cadence
  (`cadenceMemberships.create`): the cadence's steps then run, and an email step may email the person; its sign-in also
  asks `cadences:write`.
- Testing: `RecordedCall` and a derived fake's `FakeCall` carry a request's raw bytes (`bytes`). A derived fake parses
  a multipart body, keeps each upload's bytes for that object's download, and answers a download with a 302 to a
  second origin that serves the bytes only to a request carrying no credential and, on a signed entry, no signature.
- New for contributors: the end-to-end sweep's bytes step uploads a file's bytes to every entry that declares an upload
  and a download and downloads the same bytes back, checks that an upload answered 429 or 503 is never sent again, and
  that a download cut short is an error.
- Agile CRM's contacts list walks every page by the cursor in its last contact and declares its contacts; a contact
  read declares the contact. An account with no contact ends the walk (an empty 204), and a contact that is not there
  answers `null`.
- Zoho Recruit lists the stages and the statuses mapped to each (`stages.list`; for an account with applications
  enabled, the default pipeline's), paged; its consent also asks `ZohoRecruit.settings.stage.READ`, so a connection
  made before needs a new consent to read them.
- Reply.io's Organization API keys connect: an optional acting user ID is sent as `x-user-id` when given.
- Chatwork's `messages.list` asks for the latest messages, up to 100, on every call (`force: '1'`, which a call states).
- New for contributors: the sweep calls every operation with each fixed value changed and expects it refused with
  nothing sent, and answers each sign-in's first write 429 and expects it reported after the one request: only a call
  marked idempotent is retried.
- New: the derived fake is strict: it answers 400 `invalid_request` to a request that breaks a declared operation's
  literals or leaves out a required parameter.
- New: a plain field may be `optional`; a header that is exactly its value is then sent only when it is given, and an
  entry whose plain fields are all optional takes its calls without `values`. JumpCloud's multi-tenant admins connect.
- New: `noContent: 'null'` reads a 204 with no body as `null`, or as a walk's end, on a read whose page states it;
  Chatwork's messages and contacts lists declare their records.
- Lexware Office, Constant Contact and Deel send their client credentials raw; Linear and Plain check their
  deliveries' age; Breezy HR verifies its webhook.
- New: Checkr's deauthorize ends a connection's link to the app (`revokeGrant`).
- Breaking: an app's `fetch` that resolves with anything but a `Response` (a plain object, an `Error` a wrapper
  returned, a `Map`, a `Request`, no answer at all) fails with `invalid_response` on every call, never read as an
  answer; a JSON call threw the HTTP dependency's own `TypeError` before. A `Response` whose own getters claim a status
  or headers no `Response` holds is `invalid_response` too, where its claim was read. The HTTP dependency is given only
  a bodiless copy the engine made, never the app's own `Response`, whose `clone()` is no longer called.
- Fix: `guardedFetch` closes an answer's connection when its body is cancelled, a read pending or not, and stops the
  request's upload when it is unfinished, as the platform's `fetch` does; an answer read to its end before its upload
  finished stops that upload too. Before, a body that had stalled and was then cancelled (a download the caller stops
  reading, a JSON error body the HTTP dependency stops reading at its timeout) kept its socket open, and an upload
  refused before its end (a 413, a 401) whose whole answer had arrived kept its socket and its upload pending.
- Fix: an answer's text skips one leading byte order mark, on a 2xx, an error and the body a retry rule reads alike,
  so a rule reading a marked body holds as on the answer; a body that opens with two marks is refused on each (a 2xx
  one was read).
- Fix: a webhook declared with only digits between an unchecked timestamp and the body, the URL or the method is
  refused (`{body}{timestamp}`, `{body}0{timestamp}`, `{timestamp}0{body}`, `{url}{timestamp}`), and so is one with the
  URL or the method after the body with only digits between (`{timestamp}{body}{url}`); the body alone directly after
  the timestamp still verifies when it begins with no digit. The catalogue's table test refuses such a template in a
  catalogue entry, and `verifyWebhook` refuses every delivery of an app's own entry that declares one (the types do not
  refuse the template). Such an app declares that webhook only with a checked timestamp, where the provider's page
  states a window (no release had `unchecked`).
- Breaking: a webhook with the body, the URL or the method on both sides of its timestamp is refused, checked or not
  (`{url}.{timestamp}.{body}`, `{url}{timestamp}{body}`): the URL or the body may hold the separator and digits, so a
  delivery with bytes moved across the timestamp still verified inside the window. The catalogue's table test refuses
  such a template in a catalogue entry, and `verifyWebhook` refuses every delivery of an app's own entry that declares
  one (the types do not refuse the template). No declared provider signs one.
- Fix: a webhook timestamp read as epoch digits is `0` or begins with no `0`; one that begins with `0` is refused, so
  a body's trailing zeros cannot move into a timestamp signed directly after it. An app's own entry needs no change:
  only a provider that wrote its epoch with a leading `0` would be refused, and no declared provider does.
- Fix: `verifyWebhook` copies a delivery's body once, into memory of its own, and the first-byte check, the signature
  and a body time read that copy: a buffer the app shares and rewrites, a `rawBody` getter, or a body whose `valueOf`,
  getters or methods hand over other or shared memory, cannot hand them different bytes. `challengeAnswer` echoes and
  verifies one such copy. A `rawBody` is a `Uint8Array`, a `Buffer`, an `ArrayBuffer`, or a string read as UTF-8;
  memory another thread may change (a `SharedArrayBuffer`, or a view over one) and anything else (a list, a `DataView`)
  is `false`, and null for `challengeAnswer`, `eventIds` and a body `deliveryId` (a header one reads no body).
- New: a webhook timestamp may be read from the signed body (`timestamp.path`) where the page asks a check of it;
  Toggl Track checks its deliveries' age.
- New: `clientAuth: 'basicRaw'` sends an OAuth 2 client's id and secret raw in HTTP Basic, where the provider's page
  says so; a client id holding `:` is refused before the secret is read. Remote is a new entry.
- New: a sign-in host chosen from a field's list may stand beside an API host the token answer names; an OAuth 2
  sign-in may say how its token travels (`send`: a header or Basic, never the query, which an entry built without the
  types is refused before the token is read: `oauth_send_query`).
- New: `{clientId}`, the app's OAuth client id, fills an authorize URL's path segment and an `http.headers` value;
  `client()` takes `clientId` for an entry whose headers name it. Deel and Checkr are new entries; Deel's refresh sends
  the app's redirect URI again, so an app passes its `redirectUri` to `refreshGrant` for Deel (the type of Deel's entry
  requires it).
- New: a later sign-in may declare its own `save`; Pipedrive's API token is its second sign-in
  (`signInWith(pipedrive, 'key')`).
- Fix: a credential template (`send`) is filled from the plain values with a stand-in token before a connect reads a
  secret or exchanges a code, and before a client reads its token: a missing value is `template_missing`, and a value
  or a template's own text the transport cannot carry (a CR, an LF, a NUL, a character past U+00FF) is
  `header_value_invalid` (it was `request_failed`, after the token was read). A call's other headers are set before its
  token is read.
- Fix: a `token` sign-in's token function checks every URL of the entry, with the saved values it is given (a stand-in
  only for one absent), its headers and its credential template before it reads a secret or sends its token request,
  and reads no value but a declared plain or saved one, once. A token request's and a `client` revoke's body is filled
  with stand-ins for its secrets first, so a plain value missing is refused before a secret is read; a connect's finish
  checks the callback before the client id, and the verifier before the client secret or the code.
- Fix: each step reads what it is given once, at its top, and checks it before a secret is read: a call's body is
  sent as the bytes first serialized, on a redirect or a retry too; a header name the transport refuses is refused before
  the secret, a credential header's as `header_value_invalid`, a token request's or a `client` revoke's as
  `request_failed`; a saved value given as `undefined` is checked as given; a GET given a body, or a GET walk whose cursor
  goes in the body, is `request_failed` before the token is read (a GET operation paged so is `paging_unplaced`); a
  blank OAuth 2 client id is `template_missing` before a credential is read, and an exchange's or a finish's redirect
  URI that is no string, or blank, `redirect_uri_required`; a walk's JSON body is the bytes a call sends, a raw string
  or a number no double holds included, and one that serializes to nothing goes with no bytes under JSON's type.
- New: `oauth2.repeat` sends an authorize parameter again on the token requests: `scope` on the code exchange and the
  refresh, `redirect_uri` on the refresh, which then takes the app's `redirectUri` (`refreshGrant(entry, client,
  refreshToken, { values, redirectUri, fetch? })`).
- Breaking: Zendesk's code exchange and every refresh send the entry's scopes (`scopes.default`), as its page
  requires, and a grant that lacks one is refused at connect (`scope_missing`). `authorizeUrl` asked any other set for
  Zendesk, the same scopes reordered included, throws `scopes_fixed: zendesk`: an app asks `scopes.default` (as
  `startConnect` does), and reconnects a connection made with other scopes, whose refresh now names scopes its grant
  may lack.
- New: Zoho Books is a new entry: OAuth 2 per data centre (the consent on accounts.zoho.com, the token requests on the
  chosen Zoho Accounts host, calls on the token answer's `api_domain`; an app registers its client in Zoho's US centre
  and enables Multi DC for the other centres); its accounting half: contacts list, get and create (names and
  addresses), invoices list and get, the chart of accounts, bills list and get, items and taxes, each with a required
  `organization_id`.
- New: Zoho CRM is a new entry: OAuth 2 for its US and EU data centres (the consent on accounts.zoho.com, the token
  requests on the chosen Zoho Accounts host, calls on the token answer's `api_domain`), contacts list and get, accounts
  and deals read.
- New: Harvest's personal access token is its second sign-in (`signInWith(harvest, 'key')`), for your own account,
  with the account id typed beside it.
- Breaking: GitLab's and FreshBooks' refresh sends the app's redirect URI again, as their pages ask (GitLab's must match
  the authorization request's; FreshBooks builds its refresh from the exchange's template): an app passes its
  `redirectUri` to `refreshGrant` for either, the one each connection was made with. A wrapper typed over any entry
  passes it on every refresh: the type requires it only on an entry narrowed to one that repeats it, and an entry that
  does not ignores it. A different one is answered `invalid_grant`, which the engine reads as a revoked grant:
  `refreshGrant` throws `GrantRevoked`, and so does `accessToken` when no newer grant was saved in its 5-second
  re-read; nothing is deleted.
- Breaking: a `nextUrl` walk may end on a `more` flag. Recurly's lists now walk every page and return an async
  iterator of records: an app reads them with `for await` where it read `data`, `has_more` and `next` before.
- New: `json: true` sends `{}` on a declared request with no body parameter (identify, a request revoke, an
  operation).
- New entries: Anrok (finance): customers (list, get, create), transactions (list, get), products and product tax
  categories. Every request is a POST with a JSON body, `{}` where none is named.
- Unthread's and Ortto's identify send `{}` as their JSON body, as their pages give that request a JSON object body.
  Nothing an app calls or reads changes.
- Constant Contact retries a read's 429 once, after its `Retry-After`, else a second (one past the engine's 60-second
  cap is reported), unless it is the day's quota (`error_key` `quota_exceeded`), which is still reported at once
  (`rate_limited`); before, every 429 was reported at once. A read's 408, 500, 502, 503 or 504 (a 501 or a 505 is
  reported at once) or dropped connection is now retried once too. An app that retried a read's per-second 429 itself
  may stop: such a read now answers after that wait, or fails after the library's one retry.
- New: a webhook may sign a timestamp whose age it never compares (`timestamp.unchecked`), where the page asks no check;
  the timestamp must still be epoch digits (15 at most), and any other text is refused. A replay of the same bytes then
  verifies: an app dedupes on `deliveryId` where the entry declares one. Qonto and Dixa verify their webhooks.
- New: `webhook.between` reads a signature header that carries several signatures, any of which may match; Orb and
  Paddle verify their webhooks, a secret rotation included. A header sent as several lines is read as the platform
  joins them, with `, `; with another separator only what that separator splits is compared.
- Breaking: Close's webhook no longer refuses a delivery older than 300 seconds: its page asks no check
  (`timestamp.unchecked`). It signs its timestamp directly before the body, so a body that begins with a digit is
  refused: the timestamp is digits only, and the two cannot trade bytes. The guard covers only that order: a recipe
  that signs `{body}{timestamp}` with nothing between them is not guarded, and no entry declares one. Close names no
  delivery id: a replay of the same bytes verifies. An app that must not act twice keeps its own record of the
  deliveries it handled. Close's event log, which keeps events for 30 days, is where an app recovers events it missed.
- Breaking: Breakcold's webhook no longer refuses a delivery older than 300 seconds: its page asks no check
  (`timestamp.unchecked`). An app dedupes on `deliveryId` (the signed body's `eventId`).
- Breaking: Customer.io's webhook no longer refuses a delivery older than 300 seconds: its page asks no check
  (`timestamp.unchecked`). An app dedupes on `deliveryId` (the signed body's `event_id`).
- New: Typefully verifies its webhook (`X-Typefully-Signature`, `sha256=` and the hex HMAC-SHA256 of
  `{timestamp}.{body}`), its timestamp checked within the library's 300 seconds: its page asks for a recent one and
  states no window. It names no delivery id.
- New entries: 15 hr providers, the people half (alexishr, bamboohr, employmenthero, factorial, gusto, humaans,
  jumpcloud, justworks, kenjo, officient, okta, onelogin, paychex, personio, trinet), each with its category's
  operations. Every entry is `declared`. None declares anything that acts on a person or pays, and no result holds
  sensitive personal data.
- New entries: 10 hr providers, the recruiting half (ashby, breezyhr, greenhouse, lever, pinpoint, recruitee,
  smartrecruiters, teamtailor, workable, zohorecruit), each with its category's operations. Every entry is `declared`.
  None declares anything that acts on a person or pays, and no result holds sensitive personal data.
- New entries: 9 hr providers, the time half (clockify, connecteam, deputy, everhour, homebase, hubstaff, sevenshifts,
  timely, toggl), each with its category's operations. Every entry is `declared`. None declares anything that acts on
  a person or pays, and no result holds sensitive personal data.
- New entries: 4 hr providers, the performance and learning half (bonusly, cultureamp, threesixtylearning, workleap),
  each with its category's operations. Every entry is `declared`. None declares anything that acts on a person or
  pays, and no result holds sensitive personal data.
- Deel and Checkr declare their hr operations. Deel, the people half: people (list, walked by offset, and get),
  organization structures, working locations, and a person's time-off requests and policies. It asks `time-off:read`
  beside its other read scopes, so an app's existing OAuth 2 connections consent again, and an organization token needs
  `time-off:read`, to read time off. A 429 is retried after a second, and its webhook verifies (`x-deel-signature`, the
  hex HMAC-SHA256 of `POST` and the body; no delivery id). Checkr, the background-check half: candidates (list, walked
  to its `count`, and get), each with its `report_ids` and `uri`; `created_at`, no key of Checkr's candidate, is no
  longer read. A 429 is retried after 2 seconds, and its webhook verifies (`x-checkr-signature`, the delivery id the
  body's `id`).
- Deputy signs in with OAuth 2 first, a client set up in Deputy's Once area: the token answer names the install, kept as
  `endpoint`, and the exchange and the refresh send `scope` and `redirect_uri` again, so an app passes its `redirectUri`
  to `refreshGrant` for Deputy. The permanent token is its second sign-in: an app that uses it connects and builds its
  client with `signInWith(deputy, 'key')`, with the same `host` and `accessToken` values; the plain entry now reads
  OAuth 2, and a client built from it refuses `host` (`value_undeclared`).
- Breaking: Stripe sends `Stripe-Version: 2026-11-18.endive` on every request. Its sign-in check (`GET /v1/balance`)
  now carries it; an app's own raw calls through the library get this version instead of the account's default. An
  app that needs another version on a call passes its own `stripe-version` header on that call, which overrides it.
  Webhook payloads keep the endpoint's version.
- New entries: 45 finance providers (avalara, baremetrics, braintree, brex, chargebee, chargeover, chartmogul,
  donorbox, fastspring, fattureincloud, flutterwave, fortnox, freeagent, freshbooks, givebutter, gocardless, harvest,
  holded, invoiceninja, lago, lexware, maxio, mercadopago, mollie, moneybird, orb, paddle, patreon, payhawk, pennylane,
  pleo, polar, qonto, ramp, razorpay, recurly, revenuecat, sage, sevdesk, spendesk, square, taxjar, xendit, xero,
  zuora), each with its category's operations. Every entry is `declared`.
- Stripe and PayPal declare their finance operations. Stripe: customers (list by `email`, get, create, update),
  invoices (list, get, and a draft create: `auto_advance` is the literal `false`), charges, subscriptions and products,
  every list walked by `starting_after` while `has_more`; its key's help names the permissions these calls need.
  PayPal: invoices (list, get, a create that is always a draft), Transaction Search's `transactions.list`,
  subscriptions (list, get) and Catalog Products' `products.list`; an error's code is read from `name`, and its
  secret's help says the credential is for your own PayPal account.
- QuickBooks Online declares its finance half: customers (list, get, a create that names a customer, a sparse update),
  invoices (list, get), accounts, bills (list, get), items and tax rates. Each list answers one page of at most 1,000.
  Every call, the existing `customers.get` included, now retries a 429 once after 60 seconds and names an error by its
  `Fault` code (its fault type where it gives none); a 200 holding a `Fault`, at the top or inside a query's answer, is
  an error (`request_failed`).
- Fix: a numeric body delivery id that is no non-negative safe integer reads as none (`deliveryId()` answers null),
  never a rounded or `Infinity` id.
- New: `deliveryId.each` and `eventIds()` give each event's id in a delivery that holds many; EmailOctopus and Kit
  declare them. `fakeDelivery` writes two events there (a handshake stays the challenge), and the reference app dedupes
  such a delivery event by event.
- New: `http.headers` values are templates over the plain fields and the `save` keys, a saved one sent on every call
  after identify; a filled value outside printable ASCII, the template's own characters included, is
  `header_value_invalid`, nothing sent. For such an entry an app passes the connection's saved `values` to
  `client()`, as for a templated base. Demio is a new entry.
  `fakeProvider` answers 401 when a templated header differs from the one the engine fills, compared as `Headers`
  sends it (a saved one checked on operations alone), and a `token` entry's token request 400 without its plain
  templated headers or with one naming a saved value.
- Breaking: an app's own entry whose `http.headers` value holds a brace pair (a JSON literal such as `{"a":1}`) is now
  a template, and every call fails with `template_missing`; before, it was sent as written. Write such a value without
  braces, or send it as the app's own `headers`.
- New: `http.retry.unless` names answers never retried (a 401 one names is not renewed and sent again either);
  HubSpot's and MeetGeek's daily 429, Notion's blocked connection and Stripe's `Stripe-Should-Retry: false` are
  reported at once.
- Fix: MeetGeek reports a daily 429 (the body's `unit: "day"`, Free and Pro's 100 requests a day) at once; a minute's
  429 still waits its window (`http.retry.unless`).
- Fix: Notion never retries a 429 whose `additional_data.rate_limit_reason` is `public_api_request_blocked` ("Retrying
  won't help"); every other 429 and the 529 are retried as before.
- Fix: Stripe never retries an answer with `Stripe-Should-Retry: false`, whatever its status.
- New: Kit's webhook gives each event's id (`deliveryId: { each: 'events', body: ['id'] }`): read them with
  `eventIds()`; `deliveryId()` stays null, as Kit says to dedupe each event, not the delivery.
- Affinity: a 429 waits the reset of the limit whose remaining count is 0: the account's monthly limit is reported at
  once with its reset (`x-ratelimit-limit-org-reset`), the user's per-minute limit waits `x-ratelimit-limit-user-reset`;
  a 429 that names neither (the concurrent limit) is retried once after a second, no longer after the user's reset.
- SurveyMonkey: a 429 is retried now: one whose per-minute remaining count is 0 waits that minute's reset, one whose
  daily count is 0 is reported with the day's reset, any other after a second; a 5xx is retried once too.
- Brevo: the webhook is declared: `verifyWebhook` compares the `client-secret` request header the app sets on the
  webhook (Create or Update a webhook, `headers`) with its secret. Nothing is signed and no delivery id is read.
- New: Confluence, on a member's OAuth 2 (3LO) grant (pages listed, read, created and updated; spaces listed). Its
  lists answer one page: pass back the `cursor` of the answer's `_links.next`.
- New entries: Confluence (docs), Demio (meetings).
- Breaking: a `page` or `offset` walk may send its first value (`first`); Postmark's `messages.list` returns an async
  iterator of records and loses its `offset` parameter; Postmark refuses a request whose `count` plus `offset` passes
  10,000, so its walk can fail before it has read 10,000 messages. `first` and `zeroBased` are never together, and
  `first`, `zeroBased` and `total` stand only on the kinds that read them: `defineProvider` refuses any other, and the
  walk and `fakeProvider` read one there as the key left out.
- Breaking: a `records` path names an optional key without its `?` and reads a list element by its index; Plain's
  `timelineEntries.list` and monday.com's `items.list` return an async iterator of records and lose their `after` and
  `cursor` variables, and Plain's needs `first`; a thread that does not exist, or a monday.com page that holds no
  board, is `invalid_response`.
- Breaking: an `offset` walk may stop at the answer's count (`total`), and with a `total`, on `page` as on `offset`, a
  missing or null list is an empty page on the page that meets the count (before it, still `invalid_response`): the
  `page` lists of Campaign Monitor, eDesk, Freshdesk, Freshservice, HappyFox, Sender, Smartsheet, Typeform and ZoomInfo
  now end there where they failed. Mailchimp's `members.list` and `campaigns.list` return an async iterator of records,
  not one page, and lose their `offset` parameter; an empty page before the answer's `total_items`, or a page without
  it, is `invalid_response`.
- Breaking: RocketReach's `people.search` and `companies.search` return an async iterator of records, not one page
  (`for await (const person of api.people.search({ query, page_size: 100 }))`), and lose their `start` parameter: the
  walk sends `start` from 1. Each page is a metered search; past 10,000 results the provider's error ends the walk.
- Breaking: Brevo's `emails.list` returns an async iterator of records, not one page
  (`for await (const email of api.emails.list({ email }))`), walking `offset` to the answer's `count`; it loses its
  `offset` parameter. An empty page before the count, or a page without it, is `invalid_response`.
- Breaking: Formstack's `forms.list` and `submissions.list` return an async iterator of records, not one page
  (`for await (const form of api.forms.list())`), walking `pageNumber` to the answer's `page.totalPages`; both lose
  their `pageNumber` parameter. An empty page before the count, or a page without it, is `invalid_response`.
- Breaking: Mailchimp's `lists.list` stops at the answer's `total_items`, HelpCrunch's `chats.list` at `meta.total`
  and its `messages.list` and `customers.list` at `total`, lemlist's `contacts.list` at `total` and OneSignal's
  `segments.list` at `total_count`, with no request past the last page. An empty page before the count, which ended
  the walk, or a page without the count, which the walk read, is now `invalid_response`. lemlist answers 400
  (`PAGE_WINDOW_TOO_LARGE`) to a request whose `limit` plus `offset` passes 10,000, so its walk can fail before it has
  read 10,000 contacts.
- For contributors: `pnpm e2e` builds the package and runs the end-to-end suite in `e2e/` against the build, by the
  package's own name: a sweep that plays every sign-in of every entry through a reference app
  (`examples/reference-app`) over real sockets on 127.0.0.1, and one file per engine mechanism. `pnpm consumer` packs
  the package, installs the tarball as a consumer would (from the local store first, fetching only what it lacks), imports every subpath, type-checks a consumer file that names every
  subpath's types and checks that no declaration names zod. CI runs both as a job of their own, beside `pnpm check`, and before a release.
- Breaking: `fakeProvider` answers every declared operation the app leaves out, from its `result` (each type name a
  kit value, a literal itself, a list one element, `{}` with no result); a paged one answers two pages by its shape,
  then ends. An answer on identify's request also holds identify's answer (an `account` given wins at its own keys,
  over the app's answer or the derived one), and a saved value `values` leaves out is the
  one the fake answers, so an entry whose base takes a saved id (AWeber's `{accountId}`) needs none given. An app's own
  answer still wins. An app's test that expected an operation it did not answer to fail (`fakeFetch: no route`) now
  answers it itself, `() => undefined` for a 404.
- Breaking: a fake's operation function is handed its request's `url` (`FakeCall.url`, required), so an answer can name
  its next page; a test that builds a `FakeCall` by hand gives it one.
- Fix: the derived fake compares a `token` entry's request and a revoke the app's client signs by their content type
  and the entry's own `http.headers` too, as the engine sends them, beside the Basic and the body: GitHub's JSON revoke
  labelled `text/plain`, or sent without its API version header, is now 401 `invalid_client`.
- New: `fakeProvider`'s `expiresIn` sets the token answers' `expires_in` (3600 by default): a short one drives a refresh.
- Breaking: a derived fake grants a code only after its authorize URL was asked for it: the URL answers a 302 to the
  `redirect_uri` with the `code` and the `state` for the client's `client_id` and, unless PKCE is off, an S256
  `code_challenge`, and the token URL grants that code once, to the same `redirect_uri` and a `code_verifier` whose
  S256 is that challenge. Each authorize request issues its own code (`code` first, then `<code>-2` and on), so a
  second consent neither revives a spent code nor rebinds one still pending. An app's test that exchanged `kit-code` directly first fetches `start.url` on the fake (the
  OAuth example in `testing` shows it); a wrong verifier, another redirect URI and a code used twice are `rejected`.
- Breaking: the derived fake's authorize URL also refuses (400 `invalid_request`) a `scope` other than the entry's
  default scopes, joined as it declares, and a `redirect_uri` that is no URL. An app's test that builds its own
  authorize URL asks for the entry's scopes, as `startConnect` does. A path a declaration names through `__proto__`
  is written as an own key, and an operation named like an object method (`toString`) is derived, never answered by
  the method.
- New: `fakeDelivery(webhook, { url, body?, at?, challenge? })` in `testing`: a delivery signed as the webhook
  declares, and the secret to configure, for an app's own webhook route; with `challenge`, the handshake the webhook
  declares, each condition of its `when` met at its body path or in its header, by one value that holds all of them, kept where that field also carries the echo, and there one the engine echoes. The table test now proves every entry's webhook accepts one and refuses it tampered.
- New: `kitValues(entry)` in `testing`: an entry's plain values as the kit fills them, for an app's own test of an entry
  with a host field.
- New: an entry may hold a key sign-in and a token sign-in (OAuth 2 first, then the key, then the token); Brevo adds its
  machine-to-machine token.
- Fix: a token answer is read as RFC 6749 §5.1 reads it: a `scope` of null is none, a list of strings is those scopes,
  and an `id_token` is ignored; PagerDuty's OAuth 2 and Linear's apps created before 1 December 2023 connect.
- Breaking: GetResponse's first sign-in is OAuth 2; its key is `signInWith(getresponse, 'key')`.
- Breaking: a refresh, an RFC 7009 revoke or a `client` revoke answered 429 is `rate_limited` with its wait, read from
  its headers as a call's is, a `rateLimit.when` rule's included (and a 5xx is `unavailable`, whatever rule its
  headers match, carrying its `Retry-After`), never `GrantRevoked` or
  `request_failed`; a `client` revoke's and a request revoke's 3xx, 429 and 5xx are read by their status before the
  body (one that breaks mid-read keeps its status and wait) and are never done,
  whatever code the body names; a `client` revoke's 2xx is done only when the entry's `errors.failed` does not mark it,
  and its `invalid_grant` (in `error` or the entry's own code) only on a 400 or a 401, whatever `errors.revoked` or
  `goneErrors` list; a 2xx naming an RFC 6749 error code is `request_failed` with that code, never done, whatever
  the entry's `errors` rules make of it.
- Fix: `startConnect` and `finishConnect` fill and check every URL the entry declares from the plain values (the base,
  `http.bases`, every OAuth 2 URL, the refresh URL and a revoke's included, a token request's) before the code, the
  client secret or a form secret is read: a bad path value (`..`) in the base or the refresh URL no longer connects,
  and one in a token request's URL (or a value its own answer saves there, which it never has) is refused before the
  secret is read. A value the provider supplies later (one
  `save` keeps, the callback's) is checked when it arrives, the rest of its URL now. A `client` revoke's URL is checked
  with the app's client id, read once by each call, so one it would refuse is refused before the code is read and the
  id checked is the id sent; `{clientId}` in any other URL is `template_missing`.
- New: an OAuth 2 entry may keep a value the callback carries as one path segment of its base
  (`save: { realmId: 'callback.realmId' }`), proven by identify before it is kept; `finishConnect` takes `callback` for
  such an entry. Its placeholder occurs once, as one whole segment of the base's path: one in a query, a `#` part, two
  segments, part of a segment, or beside a `.` or `..` segment (raw or encoded) in the base or identify's path, which
  the URL parser would remove it with, is `callback_refused`.
- Breaking: a revoke may be one request the app's OAuth client signs (`revoke: { client }`); GitHub (the one token a
  connection holds, never the person's other tokens of the app), Acuity Scheduling and Kit revoke their grants, so
  `revokeGrant` needs `client` for them.
- New: Sprout Social adds its machine-to-machine token (client credentials, `scope=organization_id`) as a second
  sign-in, after its API token: `signInWith(sproutsocial, 'token')`, its fields `clientId`, `clientSecret` and
  `customerId`.
- New entry: QuickBooks Online (`finance`): OAuth 2 alone, its company (`realmId`) kept from the callback and proven by
  identify (a 200 holding a `Fault` is refused), and `customers.get`. Production keys need Intuit's app assessment.
  Every entry is `declared`.
- New entry: Constant Contact (`marketing`, the audience half): OAuth 2 alone, its contact lists, contacts (list, get,
  create) and email campaigns (list, get). A new app is private until Constant Contact approves it. Every entry is
  `declared`.
- New: a parameter's type may be a literal (`true`, `'agent'`), at the top level, inside an object or in each list
  element; an argument fits only that value. Missive sends mail (`messages.create`, `drafts.send: true`), naming its
  sender by address only (`from_field: { address }`). A boolean literal goes wherever `boolean` goes (a path, a
  query, a form or a header), and the derived fake answers a call on a shared route with the operation whose literals
  the call holds in its path, query, form, header or JSON body (Missive's send before its draft; GraphQL operations are
  told apart by their query alone); an operation counts as carried only when the call also holds each required key
  inside its object parameters. A shape constant is written `as const`: `defineProvider` refuses a widened `string` or
  `boolean` at compile time, as the `Shape` type did before.
- Breaking: an empty slot of a sparse list argument is checked as an element, as `undefined`: it is `param_invalid`,
  nothing sent, where it was sent as `null`, unless the element's type is `unknown` (still sent as `null`). An app
  passes a list with no holes.
- An entry fixes a value with a literal type; the library's one-value enums became literals, requests unchanged. An
  app's calls do not change at all: each argument's type is the same value as before. An app's own entry may still
  declare a one-value `enum`, which the engine reads as before.
- For contributors: the table test refuses a one-value `enum`, an empty literal, a string literal one edit or a case
  change from a type name (`'strng'`, `'Integer'`), a `nullable` literal parameter, a literal in a `result`, two
  GraphQL operations with one query text. It runs over this library's entries only. The engine checks none of these in
  an app's own entry: an answer holding another value than a `result` literal is `invalid_response` (a paged list
  skips that record).
- Help Scout creates drafts (`drafts.create`), Freshchat conversations as an agent (`conversations.create`, whose first
  message is always the agent's normal message, which reaches the user), Gist a teammate's reply or note
  (`messages.create`).
- Freshchat lists its channels (`channels.list`), the ids a new conversation's `channel_id` takes.
- Breaking: Groove's, eDesk's and LiveAgent's ticket creates no longer offer a spam or deleted status (Groove's
  `state: 'spam'`, eDesk's `status: 'Spam'`, LiveAgent's `status: 'X'` and `'B'`). A call that passes one is a type
  error, and at run time `param_invalid` with nothing sent: an app passes another status (eDesk's is required) or,
  for Groove and LiveAgent, none.
- Re:amaze's conversation create describes its statuses without the spam ones (3 and 9); the entry does not check the
  number.
- New: a host chosen from a field's own `choices` (a URL's whole host, `https://{name}`) may sit beside fixed OAuth 2
  URLs and other chosen hosts; its value is checked against those choices on every send whose URL it fills (a call,
  identify, an authorize URL, an exchange, a refresh, a revoke, a token request), before a credential is read or
  anything is sent.
  Intercom's OAuth 2 sign-in chooses its region's authorize host (`appHost`: `app.intercom.com`, `app.eu.intercom.com`
  or `app.au.intercom.com`), which an EU or Australian workspace signing in with Google needs; its token URL and base
  stay on `api.intercom.io`.
- Breaking: a stored value of a field with `choices` that is not exactly one of them, one differing only in case
  included (`API.EU.INTERCOM.IO`), is `base_host_refused` on every send whose URL it fills (a call, identify, an
  authorize URL, an exchange, a refresh, a revoke, a token request), where its host used to pass because the URL parser
  lowercases it.
  `startConnect` and `finishConnect` already refused it (`connect_field_invalid`), so every connection they made is
  unchanged; an app that stored a value another way stores the choice exactly as written.
- Breaking: a revoke fills and checks its URLs (an RFC 7009 revoke's, a request revoke's base) before it reads a token:
  one given no token whose `values` are missing or refused is `template_missing`, `base_value_invalid` or
  `base_host_refused` where it used to be done. Pass the connection's `values` to every `revokeGrant`.
- Breaking: Intercom's OAuth 2 connections keep `appHost`. `authorizeUrl`, `exchangeCode` and `refreshGrant` need it in
  `values` (`'app.intercom.com'` for a connection made before, the host it signed in on), else `template_missing`
  before anything is sent; `revokeGrant` and `client()` take it, and their calls stay on `api.intercom.io`.
- A `page`, `offset` or `last` walk whose list has the same JSON text as its first page's is `page_repeated`, as one
  with the page before's is: a provider that answers its first page's text again past the end no longer has it yielded
  a second time, or walks on forever. A `last` walk that met its first page's text again now reports `page_repeated`
  where it reported `cursor_repeated`, and a list whose first and a later page have the same JSON text now stops
  there.
- Breaking: a `page` walk may stop at the answer's count (`total: { pages }` or `{ entries }`, read from each answer;
  one missing or not a non-negative whole number, or an empty page before it is reached, is `invalid_response`).
  Smartsheet's `sheets.list` and `rows.list` return an async iterator of records, not one page (`for await (const sheet
  of api.sheets.list())`), walked to `totalPages` and `totalRowCount`. Their `page` argument is gone: an app that paged
  by hand drops its loop.
- Breaking: GraphQL lists page through their variables (`send: { variables }`). Linear's `issues.list` and
  `teams.list` return an async iterator of records, not one page (`for await (const issue of api.issues.list({ teamId
  }))`). Their `after` variable is gone, and `first` is the page size.
- Breaking: a body paging value may sit at a path in the body (`send: { body: 'pagination.cursor' }`). Fellow's
  `recordings.list` returns an async iterator of recordings, not one page (`for await (const recording of
  api.recordings.list())`). Its `pagination` keeps only `page_size`: `cursor` is gone.
- Breaking: a raw `paginate` on a body or `variables` place is `request_failed` before the first request in three
  cases: a form, a JSON body that is no object, or a value on the body path that is no object. A form failed at the
  second request; a body that was no object was replaced from the second page.
- Breaking: ZoomInfo's `contacts.search` and `companies.search` return an async iterator of records, not one page
  (`for await (const contact of api.contacts.search({ data }))`), walked to `meta.page.total`. Their `page[number]`
  argument is gone: an app that paged by hand drops its loop. A search past its 100th page ends on ZoomInfo's refusal.
- Breaking: HappyFox's `tickets.list` and `users.list` return an async iterator of records, not one page
  (`for await (const ticket of api.tickets.list())`), walked to `page_info.page_count`. Their `page` argument is gone.
- Breaking: eDesk's `channels.list` returns an async iterator of channels, not one page
  (`for await (const channel of api.channels.list())`), walked to `paginator.totalItemsCount`. Its `page` argument is
  gone.
- Breaking: Freshdesk's `tickets.search` returns an async iterator of tickets, not one page
  (`for await (const ticket of api.tickets.search({ query }))`), walked to the answer's `total`. Its `page` argument is
  gone. Its page number "should not exceed 10" (300 results); what an 11th page answers, and whether `total` counts
  past it, are not stated.
- Breaking: Freshservice's `tickets.search` returns an async iterator of tickets, not one page
  (`for await (const ticket of api.tickets.search({ query }))`), walked to the answer's `total`. Its `page` argument is
  gone.
- Breaking: Plain's `threads.list`, `threads.search` and `customers.list` return an async iterator of records, not one
  page (`for await (const edge of api.threads.list({ first: 100 }))`). Each record is the connection's edge:
  `edge.node` is the thread or customer, and a search's `edge.node.thread`. Their `after` variable is gone, and
  `first`, the page size, is required: the Relay spec Plain follows reports a next page only when it is sent. A
  thread's `timelineEntries.list` still answers one page.
- Breaking: monday.com's `boards.list` returns an async iterator of boards, not one page (`for await (const board of
  api.boards.list())`). Its `page` variable is gone, and `limit` is the page size.
- Breaking: Intercom's `conversations.search` returns an async iterator of conversations, not one page (`for await
  (const conversation of api.conversations.search({ query }))`). Its `pagination` keeps only `per_page`:
  `starting_after` is gone.
- Breaking: Teamleader Focus's `contacts.list`, `companies.list` and `deals.list` return an async iterator of records,
  not one page (`for await (const contact of api.contacts.list())`). Their `page` keeps only `size`: `number` is gone.
- New entries: 29 marketing providers (activecampaign, attentive, aweber, ayrshare, braze, buffer, buttondown,
  campaignmonitor, customerio, emailoctopus, formstack, getresponse, iterable, jotform, kit, klaviyo, loops, mailchimp,
  mailerlite, omnisend, onesignal, ortto, sender, sproutsocial, surveymonkey, tally, typeform, typefully, zernio), each
  with its category's operations. Every entry is `declared`. Kit declares no broadcast create: its page makes a draft
  only with `send_at: null`, which no type can force. EmailOctopus declares its webhook.
- Mailjet and SendGrid list `marketing`, with its audience operations (Mailjet: `contactLists.list`, `contacts.list`,
  `contacts.get`, `contacts.create`, `contacts.update`, `campaigns.list`, `campaigns.get`; SendGrid: `lists.list`,
  `contacts.search`, `contacts.get`, `contacts.create`, `singleSends.list`, `singleSends.get`). A SendGrid key for these
  needs `marketing.read`, and they serve global users and subusers only: EU subusers cannot use Marketing Campaigns, as
  the region field's help now says.
- Breaking: Mailjet's first category is `marketing`, where it was `mail` (`categories` is `['marketing', 'mail']`, in
  the entry and in `catalogue.json`): an app that groups entries by their first category finds Mailjet under
  `marketing`.
- New entries: 25 support providers (atlas, chatwoot, crisp, customerly, devrev, dixa, edesk, freshchat, freshdesk,
  freshservice, gist, groove, happyfox, helpcrunch, helpwise, hiver, liveagent, plain, pylon, reamaze, thena, trengo,
  unthread, zammad, zendesk), each with its category's operations (Plain its reads only). Every entry is `declared`.
- Front, Help Scout, Missive and Intercom list `support` again, with its operations: Front and Help Scout list it first
  (their home pages lead with support), Missive second (its leads with email). Front gains `conversations.update`,
  `messages.list`, `replies.create`, `comments.create` and `contacts.list`; Help Scout `conversations.update`,
  `threads.list`, `threads.create`, `notes.create` and `customers.list`; Missive `conversations.update`,
  `messages.list` and `contacts.list`; Intercom `conversations.list`, `.search`, `.get`, `.update`, `replies.create`
  and `contacts.list`. A reply (`replies.create`, `threads.create`, Intercom's with `message_type: 'comment'`) reaches
  the customer.
- Breaking: Intercom's requests carry `Intercom-Version: 2.18`, the version its declared operations are read from; it
  overrides the version selected on the app. It is the entry's default: a client built with its own `intercom-version`
  in `headers` sends that one on typed and raw calls alike, and a raw call's own header wins over both.
- Breaking: Help Scout's base is `https://api.helpscout.net`, each path naming its version (`customers.list` is
  `/v3/customers`); its operations send the same URLs as before. An app's raw `json`, `request` and `paginate` paths
  name the version now (`api.json('/v2/users/me')`, where `/users/me` was), and `baseUrl` lost its `/v2`. No sign-in,
  field or host changed, so a stored connection keeps working.
- Breaking: Acuity Scheduling, Bitbucket, Capsule, ClickUp, Close, Gist, Help Scout, HubSpot, Intercom, Jira, Outreach,
  Salesloft, SavvyCal, Teamleader Focus, Todoist and Wrike now send PKCE (S256), as every other OAuth 2 entry does: an
  app hands `finishConnect` the `codeVerifier` `startConnect` returned, and on `0-integrations/oauth` a `pkcePair()`'s
  `challenge` goes to `authorizeUrl` as `codeChallenge` and its `verifier` to `exchangeCode` as `codeVerifier`; without
  them `authorizeUrl` throws `code_challenge_required` and the exchange `code_verifier_required`, nothing sent.
  Refresh and revoke did not change, so a stored connection keeps working. Slack alone keeps `pkce: false`: its page
  states the refusal (`pkce_not_allowed`).

- New: `clientAuth: 'none'`, a public client: the code exchange, the refresh and an RFC 7009 revoke send its
  `client_id` in the body and no secret, even one an untyped caller passes; PKCE is required (an app's entry that
  declares `'none'` beside `pkce: false` throws `pkce_required: <entry id>` before anything is sent); and
  `OAuthClient<typeof entry>` then has no `clientSecret`.
- Firecrawl lists OAuth 2 first, a public client that revokes the whole connection with its refresh token; its API key
  is `signInWith(firecrawl, 'key')`. Breaking: `startConnect(firecrawl)` and `finishConnect(firecrawl, { secret })` on
  the whole entry now connect by OAuth 2 and throw `oauth_options_required` without its options, nothing sent; an app
  connects a key with `signInWith(firecrawl, 'key')`. A stored key's calls send the same `Authorization: Bearer`, and
  its disconnect is `revokeGrant(signInWith(firecrawl, 'key'), …)` (done, nothing sent): on the whole entry it now
  throws `oauth_client_required`, nothing sent. The OAuth 2 sign-in's account is the team its token answer names
  (`team_id`); the key's sign-in still names none.
- New entry: Brevo (`mail`), `emails.list`, `emails.get`, `domains.list` and `emails.create`: OAuth 2 first, a public
  client whose app Brevo reviews before other accounts authorize it, and its API key second, for your own Brevo
  account, `signInWith(brevo, 'key')`. `declared`. A send takes an HTML or a plain-text body, one of them; the list
  takes `startDate` and `endDate`; the domains list returns its `count`, `current_page` and `total_pages`.
- An OAuth 2 error detail never echoes the client's Basic value, also from a request that sent the client in the body.
  The client's secret, the code and the verifier are each read once, so a getter cannot send one value and redact
  another. A public client beside `pkce: false` is also refused before a revoke sent as a request.
- An entry's `authorizeParams` no longer replace a parameter the engine sends (`client_id`, `scope`, `redirect_uri`,
  `state`, `code_challenge`, `code_challenge_method`): an app's own entry that named one sent its value in place of the
  engine's, and now sends the engine's. No catalogue entry names one, and the table refuses it.
- Breaking: a code exchange the server refuses is classified as a `token` sign-in's first request is. A 400, 401 or
  403, and a 200 the entry's `failed` marks, throw `ProviderHttpError` `rejected`, its detail the answer's `error` only
  when that is one of RFC 6749's codes, else null. So a bad, expired or replayed code, or a wrong `redirect_uri` or code
  verifier (`invalid_grant`), is no longer `GrantRevoked`; a wrong client (`invalid_client`), any other OAuth code and
  an answer with no OAuth body at those statuses are no longer `request_failed`; Slack's `ok: false` is `rejected` with
  no detail (its own codes, such as `invalid_code`, are none of RFC 6749's). Any other refusal of the exchange is
  classified as a call's answer is, by the entry's own rules and with the answer's headers as sent: a 404 is
  `not_found`, a 429 `rate_limited` with its wait, a 408 `unavailable`, each `request_failed` before (or `GrantRevoked`
  before, for `invalid_grant` or a code the entry lists as revoked); a 5xx is `unavailable` with its stated wait (it had
  none), or what an entry's rule makes of it. An answer whose body breaks while it is read is `unavailable`, refused
  (it was `request_failed`) or a 200 (it was `invalid_response`). A 200 the entry's `failed` marks takes its detail
  from the body's `error`, as a 400 does, not from `errors.detail`'s path. A first token request, an exchange or a
  `token` sign-in's, no longer reads the entry's own `errors.revoked` list, so an app's own `token` entry that lists a
  code there gets no `GrantRevoked` from it on a first request. An app that caught `GrantRevoked` or `request_failed`
  from `finishConnect` or `exchangeCode` to ask the person to connect again catches `rejected`.
- A first token request's refused answer, an exchange's or a `token` sign-in's, is read up to 10 MiB, the bound a call's
  error body has; a larger one is classified from its status and headers alone, with no detail (a 503 keeps its wait).
  A successful answer is read whole, as before. `readCappedBody` (webhooks) now returns null past its cap without
  waiting for the stream's cancel to settle, so a body handed over as a clone cannot hang it, and a cancel that fails
  is no longer thrown.
- Breaking: an OAuth refusal that carries a `WWW-Authenticate` challenge (Doorkeeper sends one on every error, RFC 6749
  asks for one beside a 401 `invalid_client`) is read from its body as any other refusal is. A refresh refused that way
  with `invalid_grant` or a code the entry lists as revoked is `GrantRevoked`, no longer `request_failed`: the
  connection is gone, and an app handles it as any revoked grant (asks the person to connect again). A revoke refused
  that way with `invalid_grant` is done, no longer `request_failed`; any other such refusal keeps its class and now
  carries its code as detail.
- Webhooks:
  - New: a webhook timestamp may be epoch milliseconds or an ISO 8601 instant (`timestamp.unit`); Zendesk verifies its
    webhooks.
  - New: a challenge may be read from a request header (`echo: { header }`, text only); Front verifies its webhooks,
    answers its validation request and dedupes on the signed event's `payload.id` (the validation request has none).
  - Breaking: a challenge value read from a query or a header is never answered inside JSON: an app's own untyped
    declaration whose query `echo` left out `text` (the type and the table already refused it) was answered as JSON and
    is now null.
  - Breaking: every catalogue entry with a signed webhook (`hmac`, `ed25519`) dedupes on a body path (the table refuses
    a header id there). TidyCal reads `id` from the signed body (was the `tidycal-event-id` header): its page says the
    header carries that same event id, so the value does not change, only where it is read. Breakcold reads `eventId`
    (was `x-webhook-delivery-id`): its page names both "the delivery event id" but does not say they hold the same
    value, so treat it as changed. PagerDuty reads `event.id` (was `x-webhook-id`, "unique to the webhook"): the value
    changes to the event's, the same in every subscription's copy of one event. Where a value changes, a delivery
    first seen before the update and retried after it reads as new. Linear, Sentry, RocketReach and Todoist declare no
    `deliveryId` (no page documents a signed per-delivery id), so `deliveryId()` answers null and an app dedupes them
    on its own key.
  - Breaking: Fireflies declares no `deliveryId`: `event` and `meeting_id` name the meeting, and a resend after its
    notes change carries the same pair, so deduping on it dropped every updated transcript or summary. `deliveryId()`
    answers null; an app dedupes on its own key, for example the event, the meeting id and `reprocessed_at` (absent on a
    first delivery).
  - Breaking: `challengeAnswer(webhook, request, secret)` verifies the request itself unless the entry marks its
    challenge `unsigned`; call it before `verifyWebhook`. Slack's `url_verification` and Discord's PING are answered
    only under a valid signature: with a wrong secret they were answered, and are now null. A value is answered only as
    1 to 512 printable ASCII characters with no space, `<` or `>` (or a finite number as JSON). `Webhook.challenge`'s
    type changed: `echo` may be `{ query }`, and `when` is optional for it.
  - New: a challenge may be answered as text (`text/plain`, `nosniff`, its `content-length`), and read from a query,
    then answered only as text and only on a request with an empty body. Nylas declares its `GET ?challenge=` and
    Fellow its URL verification, both unsigned.
  - New: `basic` webhooks, checked by HTTP Basic credentials (`authorization: Basic <base64 of user:password>`, the
    secret `user:password`; one with no `:` or an empty password accepts nothing). Mailjet, Pipedrive and Postmark
    declare theirs: the app sets the user and password on the webhook (in the URL it registers; Pipedrive's
    `http_auth_user` and `http_auth_password`). Pipedrive dedupes on the body's `meta.version` and `meta.id` (webhooks
    v2; a v1 delivery, whose `meta.id` is the object's, has none), Postmark on `X-PM-Webhook-Trace-Id`.
  - New: a `standard` request with no `webhook-signature` is read under Svix's names, `svix-id`, `svix-timestamp` and
    `svix-signature` (it was `false`); an entry that dedupes on a header reads only that header's set. AgentMail,
    Resend and Fellow declare theirs (AgentMail deduped on the body's `event_id`, Resend and Fellow on `svix-id`), and
    Recall.ai's older accounts' Svix webhooks verify with each endpoint's own secret. Breaking: a `standard` entry
    whose `deliveryId` header is neither `webhook-id` nor `svix-id` accepts nothing (no catalogue entry has one).
  - Krisp declares its webhook as `token` on `authorization`: the person adds an `Authorization` request header
    holding the app's secret in Krisp's webhook settings, and the app passes that value as the secret.
- Requests and paging:
  - An operation that declares no `result` answers `null` for any 2xx with an empty body (whitespace only; a 202 or a
    201 as well as a 204); a body that is not JSON is still `invalid_response`, and so is an empty 2xx to an operation
    with a `result`. SendGrid sends mail (`emails.create`, its 202) and Missive creates drafts (`drafts.create`, its
    201), which never send: `send` and `send_at` are not declared, and a key inside `drafts` the entry does not declare
    is dropped.
  - New: `last` paging reads the next value at `next` in the last record of a page's list, to an empty list (or a falsy
    `more`); `client()` refuses an operation on it whose `records` is not the shape's `list`. Render's `deploys.list`
    and `services.list` walk by `cursor`, Resend's `emails.list` and `domains.list` by `after` while `has_more`,
    Daily's `rooms.list` and `recordings.list` by `starting_after`, and Agile CRM's `deals.list` by the last deal's
    `cursor`.
  - A cursor may be a whole number, sent as a string of its digits in the query or a JSON body: a numeric cursor no
    longer ends a walk after its first page, or throws `cursor_missing` beside a truthy `more`; a negative or
    fractional one is still blank. Vercel's `deployments.list` walks by `pagination.next`, a timestamp, sent as `until`.
  - Breaking: Render's `deploys.list` and `services.list`, Resend's `emails.list` and `domains.list`, Daily's
    `rooms.list` and `recordings.list`, Agile CRM's `deals.list` and Vercel's `deployments.list` return an async
    iterator of records, not one page (`for await (const room of api.rooms.list())`). Their cursor arguments are gone
    (Render's `cursor`, Resend's `after` and `before`, Daily's `starting_after` and `ending_before`, Agile CRM's
    `cursor`, Vercel's `until`): an app that paged by hand drops its loop, reads backward with a one-page `json` call,
    and resumes from a stored cursor with `api.paginate(<shape>, <path>, { query: { <param>: <cursor> } })`.
  - New: `in: 'header'` parameters, sent as a request header over the entry's and the app's, never the credential; a
    value outside printable ASCII is `param_invalid`. `RequestOptions` takes `headers`, and the derived fake hands an
    operation's function the request's `headers` and routes by a required header the request carries. PagerDuty
    creates and updates incidents (`incidents.create`, `incidents.update`) with the `From` header its page requires;
    Cal.com lists event types and bookings (`eventTypes.list`, `bookings.list`, the bookings paged by its cursor), each
    taking the one `cal-api-version` its page fixes as a required argument, sent in place of the entry's; Resend's
    `emails.create` takes an optional `idempotency-key`.
  - Breaking: PagerDuty's OAuth 2 sign-in asks `write` in place of `read`, which the writes need. An app registered for
    Classic User OAuth with `Read` access is set to `Read/Write` (else PagerDuty grants only `openid` and the connect
    fails), and its connections are made again. Its key's help asks for an account API token with full access.
  - New: a wait may be an ISO 8601 time (`unit: 'iso8601'`: `2021-06-15T10:51:23.035+0100`, its zone required), waited
    until that instant. Teamleader waits until its `x-ratelimit-reset`, where it waited a minute. People Data Labs waits
    a read's 429 until its `x-ratelimit-reset` when that is within a minute, and reports a longer one (a day's limit)
    with that wait; a 429 that states no wait is still not retried. A Jira 429 carries its `X-RateLimit-Reset` as its
    wait, or its `Retry-After` when that is later; a read is still retried only after a `Retry-After`, and never before
    the reset (a reset past a minute is reported).
  - A read whose answer a `rateLimit` rule marks is retried as a 429 is (a header `retry.wait` counts on it as on a
    429), never past `maxWaitMs`: Google's 403 `rateLimitExceeded` and `userRateLimitExceeded` after a second, GitHub's
    secondary-limit 403 after its `retry-after`. Notion's 529 `service_overload` is a rate limit: `rate_limited` where
    it was `unavailable`, and a read is retried after its `Retry-After`, else a second.
  - An answer's wait, for the retry and its error alike, is the later of its stated wait (`Retry-After`, else
    `retry.wait`) and the matching `rateLimit` rule's own `wait`. GitHub's primary limit (a 403 or a 429 with
    `x-ratelimit-remaining: 0`) is never sent again before its reset: with a reset past a minute it is reported,
    carrying the reset, where a shorter `Retry-After` was retried and carried. `onlyStated` still asks for a
    `Retry-After` (or `retry.wait`); a rule's own wait alone is carried, not retried. An answer a rule of the entry may
    hold for (Google's, GitHub's, Jira's) has its body read; one whose body does not arrive within `timeoutMs` is not
    retried, and is classified by its status and headers (a 429 `rate_limited` with its `Retry-After`, as before).
  - Google's 403 `quotaExceeded` (Calendar's usage limits, which last hours) is still `rate_limited` but never retried,
    and its error carries only a wait the answer states (it carried a minute no page states).
  - For contributors: a recording keeps a declared wait header holding an ISO 8601 instant the engine reads, as it
    keeps one holding a number; a header holding any other text is still dropped.
- New entries: 24 mail, calendar and meetings providers (acuity, agentmail, avoma, calcom, calendly, circleback, daily,
  fellow, front, gotomeeting, helpscout, krisp, mailjet, meetgeek, missive, nylas, postmark, recallai, resend, savvycal,
  sendgrid, tidycal, webex, whereby), each with its category's operations. Every entry is `declared`.
- New: `errors.detail` reads a numeric code as its digits (a non-negative whole number: `allow`, `revoked` and
  `failed` compare `'2001'`, and a rule's `detail: true` now holds for it); PagerDuty, Smartsheet and Cognism report
  theirs. A path that holds the HTTP status as a number now reads as the code and hides a later path: an app's own
  entry leaves it out, as Google's no longer lists `error.code`.
- New: `in: 'form'` parameters, sent as a form body; Chatwork and Zulip post messages, Agile CRM lists companies. A
  form's `content-type` wins over the entry's and the app's, on a raw `request`, `json` or `paginate` call too. A call
  holds one body: a `json` beside a `form` is refused by the types, and at run time as `request_failed` before it is
  sent, as is a raw `paginate` of a form on a body cursor; a form operation paged by a body cursor is refused
  (`param_paged`). The derived fake hands such an
  operation's function its form body as its fields, each a string.
- Chatwork's OAuth 2 sign-in asks `rooms.messages:write` as well: a client registered with the earlier scopes is
  registered again with the declared ones, or its authorize fails with 5003. A connection made before this change has
  no `rooms.messages:write`: `messages.create` gets `rejected` until the person connects again.
- New: `webhook.secret` decodes a base64 or hex secret before it keys the HMAC; Airtable, Chatwork and Close declare
  their webhooks. The decoding is strict (base64's `=` padding optional), and a key of only zero bytes keys nothing.
- Breaking: a `standard` secret goes through the same decoding. A secret it accepted and now refuses (`false`): one
  holding whitespace (a space or a trailing newline), the URL-safe alphabet (`-`, `_`) or another character outside
  base64, a last character with unused bits set (`YR==`), or one that decodes to only zero bytes, as is now a plain
  `hmac` secret of NUL characters. An unpadded secret is still accepted.
- Intercom lists OAuth 2 first (authorize on its region's `appHost`, the token and every call on api.intercom.io,
  which attempts to route a call to the workspace's region), with no revoke; its access token, on the
  region the person picks, is `signInWith(intercom, 'key')`, sent only to the three regional API hosts. Breaking: a key
  connection that still calls the whole entry with its `apiHost` (`client(intercom, { token, values: { apiHost } })`)
  is now refused (`value_undeclared: intercom apiHost`), nothing sent; an app narrows it with
  `signInWith(intercom, 'key')` for every call.
- Azure DevOps also takes a personal access token, `signInWith(azuredevops, 'key')`: Basic with an empty user, its own
  fields (the organization and the token) and its own credential check (the organization's project list, with no
  account id), since the Profiles API the Entra sign-in identifies with refuses a personal access token. Its help says
  it is for your own scripts and tools. Existing connections change nothing: the entry used whole is its Entra OAuth 2.
- Trello lists OAuth 2.0 (3LO) first, on auth.atlassian.com (PKCE, `prompt=consent`, a JSON token request, scopes
  `read:member:trello offline_access`), its token Bearer on `api.trello.com/1`; its API key and token are
  `signInWith(trello, 'key')`. Breaking: a key connection that still calls the whole entry with its `apiKey`
  (`client(trello, { token, values: { apiKey } })`) is now refused (`value_undeclared: trello apiKey`), nothing sent;
  an app narrows it with `signInWith(trello, 'key')` for every call.
- Freshsales checks the bundle alias host against `*.myfreshworks.com` and `*.freshworks.com`: any other host, a
  Freshsales Classic `<domain>.freshsales.io` included, is refused with `base_host_refused` and nothing is sent, where
  any public host was accepted before, so the entry no longer goes through the address guard by default.
- Honeybadger and PayPal send the credential only to the two API hosts each names (`app.honeybadger.io` and
  `eu-app.honeybadger.io`; `api-m.paypal.com` and `api-m.sandbox.paypal.com`), never another host of their domain: a
  stored `apiHost` outside them is refused with `base_host_refused` before a credential is read, and nothing is sent.
- Slack signs in on commercial Slack or GovSlack: a plain field `domain` (`slack.com`, the default, or `slack-gov.com`)
  gives every Slack URL its host, and `startConnect` and `finishConnect` return it in `values`. Breaking: a Slack
  connection stored before this change passes `values: { domain: 'slack.com' }` (beside `botUserId`) to `client`,
  `refreshGrant` and `revokeGrant`, and to `authorizeUrl` and `exchangeCode` when it calls them itself; without it they
  throw `template_missing: slack {domain}` and send nothing. `slackClient` keeps calling slack.com.
- New entry: Pipedrive (`crm`), OAuth 2 alone (PKCE, Basic client authentication), its calls on the `api_domain` its
  token answer names: persons (list, search, get, create, update), organizations and deals. `declared`.
- For contributors: the recorder refuses, before any request, an entry whose base's host holds a value
  `RECORD_VALUES` does not give as the host alone (never an `https://` origin): a field's, even one with a default or
  choices, or a host the token answer names.
- New: a sign-in after the first may declare its own `fields`, base and host (`http: { baseUrl, host }`, nothing else
  of `http`) and `identify`; `signInWith` puts them in place of the entry's. The engine refuses an app's entry whose
  first sign-in declares one, before anything is sent (`sign_in_own_first: <entry id>`), and `startConnect` now runs
  the host checks for a form too.
- Breaking: a key in `values` that is neither a field of the entry's sign-in nor a `save` key is refused
  (`TypeError('value_undeclared: <entry id> <key>')`) by `client()`, every connect and OAuth 2 step, a refresh, a
  revoke and `tokenSource`, before a credential is read or anything is sent; it was ignored. An app that passes extra
  keys in `values` drops them; the `values` a connection was returned are always accepted.
- Outline lists OAuth 2 first, on app.getoutline.com, and its OAuth 2 revokes the refresh token; its API key, on the
  host the person types, is `signInWith(outline, 'key')`. Breaking: a key connection that still calls the whole entry
  with its `host` (`client(outline, { token, values: { host } })`) is now refused (`value_undeclared: outline host`),
  never sent to app.getoutline.com; an app narrows it with `signInWith(outline, 'key')` for every call.
- A key or token `finishConnect` checks its typed host before it reads a secret from its input, whether or not identify
  sends a request: a host outside `http.host`, or an IPv4 literal under `'*'` in a range the address guard blocks
  (`address_blocked`), or any IPv6 literal (`base_value_invalid`), is refused and nothing is returned to store; before,
  a connection whose identify sent nothing kept the host unchecked.
- New: `http.host` may list several patterns; the filled host must match one. `'*'` stays alone.
- Smartsheet takes its product's host in `apiHost` (`api.smartsheet.com` by default; `api.smartsheetgov.com`,
  `api.smartsheet.eu`, `api.smartsheet.au`). Breaking: a client never applies the default, so an existing connection
  passes `values: { apiHost: 'api.smartsheet.com' }`; without it, its calls are `template_missing`.
- New: an OAuth 2 entry's base may be the host its token answer names, kept by `save` and checked against a declared
  domain at connect (whether or not identify sends a request), before every call and before a refresh whose URL names
  it. The host may come as an https origin (`https://x.example.com`, read as its host); a token answer without one is
  `invalid_response` (`missing_fields`), and one outside the domain is refused; either way the engine attempts to revoke
  the fresh grant (not for an entry marked `reusesGrant`), which reaches the provider only through a revoke URL on a
  fixed host (a revoke sent as a request on the base cannot reach a refused host), reports a failed attempt to
  `onRevokeFailed` and throws the original refusal. Such a host beside one the person types is `host_split`, and with
  `http.host: '*'`, none, or a list with no domain (`[]`, `['*']`), it is refused (`base_host_refused`) before anything
  is sent.
- The refresh URL is filled and checked only when a refresh is sent (the consent URL, the exchange and a revoke no
  longer fill it), and it alone of the OAuth 2 URLs may name a host the token answer names.
- New entry: Wrike (tasks; OAuth 2, on the data centre its token answer names). Every entry is `declared`.
- Every entry's `retry` was read against its provider's rate-limit page: an entry whose pages state no limit status
  declares none, and a number no page states is gone. A positive `Retry-After` still wins wherever one is sent. The
  engine retries an operation of `kind: 'read'` (or a GET with no `kind`), a raw GET or a raw call marked idempotent,
  and identify's request when it is a GET (a POST or GraphQL identify is sent once); a call given the caller's own
  `signal` is never retried. A read below is one of these, and a 5xx one the engine retries, a 500, 502, 503 or 504
  (a 501 or a 505 is reported at once). A rate-limited read now:
  - Affinity: waits its `x-ratelimit-limit-user-reset` header, not one second.
  - Attio: waits a `Retry-After` up to the engine's 60-second cap, no longer 10 seconds.
  - Azure DevOps: waits its `X-RateLimit-Reset` header, not one second.
  - Bitbucket: is retried after its `Retry-After`, else one second, and a 408, a 5xx or a dropped connection on a read
    is now retried once; it was not retried.
  - Breakcold: waits a minute when it names no wait; it retried at once.
  - Capsule: is retried only when its answer states a wait, and waits its `X-RateLimit-Reset` header; it was not
    retried.
  - Chatwork: waits its `x-ratelimit-reset` header, not one second.
  - ClickUp: waits its `X-RateLimit-Reset` header, not one second.
  - Cognism: identify and a raw read wait its `x-rate-limit-reset` header, else a minute, not one second; its four
    typed operations are POSTs, never retried.
  - Discord: is retried only when its answer states a wait, and waits its `retry_after` body field when no
    `Retry-After` is sent; it was not retried.
  - Exa: is retried once, after its `Retry-After` or one second, no longer three times 30 seconds apart, and a 5xx or a
    dropped connection once, not three times; `exaClient`'s search too.
  - Fathom: waits its 60-second window when it names no wait (was five seconds); `fathomClient` too.
  - Figma: is retried after its `Retry-After`, else one second, and a 408, a 5xx or a dropped connection on a read is
    now retried once; it was not retried.
  - Fireflies: is retried only when its answer states a wait, in `Retry-After` or the error's `retryAfter`; it was
    never retried. Only `user()` is such a read, `firefliesClient`'s too when called without a `signal`; every other
    Fireflies call is a GraphQL POST, never retried. The body wait drives a retry on a 429 (or a 408 or a 5xx); a
    GraphQL error that arrives with HTTP 200 is reported at once, its wait carried on the error.
  - Firecrawl: waits a minute when it names no wait (was 30 seconds), and a 429, a 5xx or a dropped connection is
    retried once, not three times; `firecrawlClient`'s map and plain scrape too.
  - Freshsales: waits a minute when it names no wait, not one second.
  - GitBook: waits its `X-RateLimit-Reset` header, not one second.
  - GitHub: is retried only on a 408, 429, 500, 502, 503 or 504, or a secondary-limit 403, that names a positive
    `Retry-After` of at most 60 seconds, and never before a primary limit's reset: such a read is waited and tried once
    more, `githubClient`'s reads too; it was not retried. Every other error status (another 403, a 505) is reported at
    once, with its wait where it names one, and so are a primary limit with no `Retry-After` and a longer wait.
  - GitLab: is retried after its `Retry-After`, else one second, and a 408, a 5xx or a dropped connection on a read is
    now retried once; it was not retried.
  - Google: is retried once, after its `Retry-After` or one second, up to the engine's 60-second cap, and a 5xx or a
    dropped connection once, not twice: no page states the two retries, the 30-second cap or the 5-second wait.
    `googleMailbox`'s Gmail and Calendar reads too.
  - HubSpot: waits its 10-second window when it names no wait (was one second), and waits a stated `Retry-After` up to
    the engine's minute (was reported past 10 seconds); `hubspotClient` too.
  - Instantly: waits a minute when it names no wait, not one second.
  - Intercom: waits its `X-RateLimit-Reset` header, else its 10-second window.
  - LeadIQ: waits a minute when it names no wait, not one second; only a raw GET or a raw call marked idempotent is
    retried (every typed call is a POST).
  - Microsoft: is retried once, after its `Retry-After` (up to the engine's 60-second cap) or one second, and a 5xx or
    a dropped connection once, not twice: no page states the two retries, the 30-second cap or the 5-second wait.
    `graphMailbox`'s reads too.
  - monday.com: is retried only when its answer states a wait, in `Retry-After` or the error's `retry_in_seconds`;
    it was retried after one second without one, and a 5xx that names no wait is no longer retried. The body wait
    drives a retry on a 429 (or a 408 or a 5xx); a GraphQL error that arrives with HTTP 200 is reported at once, its
    wait carried on the error.
  - PayPal: is retried only when its answer names `Retry-After`; it was not retried.
  - People Data Labs: identify and a raw read are retried only when the answer states a wait (a `Retry-After`, or its
    429's ISO 8601 reset), not after one second, and a 5xx that names no wait is no longer retried.
    Its typed operations are writes (searches by POST, enrichments that spend credits), never retried.
  - Render: waits a minute when it names no wait, not one second.
  - Rollbar: waits its `X-Rate-Limit-Remaining-Seconds` header, not one second.
  - Salesloft: waits a minute when it names no wait, and a 408, a 5xx or a dropped connection on a read is now retried
    once; it was not retried.
  - SerpApi: is retried once, after its `Retry-After` or one second (its page names no wait), and a 408, a 5xx or a
    dropped connection on a read is now retried once; it was not retried.
  - Shortcut: waits a minute when it names no wait, not one second.
  - Superhuman Docs: waits its 6-second window when it names no wait, not one second.
  - Teamleader Focus: waits a minute when it names no wait, not one second.
  - Trello: is retried after its 10-second window, and a 408, a 5xx or a dropped connection on a read is now retried
    once; it was not retried.
  - Unipile: is retried only when its answer states a wait: Unipile's own 429 waits its `retry-after` once; a
    provider's 429 with no stated wait is no longer retried (its page: going past a provider's limit "may temporarily
    block the account"), nor is a 5xx that names none (was three retries 30 seconds apart, or a backoff).
    `unipileClient` and `unipileMailbox` too; `deleteAccount()`, an idempotent DELETE, is sent once on a 503 that
    names no wait (it was sent four times, with backoff), and still retried after a short `Retry-After`.
  - Vercel: waits a minute when it names no wait, not one second.
  - Zoom: is retried once, after its `Retry-After` or one second (its page names no wait), and a 408, a 5xx or a
    dropped connection on a read is now retried once; it was not retried.
- New: an operation may declare `anyOf`, sets of arguments of which a call must give one whole. `client()` refuses a
  call that gives none (`param_group_missing: <id>`) before anything is sent, and an `anyOf` path that names no declared
  argument, or an empty set, when the client is built (`param_group_unknown: <id> <path>`). Freshsales, Hunter,
  lemlist, People Data Labs, Reply.io and Salesloft declare their groups.
- Cognism's, LeadIQ's and RocketReach's parameter descriptions no longer say to give at least one input, which no page
  of theirs states; `catalogue.json` carries those descriptions to an app.
- A retry never comes before the provider's stated wait, its `Retry-After` or the entry's `retry.wait`: an answer whose
  stated wait is longer than the entry's `maxWaitMs` is not retried, whatever its status, and its error carries that
  wait. Breaking: such an answer was retried at the cap (HubSpot's hour-long `Retry-After` after 10 seconds); an app
  now gets `rate_limited` with `retryAfterMs` and waits it itself. Every error's `retryAfterMs` is that stated wait: a
  `Retry-After` of 0 no longer hides Breakcold's or Fireflies' body wait.
- New: `retry.wait` reads a wait from a header (seconds, milliseconds or an epoch time; of several headers, the longest
  present; counted on a 429, or an answer a `rateLimit` rule marks) or a body field (on any answer that holds it), and `retry.onlyStated` retries only an
  answer that states its wait, and no network failure. A wait already past, or 0, counts as none (Breakcold's body 0
  now waits its default minute).
- Breaking: `retry.waitFromBody` and a rate-limit rule's `resetAt` are gone. An app's own entry writes
  `retry: { wait: { path, unit } }` and the rule's `wait: { header, unit }`.
- Buildkite and PagerDuty wait their reset headers (PagerDuty a minute when a 429 comes without one); Todoist waits its
  error body's `retry_after`; Jira now retries a read whose answer names `Retry-After`, and no other.
- An authorize URL carries no `scope` when the entry asks for none (Attio, Bitbucket, ClickUp, GitHub, Mattermost,
  Teamleader); it sent an empty `scope=`.
- `authorizeUrl`, `exchangeCode`, `refreshGrant`, `revokeGrant` and `tokenSource` type `values` by the entry, as
  `startConnect` and `finishConnect` do. Breaking for types: for an entry with a plain field (Mattermost's `host`) an
  app must pass `values`, and an undeclared key does not compile; a connection's own `values` may be passed back for
  every entry, and an entry read as a wide `Entry` takes them as optional. The value types (`Plain`, `Kept`, `Entered`,
  `Secrets`, `ValuesOption`, `Wait`) are exported from `0-integrations/catalogue`.
- `fakeProvider` answers an OAuth 2 entry's token, refresh and revoke URLs (with `client` and `code` options) and a
  revoke sent as a request, and of two operations that share a route, the one whose required parameters the request
  carries. A token answer holds the value `values` gives a `save` key that reads it.
- The 28 entries written before every value had to be cited from the provider's documentation are checked against
  their providers' pages.
- Exa's and Firecrawl's `docs` links point to their current pages.
- Breaking: Attio lists OAuth 2 first; its API key is `signInWith(attio, 'key')`.
- Breaking: GitHub lists OAuth 2 first; its personal access token is `signInWith(github, 'key')`.
- GitLab lists OAuth 2 first, on the host the person types; its personal access token is `signInWith(gitlab, 'key')`.
  `client(gitlab, …)` on the whole entry now sends `Authorization: Bearer`; it sent `private-token`, as the key still
  does.
- HubSpot lists a key second, the static auth access token of an app installed in your own account:
  `signInWith(hubspot, 'key')`.
- Figma adds a personal access token second, sent in `X-Figma-Token`: `signInWith(figma, 'key')`.
- Figma's connect identifies with `GET /v1/me` (`id`), no longer the token answer's `user_id_string`, which a key has
  not; Figma does not state the two are equal, so an app that keyed Figma connections by account id should check one.
  Its default scope is `current_user:read` alone: for more, an app derives an entry,
  `defineProvider({ ...figma, scopes: { default: ['current_user:read', …] } })`.
- Aircall, Apollo, Fathom, Firecrawl, Intercom, Notion and Stripe's key fields gain a `help` naming which credential to
  paste.
- Notion sends `Content-Type: application/json` on every request, beside `Notion-Version`, as its authorization guide
  asks.
- Discord's calls send `Content-Type: application/json` and `User-Agent: DiscordBot
  (https://www.npmjs.com/package/0-integrations, 0.13.0)`, which Discord asks of every client; a release updates the
  version.
- Intercom's calls send `Accept: application/json`, without which Intercom may answer 404 or 406.
- PayPal sends `Accept: application/json` on every call and on its token request.
- Slack identifies an org-level install by its organization (`enterprise.id`); it failed with `missing_fields`.
- Aircall, Apollo, Attio, Fathom, GitHub, Granola, HubSpot, Lusha and Notion no longer declare `minIntervalMs`: each
  limit depends on the plan or is shared by the account, workspace or the person's other keys and tokens (their
  modules still take one).
- Granola, Intercom, Slack and Stripe declare a retry. An idempotent call (a GET unless the caller marks it otherwise,
  or a call marked idempotent) made without the caller's own abort signal is sent once more after a 429, a 408, 500,
  502, 503 or 504, or a network failure. It waits the answer's `Retry-After` when it gives a valid, positive delay;
  else, after a 429, the entry's own wait (Granola 5 seconds, Intercom its `X-RateLimit-Reset`, else 10 seconds,
  Slack and Stripe 1 second), and after any other, at most one second; never more than 60 seconds.
- `finishConnect` over a union of key or token entries takes each member's own secret fields; it asked for every
  member's at once (HubSpot's `accessToken` beside Attio's `apiKey`). An OAuth 2 member adds no form input.
- Breaking: `FirefliesUser`'s `email` and `name` are `string | null` (they were `string`): a Fireflies user without one no longer
  fails `user()` with `invalid_response`. The entry's `client(fireflies).user()` leaves out a null `email` or `name`.
- For contributors: a key sign-in may name a `tokenAnswer.*` path in an identify `id` or `name` list ending on a path
  of identify's requested answer, beside an OAuth 2 or token sign-in (HubSpot's `['tokenAnswer.hub_id', 'portalId']`);
  any other `tokenAnswer.*` on a key sign-in is still refused.
- New: an entry may list several sign-ins (OAuth 2, then a key); `signInWith(entry, kind)` from
  `0-integrations/catalogue` narrows it to one, and every call takes the narrowed entry. First used by Linear and
  ClickUp.
- New: an OAuth 2 sign-in may read the entry's plain fields: `startConnect` takes and returns `values`, and
  `authorizeUrl`, `exchangeCode`, `finishConnect`, `refreshGrant` and `revokeGrant` take them; `Connected['values']`
  holds the plain fields for every sign-in kind. Every OAuth 2 URL is filled and checked as a base is. On a typed host,
  a credential goes only to that host: an entry whose base, `http.bases` and OAuth 2 URLs do not share one host when
  any of them is typed is refused with `host_split` before anything is built or sent, for every sign-in. First
  used by Mattermost, which now lists OAuth 2 first; its personal access token is `signInWith(mattermost, 'key')`.
- `exchangeCode`, `refreshGrant` and `revokeGrant` take `fetch` as an option, by default `guardedFetch` for an entry
  whose host is typed.
- A named base (`http.bases`) with a placeholder is refused where a call chooses it (`base_templated`); it was sent
  to a host spelt with braces.
- A URL template that is not well formed (`https://`, then letters, digits, `.`, `-` and `{name}`s with an optional
  literal port, then `/` or the end) refuses its entry, `base_host_refused`, before anything is sent on any path:
  `https:///{x}` sent a typed value to the host with no `http.host` check.
- A `token` sign-in is under the host rule: a token request whose URL does not share the typed base's host is refused,
  `host_split`, before it is sent; the token it gave went to the host typed.
- `client()`'s `baseUrl` on an entry whose host is typed must keep the filled base's origin, else `base_host_refused`
  before anything is sent; it was used as given, so a grant from the host typed could go to another origin.
- New entry: Azure DevOps (code; Microsoft Entra OAuth 2). Every entry is `declared`.
- New entries: 23 CRM and sales providers (affinity, agilecrm, capsule, clay, close, cognism, folk, freshsales, hunter,
  insightly, instantly, leadfeeder (formerly Dealfront), leadiq, lemlist, nutshell, outreach, peopledatalabs, replyio,
  rocketreach, salesflare, salesloft, teamleader, zoominfo), each with the operations of its category's template the
  engine can say, Clay with none (a search or an enrichment there takes more than one request); what waits is in the
  waiting list. Every entry is `declared`.
- An OAuth 2 token answer that states no `token_type` is read as Bearer; it was `invalid_response`. One that states
  another type is still refused unless the entry lists it in `tokenTypes`. First used by ClickUp.
- New entries: Buildkite (code), ClickUp (tasks; OAuth 2 and a key), Linear (tasks; OAuth 2 and a key), Rollbar
  (monitoring), Shortcut (tasks). Every entry is `declared`.
- An operation that declares body parameters sends a JSON object, `{}` when called with no body argument; it sent no body.
- New entries: 23 developer tools and productivity providers (airtable, asana, betterstack, bitbucket, chatwork,
  circleci, coda, gitbook, guru, honeybadger, incidentio, line, mattermost, monday, outline, pagerduty, render, sentry,
  slite, smartsheet, todoist, vercel, zulip), each with the operations of its category's template the engine can say;
  what waits is in the waiting list. Every entry is `declared`.
- A paged operation whose `result` is a list and that names no `records` yields the list's elements (an answer that is
  a list), a bad one skipped and reported; it yielded each page whole. First used by Buildkite.
- New: `linkHeader` paging, first used by Buildkite; a next link may be a path on the provider's origin, first used by
  Shortcut.
- New: `page` paging (a page number in the query or the body, 1-based or `zeroBased`), first used by Rollbar and ClickUp.
  An empty list ends it; a list that is missing or no list is `invalid_response`, as in a typed paged operation.
- New: `offset` paging (a record offset in the query or the body, the next one counted from the records received),
  first used by Outline and PagerDuty, whose lists now page to their end. PagerDuty's page up to its 10,000-record
  cap; past it PagerDuty answers 400 and the walk fails there, so narrow a larger result set with a filter.
- `client()` refuses an operation on a `page`, `offset` or `last` shape whose `records` is not the shape's `list`
  (`records_unpaged`), as the table test already did for this library's entries.
- `client()` refuses an operation with a parameter in the place its paging shape's `send` writes (`param_paged`), as the
  table test already did for this library's entries; a call sent the caller's value first, then the walk's. A
  literal query in the operation's path that names the key the walk writes (`/items?offset=2`) is refused the same way.
- New: `docs/providers.md`, every entry with its categories, sign-ins, operations, webhook and tier, generated by
  `pnpm providers`; `docs/waiting-list.md`, what providers need that the engine cannot say yet.
- New: `categories` on an entry (a closed list) and `docs` on an operation; every library entry and operation has them.
- New: an entry can send its key in the query string (`send: { query }`), first used by SerpApi.
- A blank plain value (Aircall's `apiId: ''`) is refused with `template_missing` before anything is sent; it was sent as
  `Basic :<token>`.
- Every entry has a `docs` link.
- New: a field may offer `choices` and a `default`, with `help`; a base may hold a host part from a plain value, checked
  against `http.host`. First used by Intercom's region. Only `startConnect` and `finishConnect` apply a default: a
  client needs the connection's `values`.
- New: `guardedFetch` (from `0-integrations/client`) refuses private, loopback, link-local, unique-local and metadata
  addresses; an entry whose host is typed (`http.host: '*'`, first GitLab) uses it unless the app passes its own `fetch`.
- `finishConnect`'s `fetch` is optional.
- `guardedFetch` asks for no compression (`accept-encoding: identity`, replacing a caller's), and decodes none.
- An entry with `retry` now also retries 408, 500, 502, 503 and 504 answers and network failures on reads, with
  full-jitter backoff from one second: the n-th retry waits a random share of at most 1, 2, 4 seconds and so on, capped
  by `maxWaitMs`, or a positive `Retry-After` (Microsoft, Google, Attio, HubSpot, Notion, Aircall, Breakcold and the
  other entries that declare `retry`). A timeout is not retried. An entry with `retry.onlyStated` (Capsule, Discord,
  Fireflies, GitHub, Jira, monday.com, PayPal, People Data Labs, Unipile) retries only an answer that states its wait,
  and no network failure.
- A Firecrawl scrape that runs a script (`actions`) skips the automatic retries: a 5xx or a dropped connection goes
  straight to the plain read, and a 429 fails with the wait Firecrawl names (before, its 429 was retried). A plain
  scrape and a map are retried as reads.
- New: `oauth2.json` (the token endpoint takes JSON), first used by Jira, and `oauth2.refreshUrl`, first used by Figma's
  refresh endpoint.
- New: a declared call may name one of `http.bases` (`Call.base`); a base may take a path segment from a plain or saved
  value. First used by Jira (Atlassian 3LO).
- New: the `token` sign-in kind, one declared request for client credentials or a session sign-in, and
  `tokenSource(entry, { secret, values })` for `client()`. First used by Zoom Server-to-Server OAuth.
- `startConnect` and `finishConnect` run a `token` entry (Metabase, PayPal, Zoom); a token URL may take its host from a
  field, and a typed host is address-guarded.
- `tokenAnswer.*` never holds the token's own key (`access_token`, `refresh_token`, or a `token` entry's `token` path):
  an entry naming one reads nothing. `save` keeps only a string, a number or a boolean: an object or a list
  (`tokenAnswer.authed_user`) is not kept.
- An app's own `baseUrl` must be https, as every URL the library sends to: one that is not, or that does not parse or
  holds a username or password, is `base_host_refused`.
- New: webhook `hash: 'sha1'` (Intercom) and `part` for headers such as Stripe's `t=…,v1=…`. A signature header over
  8 KiB is refused before it is parsed.
- New: `send: { header, value }` (Discord's `Bot {token}`, Trello's `OAuth …` header) and `ed25519` webhooks.
- New: `token` webhooks (Google Calendar push's channel token) and `standard` (Standard Webhooks, GitLab's signing token;
  a `webhook-id` holding a `.` is refused, as the specification asks).
- An HMAC webhook checked with an empty secret is `false`: anyone can sign with an empty key.
- New: `challengeAnswer(entry.webhook, request)` answers Slack's `url_verification` and Discord's PING; Slack's entry
  declares its signature.
- A provider code equal to any value a credential template took (Aircall's `apiId` in its Basic pair, Trello's key in
  its header) is no error's detail; before, only the token and the header's value were withheld.
- New: `fakeProvider(entry, { key, values?, account?, operations? })` in `0-integrations/testing`: routes derived from
  any entry, so a provider with no module is testable.
- New for contributors: `pnpm new <id>` writes an entry skeleton.

## 0.13.0

Never tagged or published: these changes first ship in 0.14.0.

Every line below breaks 0.12 unless it says otherwise.

### Entries

- New: `0-integrations/catalogue` (`defineProvider` and the entry types), one entry per provider at
  `0-integrations/catalogue/<id>`, and `0-integrations/catalogue.json`, all 17 providers as plain data.
- `0-integrations/providers` is gone: import a provider's entry from `0-integrations/catalogue/<id>`
  (`import { hubspot } from '0-integrations/catalogue/hubspot'`).
- The types of `0-integrations/providers` have their counterparts in `0-integrations/catalogue`: `ProviderDefinition`
  is `Entry`, `OAuth2Definition` is the `oauth2` member of `Auth`, `RetryPolicy` is `Retry`, `HmacScheme` is `Webhook`.
- An app that wrote its own `ProviderDefinition` or `HmacScheme` writes an entry instead (`defineProvider`, its scheme
  as `webhook`); `docs/modules/catalogue.md` describes the fields.
- A definition's fields are read from the entry: `def.baseUrl` is `entry.http.baseUrl`, `def.oauth2.authUrl` is
  `entry.auth[0].authorizeUrl`, `def.oauth2.revokeUrl` is `entry.revoke.url`, `def.oauth2.revokedErrors` is
  `entry.errors.revoked`, and `GOOGLE_CALENDAR_BASE` is `google.http.bases.calendar`.
- `GOOGLE_SCOPES`, `MICROSOFT_SCOPES`, `HUBSPOT_SCOPES` and `SLACK_SCOPES` are gone: read `<entry>.scopes.default`.

### Connect

- `startConnect(entry, options?)` and `finishConnect(entry, input)` run any catalogue entry. The connect objects
  `googleConnect`, `microsoftConnect`, `hubspotConnect` and `slackConnect` are gone: pass the entry
  (`startConnect(hubspot, …)`). `startConnect` requires an OAuth entry's options.
- `OAuthConnect`, `DirectConnect`, `ConnectIdentity`, `ConnectResult` and `ConnectField` give way to `Entry`,
  `Connected<E>` and `Field`. An app's own form keeps its own type and calls its own identify; or it declares an entry
  and calls `startConnect(entry)` and `finishConnect(entry, { secret, values, fetch })`.
- An app that wrapped a connect object's `identify` (a spread `hubspotConnect`) calls `finishConnect(entry, …)` and maps
  the result, or its error, itself.
- `ConnectStart` has no `hosted` kind, and a form's fields are the entry's (`title`, not `label`; `secret` is `true` or
  absent).
- `finishConnect` returns `{ secret, values, account }`, typed from the entry: `values` replaces `details`. HubSpot's
  `portalId` is `account.id`, Slack's `botUserId` is `values.botUserId` (absent, not `null`, when Slack names none), and
  Google's and Microsoft's address is `account.name`.
- A key entry's secret is its secret fields by name (`{ apiKey }`) and its values its plain fields: only declared
  fields are kept, and each must be given, not blank, before anything is sent (`connect_field_required: <name>`). A key
  entry that declares no secret field is refused first (`connect_secret_field_missing: <entry id>`).
- An id that is only whitespace is `invalid_response` (`missing_fields`) for every provider; only a lowercased one was.
- A provider may answer an account id as a positive integer, read as its decimal string, for every provider (Slack,
  Google and Microsoft required a string).
- A malformed identity is `invalid_response` with detail `missing_fields` and the answer's status for every provider
  (HubSpot's carried status and detail `null`).

### Calls

- New: `0-integrations/client`: `client(entry, options)` returns the entry's declared operations, typed from it, and
  `.json`, `.request` and `.paginate` for raw calls.
- `0-integrations/http` is gone. An app that called `createClient({ provider, token, fetch, … })` calls
  `client(entry, { token, fetch, … })` from `0-integrations/client`, whose `.json` and `.request` answer as before; `token`
  may also be a plain string, and `fetch` is the global one by default. `HttpClient` is `Client<E>`, and `RequestOptions`
  and `ProviderResponse` come from `0-integrations/client`. An entry always has a base URL (`base_url_required` is gone),
  and Aircall's credential is built from `values: { apiId }` and the API token.
- New: the first declared operations: notion `pages.markdown`, fireflies `user`, aircall `calls.transcript`, called as
  `client(entry, …).pages.markdown(…)` and so on.
- A missing or blank token is refused with `TypeError('token_missing')` when a request needs it, before anything is
  sent: a token function that answers one, at first or on renewal, and a missing or blank string token, in every module
  and client (each was sent as an empty credential).
- A request path that starts with neither `/` nor `?` (and is not empty) is refused with
  `TypeError('url_path_relative')` before anything is sent: `json('users')` reached `/v1users`.
- A base URL with a trailing slash (`https://x.test/v1/`) is read without it: a request went to `/v1//a`, and a next
  link under it was read wrongly.
- A request whose URL leaves its base's origin (`https://api.x.test` + `@evil.test/y`) is refused with
  `TypeError('url_outside_origin')` before the token is read or anything is sent.
- A GET sent with `idempotent: false` is no longer retried after a 429 (0.12 retried every GET).
- A fractional `Retry-After` is now carried in an error's `retryAfterMs`, and an HTTP-date `Retry-After` is now honoured
  by the retry wait. The retry wait no longer accepts forms such as `2e3`, `+2`, `0x10` or `Infinity`: they fall back to
  the body's wait or the default.
- One sanitiser reads the detail of HTTP and OAuth errors, and a `/` in a provider's code becomes `.` in `detail` for
  every provider. An OAuth refusal's detail now follows the HTTP rule: 1 to 64 characters of letters, digits, `_`, `.`
  or `-`, in any position. A code holding the credential its request sent, before or after that `.`, is no detail; for
  OAuth Basic client authentication that includes the encoded `Authorization` value.
- Every provider that reads an error code or a wait from the body skips an empty-string code and reads the next path,
  and a path also reads an own dotted key (`{ "error.code": … }`, `{ "error.retryAfterMs": … }`) and an object keyed
  `0` (`{ "errors": { "0": … } }`): apollo, breakcold, fireflies, google and microsoft read such bodies differently than
  before.

### OAuth and credentials

- `authorizeUrl`, `exchangeCode`, `refreshGrant` and `accessToken({ provider })` take a catalogue entry; a token answer
  is refused inside a 200 when the entry's `auth.failed` holds, with the code `errors.detail` reads (Slack's as before).
- `revokeGrant(entry, { accessToken?, refreshToken?, client?, fetch })` is the one revoke, by RFC 7009 or by the entry's
  request, and replaces `revokeGrant(definition, client, token, …)`. An entry without `revoke` is done (it threw
  `revoke_unsupported`), and only an RFC 7009 revoke needs `client` (`oauth_client_required` without it).
- A connect object's `revoke` is `revokeGrant(entry, …)`: HubSpot's and Google's `revokeGrant(entry, { refreshToken,
  client, fetch })` (or `{ ...grant, client, fetch }`), Slack's `revokeGrant(slack, { accessToken, fetch })`.
- `exchangeCode`'s `extras` are the token answer's top-level keys that the entry's `identify` and `save` read
  (`tokenAnswer.<key>`), and `scope` under `scopes.requireGranted`; a 0.12 definition listed them in `oauth2.extras`. An
  app's own entry gets a key into `extras` by naming its path in `identify` or `save`.
- `accessToken` always refreshes 15 minutes before expiry: a provider definition's `refreshMarginMs` is gone.
- google: a token answer without `scope` passes `requireGranted`, since it granted the scopes requested (RFC 6749
  §5.1); it was refused as `scope_missing`.

### Webhooks

- `verifyWebhook` takes `entry.webhook`.
- New: `deliveryId(entry.webhook, request)` reads the delivery id an entry declares.
- New: `deliveryId(fireflies.webhook, request)` replaces an app's own Fireflies delivery id (`event:meeting_id`).
- breakcold: `parseWebhook` is gone: read `deliveryId(breakcold.webhook, request)`.

### Paging

- New: an entry may declare `paging`, named `cursor` and `nextUrl` shapes.
- fathom and google: a blank `next_cursor` or `nextPageToken` ends the list (it was returned as the cursor `''`).
- granola: a notes or transcript page whose `hasMore` holds with no cursor is `invalid_response` (`cursor_missing`); the
  list ended silently (a blank transcript cursor read the first page again).
- hubspot: in `owners()`, a blank `after` ends the list (it was sent again), and so does a `paging` or `paging.next`
  that is not an object, or a `paging.next` whose `after` is missing or not a string (each was `invalid_response`). An
  `after` that comes back is `invalid_response` (`cursor_repeated`).

### Modules

- fireflies: `identify(client)` is gone: call `client.user()`.
- fireflies: a 2xx that is no JSON is `invalid_response` with the answer's status (it was `null`) and its `Retry-After`
  in `retryAfterMs`. A non-2xx whose first GraphQL code is an empty string and that has no `extensions.code` is
  `unavailable` (it was `request_failed`).
- hubspot: a portal id is any non-empty string or positive integer (a string had to match `^[1-9]\d*$`), and a `null`
  `hub_id` reads account-info (it was refused).
- hubspot: `owners()` answers `{ items, skipped }`: a malformed owner is skipped and its id reported (it failed the
  whole list), and an owner whose email is null is left out of both, as one with no email was (a null email failed
  the list).
- lusha: an account without v3 access carries the answer's status (it was always 403) and its `Retry-After` in
  `retryAfterMs` (it was always `null`).
- microsoft: the account id is Graph's `id` lowercased (Graph ids are lowercase GUIDs). A user with no address (neither
  `mail` nor `userPrincipalName`, or one without `@`) now signs in, named by its address if any, else its id; the
  mailbox reader still refuses it as `no_mailbox` at its first read.
- microsoft: a Graph mailbox read no longer refuses a `/me` answer that has no `id`.
- notion: `text(pageId)` refuses an empty, `.` or `..` page id with `TypeError('param_invalid: pageId')` before anything
  is sent (it sent `/pages//markdown`, or a path the URL resolved away).
- aircall: `transcript(callId)` refuses a call id that is not a safe integer with `TypeError('param_invalid: callId')`
  (it sent `/calls/1.5/transcription`).
- slack: `slackClient(…).revoke()` is gone: call `revokeGrant(slack, { accessToken, fetch })`.
- slack: `identify` is gone; the entry's `identify` and `save` read the token answer, and `botUserId` is saved as Slack
  answers it (it was kept only when a string, else `null`).
- slack: an answer is refused when its `ok` is false; a 200 that carries no `ok` is read by its data.
- slack: a code outside 2xx is read too: a 401 `invalid_auth` (or another revoked code) is `GrantRevoked`, and a 429
  carries Slack's `error` (`ratelimited`) as its detail.
- unipile: `unipileConnect` is gone: call `client.authLink(link)` for the sign-in URL and
  `client.account(accountId, signal)` for the account.
- unipile: its entry declares its `apiKey` field, so `startConnect(unipile)` returns a form that asks for it (it was empty).
- unipile: any refusal `type` that passes the sanitiser is carried as the detail, `/` read as `.`; before, only `api/…`
  and `provider/…` types were, so `errors/…` types are now carried too.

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
