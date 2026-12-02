# Contributing to 0-integrations

Thank you for helping. This page covers setup, the checks, and what a change must carry.

## Setup and the check

```sh
pnpm install
pnpm check
pnpm e2e
pnpm consumer
```

`pnpm check` is typecheck, ESLint with zero warnings, knip and Vitest. It must pass before you open a pull request.
Library tests use fake providers, in-memory stores and PGlite (Postgres inside the test process), so they need no
server, database or provider account. The React screen's interaction tests, `src/react.dom.test.tsx`, run in
happy-dom through their first line, `// @vitest-environment happy-dom`; every other test runs in Node, with no DOM. Run
`pnpm build` for ESM and declarations, or `pnpm pack` for a local install.

`pnpm e2e` builds the package and runs the end-to-end suite in `e2e/` against the build, as an app would use it: it
imports only the package's own subpaths (`0-integrations/client`), never `src/`, and needs no network. With
`INTEGRATIONS_TEST_DATABASE_URL` naming a Postgres server it also runs on Postgres, in a database of its own it creates
there and drops at the end (the role needs `CREATEDB`); CI's e2e job sets it, from a Postgres service. With
`INTEGRATIONS_TEST_REDIS_URL` naming a Redis server (`redis://127.0.0.1:6379`) it also runs the Redis adapter and the
handler's own flow on Redis keys there, every key under a prefix of the run's own; CI sets it too, from a Redis
service. `pnpm consumer`
packs the package, installs the tarball as a consumer would, from the local store first and fetching only
what it lacks from the registry, in a scratch folder outside the checkout (the system's
temporary folder, `TMPDIR` honoured, removed at the end; one inside the checkout is refused), imports every subpath, type-checks a
consumer file that names every subpath's types and checks that no declaration file names zod. CI runs `pnpm e2e` and `pnpm consumer` as a job of their
own, beside `pnpm check`.

An engine mechanism adds its end-to-end case in the pull request that builds it: a file under `e2e/mechanisms/` for what
only a real exchange shows (a wire behaviour, a wait, a stream), on an inline entry. A new entry adds no test code: the
sweep runs it. A sign-in's steps run in order, each on what the one before left (the connect first): to run one entry,
filter by its label (`-t 'linear (oauth2)'`), never by one step's name.

The sweep cannot catch a wrong fact: the fake is derived from the entry, so a fact that is wrong but agrees with itself
(a path, a header, a paging key, a parameter's name) passes. Only the provider's page, a recording or a live check
settles a fact; [testing](docs/modules/testing.md#end-to-end) says what the sweep does find.

`e2e/emulate.e2e.ts` is a cross-check against an independently written emulator: the `emulate` dev dependency serves
stand-ins of some providers on loopback, and each entry it has one for is played against it through the handler, from a
table of one row an entry. Where the two disagree, one of them is wrong, or the provider's page leaves it open: the row
names both sides, its case names the emulator's own answer, and an entry is changed only when the provider's own page
states the fact. A pass is the emulator's reading and proves nothing about the provider: an entry keeps the tier it has,
and each row names what the emulator does not check for it (a credential, a signature, scopes) and each sign-in or
operation it does not play, as a skipped case with its reason. `emulate` is pinned to one version; an upgrade is a
change of its own, reviewed with the layer's run.

## A provider

A provider is one file, its entry: `src/catalogue/<id>.ts`, exporting `defineProvider({ id: '<id>', … })` under the
name `<id>`: the id is the export's name, lowercase letters and digits starting with a letter. No other code needs an
edit: the `./catalogue/*` export publishes it, the build adds it to `catalogue.json`, and `pnpm check` tests it. Adding
one takes five steps:

1. `pnpm new <id>` writes the entry's skeleton, a key entry whose every unknown is `TODO`. It never overwrites a file.
2. Fill it from the provider's own documentation, and put the page that states what the entry declares in `docs`.
   State only what differs from the defaults: [catalogue](docs/modules/catalogue.md) lists every field, and the
   design's [`auth` section](docs/design/entries-and-engine.md#auth) gives every sign-in rule. Declare every sign-in
   the provider documents in one pass: its OAuth 2 grant first, then its key or token, which may declare its own
   `fields`, `http.baseUrl` and `host`, `identify` and `save` when they differ from OAuth 2's (Outline's key on a host the
   person types; [sign-in alternatives](docs/design/entries-and-engine.md#sign-in-alternatives)). An entry declares
   one OAuth 2 app. Where a provider's later consent replaces the scopes an earlier consent gave the same app, as
   Atlassian's does, each of its entries (Jira, Confluence, Jira Service Management) says in its leading comment that
   an app connecting several of them for a person registers an OAuth 2 app for each. An OAuth 2 whose
   client the provider issues only after a partner review is declared when its public pages document the whole flow
   (authorize and token URLs, scopes, refresh), its leading comment naming the review (its `help`, a line the person
   reads before consenting, says what the grant reaches beyond the entry or who may authorize, never the developer's
   notes); a URL or scope given only after onboarding is left out, and the provider waits or declares its key alone.
   The key is then the second sign-in. A key the page reserves for the account's own use is declared, alone where the
   other sign-in cannot be, its `help` opening "For your own <provider> account" (or the provider's own noun: a store,
   a Project) and, where the page names one, naming the sign-in it asks of an app many accounts use; a terms clause
   that bars the account's owner from using it in their own app keeps the
   entry out.
   Start from the entry of the same sign-ins: a key, `src/catalogue/serpapi.ts`; OAuth 2 and a key,
   `src/catalogue/linear.ts`; an OAuth 2 grant alone, `src/catalogue/microsoft.ts` (drop the skeleton's secret field:
   the grant is the secret); a token request, `src/catalogue/zoom.ts`. Write every header name
   in lowercase (`x-api-key`). Pick one or two `categories`, the main one first; declare the operations of that
   category's template, each with its own `docs` page (`search` beside `list` when the docs give a search endpoint);
   follow the result-shape rules. A fact you cannot cite from the provider's page stays out. In short:
   - a result key is required only when the docs explicitly mark it required (a `required` list, words saying so, a
     non-null `!` in a published GraphQL schema), or it is the record's id; a non-nullable type or an example value is
     not enough; the envelope a list is read from stays required;
   - a parameter the docs' prose calls required is required; one they require only when another argument has a given
     value, or only in some configurations, is optional, its description naming the condition;
   - read what each page requires, not only what you declare: every parameter it marks required (path, query or body),
     a parameter that turns paging on, and, when the page asks for at least one of several filters, the one that limits
     the list to its one container (a project, a board), are required, and when none of them is its container the list
     declares the page's sets as `anyOf`; a header the page requires on one operation is a required `header` parameter
     (PagerDuty's `From`); a header whose value the page fixes for one operation is a required `header` parameter
     whose type is that value (Cal.com's `cal-api-version`); an `enum` lists two or more values;
   - a read whose answer is a file's bytes is a download, `<items>.download`, `<versions>.download`,
     `<objects>.download` or `<assets>.download`, its `result` `'bytes'`; a path value that holds an object key's `/`
     is a `path` parameter declared `segments`;
   - a request whose page requires a `multipart/form-data` body declares `multipart: true`, its `form` parameters its
     parts, in the page's order; a file part is a `form` parameter of type `'bytes'`;
   - an upload whose page takes the file's bytes as the whole body declares one `body` parameter of type `'bytes'`;
   - an operation whose page puts it on another fixed base of the provider (another path outside a base that holds an
     id, or a second host) names that base, written out in `http.bases`, as its `base`;
   - a request with no body parameter whose page marks its body required, or states that every request carries a JSON
     object, declares `json: true` (identify's request and a request revoke too), so it sends `{}`; never on a GET, a
     GraphQL call or a form operation;
   - a read whose own page states a 204 with no body when there is nothing (an empty list, a record that is not there)
     declares `noContent: 'null'` beside its `result`; a status page that lists 204 for every request is no statement;
   - a value the page fixes (a "Must be …", the one value an operation takes) is a literal type: `send: true`,
     `actor_type: 'agent'`, at the top level, inside an object or in each list element, so the call states it; never in
     a `result`;
   - when the page states that at least one of several equal inputs that find or create one record (an email, a LinkedIn
     URL, a domain) is required, none is required and the operation declares the page's sets as `anyOf`
     (`[['email'], ['phone', 'last_name']]`), which the descriptions do not repeat; a rule that reads two ways gives the
     reading that refuses fewer calls, and a page that only lists ways to identify a record declares no group (nor do
     its descriptions claim one);
   - a call the docs say spends credits is `kind: 'write'`, whatever its method, and its leading comment names the
     credit page;
   - a write that reaches people (a message sent, a reply a customer receives, an event or a meeting whose create
     invites its guests) says so in its leading comment and declares the provider's parameter to send no notification,
     or to keep a reply internal, optional unless the page requires it (Intercom's `message_type`). A reply, a note and
     an update declare no field that chooses their author: the credential's own identity speaks. Where the page requires
     the request to name the agent who sends (Atlas's `agentId`), that field is declared, its description saying so. A
     create may name the customer as its first message's author where the page asks for it (Zammad, Dixa), and an entry
     may leave such a create out. An update offers no path and no enum value that sends, and no create or update offers
     one that deletes or marks spam. Where a status cannot be an enum (Help Scout's `value`, read with its `path`;
     Re:amaze's `status`, an integer inside an object), the description names the values the template covers; where the
     page lists a spam or removed value among them, it says the entry does not check the value;
   - a `marketing` entry declares nothing that sends to an audience: a campaign or post create stays a draft (a literal
     fixes it, or the page says it is one when its send time is left out), and a subscriber write or a tracked event is
     a write that reaches people;
   - a `marketing` entry's links half declares no link update or delete (its one write is a link create, a POST, the
     comment above it saying the link is public at once), no signed, private, internal, download or upload address and
     no link creator's or owner's contact, and its referral half declares reads only, a partner's name and email only on
     `<partners>.list` (or `.search`) and `<partners>.get`, the comment above each saying it returns personal data, and
     a partner's phone, address and date of birth never; in neither half is a result key a payout or PayPal email, a tax
     id, bank details, a token or a secret;
   - a `finance` entry declares nothing that moves money or is sent to a customer: an invoice or bill create stays a
     draft (a literal fixes it, or the page says a create always is one), a customer, contact or vendor write carries no
     card, payment method, bank account, field that collects or bills, or field that mails the person (a literal turns
     such a value off), a field carrying an address that the account's own notification on a create can email says so
     in its description, in the page's words (a parameter that stops it for one call is fixed by a literal), and every
     write is `kind: 'write'`;
   - an `hr` entry declares nothing that acts on a person or pays: no person create or update in any half, a time-off
     create only where the page says a create, with the entry's literal, awaits approval whatever the account's policy,
     a candidate create only where the page says no mail goes to the candidate or a literal stops it, a note only where
     it stays internal, a goal create only as a forced draft, no result declares sensitive personal data (a national id,
     bank details, pay, a date of birth, a home address, health data, a background check's result), a read whose media
     type or parameter chooses a profile is fixed by a literal to the profile without personal data, a webhook whose
     deliveries can carry such data says so in its comment, in the page's words, and every write is `kind: 'write'`;
   - a `storage` entry declares nothing that destroys or publishes data (no delete, overwrite, move, rename, copy onto a
     name, share link or public URL, permission, ACL or policy change, pre-signed URL, key or lifecycle rule) and sends
     no header that acts as another user or an admin; a write only adds (a folder or container create, an upload ticket
     whose lifetime is fixed or stated, an upload from a URL or of a file's bytes that a literal or the page keeps from
     overwriting, private where the provider publishes by default), each guard a literal on a `required` parameter with
     no `key?` above it; a storage write is not declared where the write itself, or the provider's default for the
     container it writes into, puts the file in public reach; a container its owner has deliberately made public is the
     owner's own setting, and an upload into it is as public as that container (Supabase's buckets are private by
     default, so its upload stands; imgix's Sources are not secured by default, so its upload is left out); every
     operation declares a `result`, none holds `'unknown'`, no result key is a link to content (one that is or ends in
     `url`, `uri`, `href` or `link`, or holds `download`, `preview`, `thumbnail`, `playback`, `signed`, `share` or
     `embed`; `_embedded` holding a record or a list of records is a container of an item's children, whose keys are
     read as any record's, and the table test lists the one exception, an upload ticket's answer on a write), and the
     leading comment names the keys left out; the scope asked is the one of narrowest reach: a write scope that reaches
     files the person did not hand to the app and can also change who may see them (share links, permissions,
     collaborators, publishing) is not asked, and the write waits (Box's `root_readwrite`, OneDrive's
     `Files.ReadWrite`); a write scope that cannot change sharing may be asked for a declared operation that needs it,
     though it can also delete or move, its comment saying all it can do (Dropbox's `files.content.write`); a scope that
     reaches only what the app created or the person opened or picked with it may be asked though it can share those,
     its comment saying all it can do (Google Drive's `drive.file`); a provider's one documented scope set, with no
     narrower one, is read as an all-powerful key is, the entry declaring only what the category allows (Pydio Cells);
     an account-wide key's `help` asks for the narrowest key and its comment says what the key reaches, an object
     store's entry is account-wide (its base the service's or the region's host, a bucket a parameter) or one bucket per
     connection (the bucket a field in the host, as DigitalOcean Spaces), chosen by the narrowest key its pages offer,
     and every write is `kind: 'write'`;
   - an `ecommerce` entry declares reads only (a GET, a HEAD, a GraphQL query, or a POST its page names a read, each
     named `list`, `get` or `search`), its scopes the narrowest reads, every operation with a `result` holding no
     `'unknown'`; a buyer's name, email, phone or address
     only on `customers.list` and `customers.get`, the comment above each saying it returns personal data and naming
     the provider's gate, and never a card or its parts, a PIN, the place of a sale, an IP address, or an access link
     or token (a product's own public page in a products read is no access link);
   - a `page` or `offset` list is paged once its page states where its numbering starts, even when no page says what a
     request past the end answers: the walk ends on an empty list, and fails on a page whose list has the same JSON text
     as the one before's or the first's (`page_repeated`) or on the provider's own error. It declares `first` only where
     the page requires a first value or answers differently without one, or, on `offset`, where the index counts from 1
     (`first: 1`), cited, and a `total` (on `offset` as on `page`) beside a count the answer states, where a page past
     the last answers the last page again or no page states what it answers; a records list the page marks optional or
     nullable needs that `total`;
   - every header the docs say each request needs is in `http.headers`, `content-type` included;
   - when the provider says an app for other people must use OAuth, the key's `help` opens "For your own <provider>
     account" (or the provider's own noun) and names that sign-in, and the key is declared alone while the OAuth 2
     cannot be declared yet;
   - `revoke` follows RFC 7009 §2.1 (docs/design/entries-and-engine.md, "Revoke: one standard"): declared wherever the
     provider documents a way to end the grant or a token, `token: ['refresh', 'access']` unless the provider's page
     names the token to send (its comment quotes it), its client authentication the page's, else the metadata's
     `revocation_endpoint_auth_methods_supported`, else HTTP Basic (RFC 8414 §2) form-encoded as RFC 6749 §2.3.1 says
     (a `client` revoke's `clientAuth: 'basic'`; its raw `basic` only where the page asks for it), and left out only
     with a comment quoting why;
   - an OAuth 2 sign-in sends PKCE: an entry turns PKCE off (`pkce: false`) only where the provider's page states that
     the server refuses it (Slack's `pkce_not_allowed`), or where a real sign-in fails with it on (the entry's comment
     then says what was seen); a stated refusal is cited in the entry's comment. A page that does not mention PKCE is
     no reason;
   - an OAuth 2 client authenticates by HTTP Basic with `clientAuth: 'basic'`, the pair form-encoded first, and with
     `'basicRaw'`, the pair as given, only where the page says the header takes the raw value or writes it as
     `base64(client_id:client_secret)` with no encoding step; a sample's command alone states nothing;
   - the key's `help` names the credential the operations need (a token type, scopes, an access level, a role, an
     expiry default) when the docs make it matter.

   The design's [Breadth entries](docs/design/entries-and-engine.md#breadth-entries) gives the templates and the rules.
3. `pnpm providers`, which writes the entry's row into [`docs/providers.md`](docs/providers.md) and its page, `docs/providers/<id>.md`, then `pnpm check`,
   then `pnpm e2e`, whose sweep runs the entry's whole life through a reference app, with no test code of yours.
   The table test below says what to fix, a `TODO` left included, and signs the entry in on the fake derived from it
   (`fakeProvider`, from `0-integrations/testing`) with a good key and a bad one, whenever the entry has an identify
   request or a token request, and connects an OAuth 2 sign-in on it with a good code and a bad one; an entry with two sign-ins runs the rules and the sign-in once for each. `pnpm check` also fails while a page is missing or differs from the entries, or stays for an entry that is gone.
4. Optional: record it from a test account (below), read the file, and commit it. An entry the recorder can record (one
   with no module that sends a request when it signs in) becomes `recorded`.
5. Add one line to `CHANGELOG.md` under `Unreleased`, then open a pull request.

When a provider needs something the engine cannot say yet (a paging kind, a body format, a webhook scheme), never
force it into another shape. Declare what the engine can say and leave the rest out; when its sign-in or its account
lookup does not fit, write no entry. Either way, add it to [`docs/waiting-list.md`](docs/waiting-list.md) under the
mechanism it needs. A mechanism is built once three providers wait for it.

`src/catalogue/catalogue.test.ts` runs over every file in the folder, with no test code of yours. It checks that the
entry:

- matches the entry types with no unknown key (the compiler accepts a misspelled one; this test does not), holds no
  function and no `TODO`, prints to JSON unchanged, and has an id that is unique and equals its file name;
- cites in `docs` the https page of the provider that states what the entry declares, and on each operation the https
  page that states it;
- names one or two unique `categories` from the closed list, the first the main one;
- fills `auth.send`'s templates, when it has any, with the secret (`{token}`, or a key entry's secret field) and only
  the entry's fields; a send's `value` holds no control character and never spells out a default (`'{token}'`, or
  `authorization: Bearer {token}`), and no field is named `token`;
- signs each request (`send: { sigv4 }`) only on a key sign-in, for `s3`, its `accessKey` exactly one plain field's
  placeholder and its `region` a literal of `a–z`, `0–9` and `-` or one plain field (never a secret field or a `save`
  key), and then sets no `http.headers` named `authorization`, `host` or `x-amz-*` and declares no `x-amz-*` header or
  query parameter (a paging shape's `send.query` included), in any case: the engine signs and sets those, and a signed
  query is a pre-signed URL; it sends no file's bytes (no `'bytes'` parameter, no `multipart`: a signed upload waits;
  a download, `result: 'bytes'`, is a GET whose payload is empty); such an entry reads its answers as XML (`http.xml`), whose every `result` but a
  download's and a `HEAD`'s is an object of one key holding no `number` (XML is text: an `integer` or a `boolean` is read
  only in its canonical form), whose paging is `cursor`, `nextUrl` or
  `linkHeader` with no `more`, whose every `equals` is a string, and none of whose paths goes through a list index
  (`Contents.0.Key`: a list of one is one element);
- names in each template only what that place allows;
- lists one or more sign-ins, at most one of each kind, OAuth 2 first when there is one and a token after a key,
  and an own part (`fields`, `http` of only `baseUrl` and `host`, `identify`, `save`) only on a later key or token
  sign-in, whose own `save` keeps no `callback.*` value;
- is one the engine can run, each sign-in on its own: a key or token entry has exactly one secret field, a key entry
  reads no token answer (except in an `id` or `name` list ending on a path of identify's requested answer, beside an
  OAuth 2 or token sign-in), and neither declares scopes or an RFC 7009 revoke; an OAuth entry declares scopes; no `identify` or `save` value reads
  the token itself from `tokenAnswer.*`; a value read from identify's answer has a request to read it from; no `save`
  key is a field's name; each placeholder in the base names a plain field or a `save` key, either in its host, with
  `http.host` declared (`'*'` only when the whole host is one placeholder a person types, whose value may add a port
  and a path prefix, so a declared URL holds no literal port and the field's `default` is a bare name; never a host the token
  answer names, which only the refresh URL among the OAuth 2 URLs may also name), or as one segment of its path; `http.bases`
  hold no placeholder, and a call's `base` names one of them; each placeholder in `http.headers` names a plain field or a
  `save` key (never a secret field or `{token}`), none in the credential's header, `authorization`, `proxy-authorization`,
  `cookie`, `host`, `content-type` or a header that frames or routes the request (`content-length`, `transfer-encoding`,
  `connection`, `upgrade`, `expect`, `keep-alive`, `te`, `trailer`, `proxy-connection`), in any letter case, a saved one
  never beside a request revoke, and a fixed value holds no control character; a token request names only the entry's fields (a plain
  one in its `url`, whose host placeholder needs `http.host`), sends the secret field in its body or Basic, and its
  `send` names no secret field; a sign-in's field names are unique; a field's `choices` are a non-empty list of
  unique values holding its `default`, each of them and the `default` fills every declared URL to a host `http.host`
  takes, and a secret field has neither; an `optional` field is plain, has neither, and is named only as a whole
  `http.headers` value (`'{orgId}'`), declared where the page says some accounts need the header and others do not; a
  host chosen from `choices` needs a domain in `http.host`, never `'*'`, and
  at most one such field fills a host on each sign-in (an environment that moves two hosts declares its live ones; a
  region's sign-in host beside its API host is the field's `hosts`, a record keyed by exactly its choices, each a bare
  host name, named only as a declared URL's whole host), and
  may stand beside the API host the token answer names (Zoho's data centre), never beside an `http.bases` value; an
  OAuth 2 sign-in's `send` is a header or Basic, never `query`, and names no secret field, and its `repeat` names
  `scope` (beside a non-empty `scopes.default` and `scopes.requireGranted`) and `redirect_uri`, each once, where the
  page says its token request includes them; `{clientId}`, the app's
  client id, stands only in an OAuth 2 authorize URL's path on a fixed host, a `client` revoke's path (a segment no
  dot segment removes) and `http.headers`, and no OAuth 2 sign-in has a field or a `save` key of that name;
  `exchangeParams` name no value the engine sends on an exchange or a refresh, in any letter case, use only letters,
  digits, `_`, `.` and `-` in a name, and hold no template;
  `{appKey}`, the app's own key, stands only in an `http.headers` value or a `token` request's body value, no field or
  `save` key is named `appKey`, and in `authorization` it is `{appKey}` or `Bearer {appKey}` alone, on an entry whose
  every sign-in sends its credential in another header;
- declares a webhook the engine can trust: `{body}` is signed (by default, or in `signed`), and `{timestamp}` exactly
  when a timestamp is declared, read apart from the signature (another `part` or header) and in the unit its page states
  (seconds unless `unit` is `epochMs` or `iso8601`), or `unchecked: true` with no unit or tolerance where the page asks
  no check of it and states no window (`hmac` only: still epoch digits, its age never compared, so a replay of the same
  bytes verifies and an app dedupes on the delivery id, or the leading comment says there is none), its `deliveryId` a
  body path the page names as the event's or the delivery's id where it is `hmac`, `ed25519` or `publicKey`; a `part` name holds no
  `,`, `=`, whitespace or `between` character (`,`, a space or `;`), and no `prefix` sits beside it; a `publicKey`
  webhook's `algorithm` is `rsa-sha256` or `rsa-sha512`, and its `keyId` header is never the signature's or the
  timestamp's; every header name (a webhook's, a send's, a wait's, `http.headers` keys) is one lowercase HTTP token; a
  `challenge` echoes a top-level body key where its `when` compares a body `path` (`equals` or `in`), or a query
  parameter or a request header answered as `text` (its `when` may be left out; a header never the signature's or the
  timestamp's), and is `unsigned` only where the provider's page says the handshake carries no signature;
- retries as the engine can: a `retry.wait` or a rate-limit rule's `wait` reads one header (or a list) or one body
  path, in `s`, `ms`, `epochSeconds`, `epochMs` or `iso8601`, and `retry.defaultWaitMs` is at most `maxWaitMs` (60 000
  when left out) and never beside `onlyStated`;
- declares operations a client can call: each `{name}` in a path is a required path parameter, every parameter has a
  place in the request (a GET has no body) and none sits where its paging shape's `send` writes, no `result` holds a
  literal type, no literal is empty or differs from a type name by its case or one edit (`'strng'`, `'Integer'`), no
  parameter whose type is a literal is `nullable` (it would send `null` beside its one value), a paged operation names
  a declared shape and no `notFound` (a GraphQL one, a shape sent in `variables`; an operation with a path, never
  one), `noContent` stands only on a read with a `result` that is no `'bytes'`, a records path leads to a list (on a `page`, `offset` or
  `last` shape, the shape's `list`) through object keys
  (a `key?` named without its `?`; a `?` in the path is refused) and canonical list indexes (`boards.0`, never `01`),
  one whose records list is itself a `key?` in its `result`, on a `page` or `offset` shape, declares a `total`, `first`
  is `1` on `page` and `0` or `1` on `offset`, never beside `zeroBased`, an `anyOf` has two or more sets whose paths
  name declared arguments and no `required` parameter, no two GraphQL operations share one query text (declare one), and
  no id is a client call or a dotted prefix of another;
- has an `oauth2` sign-in that reads every plain field (its connect asks for each), whose URLs name only plain fields
  (the refresh URL may also name a host the token answer names), and whose URLs, base and `http.bases` share one host
  when any of them is typed: a token goes only to the host that issued it; a public client (`clientAuth: 'none'`)
  keeps PKCE.

A recording beside the entry, `src/catalogue/<id>.recording.json` (or `<id>.<part>.recording.json`), adds a replay:
the test signs in once with a good key and once with a bad one (a `token` entry's token request, then identify's when a
value reads it). The good key must sign in, to an account when the entry names an id; the bad key must be `rejected`;
neither may send more requests than the recording holds for it. The recorder runs this same check before it writes. A recording is `{ provider, synthetic, source, recordedAt,
exchanges }`, each exchange `{ key: 'good' | 'bad', method, url, body?, status, headers?, response }` (a form body is
kept as its text); the replay matches the method, the whole URL and the body, and fills a plain field with its kit
value (its `default`, else its first choice, else, for a field that is the base's whole host, the first host its
`http.host` allows, such as `kit.myfreshworks.com`, else `kit-<name>`).

To record an entry with no module from a test account, read the key at a prompt (bash and zsh) and run the recorder:
`printf 'Key: ' && read -rs RECORD_KEY && RECORD_KEY=$RECORD_KEY RECORD_PROVIDER=<id> RECORD_VALUES='{"<plain field>":"…"}' pnpm vitest run src/record.test.ts`.
For an OAuth entry, `RECORD_KEY` is an access token from signing in to a test account with your app's own OAuth client.
An entry with OAuth 2 and a key is recorded with its key: a recording is of the key or token sign-in when there is one.
The recorder refuses a provider with a module but no kit scenario of that name, an entry that sends no request when it
signs in, and, before anything is sent, a value in the base's host (a field's, even one with a default or choices, or a
host the token answer names) that `RECORD_VALUES` does not give as the host alone (an `https://` origin is refused).
Otherwise it signs in with the key and with a bad key, and writes `src/catalogue/<id>.recording.json`, replacing any
recording of that name. Each exchange keeps its method, URL, request body, status, `retry-after` and the entry's
declared wait headers, each only as a number or an ISO 8601 instant the engine reads (no other header), and from the
answer only the paths the entry reads; at an error or condition path, only a provider code, a number or a boolean. It swaps the key, the plain values, the tokens issued, the account's
id and name and the saved values for the kit's stand-ins. It refuses to write when a sign-in was redirected, when a
value is too short to swap or a real value is still in an exchange, and when the file, replayed before it is written,
fails the table test's own replay check ([testing](docs/modules/testing.md#recording-an-entry-with-no-module) says
exactly what is written, swapped and refused). Only such a capture from a real test account (`synthetic: false`) makes
the entry `recorded`; never copy a file from a `.record-test-*` folder, which the recorder's own tests write on a fake.
A recording written by hand from the provider's documented examples is marked `synthetic: true`: it tests the entry and
leaves its tier `declared`. Every recording must sit beside an entry.

Add a module, `src/<id>/<id>.ts`, only when the provider needs real code: answers with meaning, incremental reads,
parsed webhooks, a sign-in the provider hosts. It builds on its entry with `client(entry, …)`, so its errors, retry and
paging are the entry's, and ships with:

- a fake at `src/<id>/fake.ts`: routes that answer the calls the module makes, from data the test passes;
- the provider kit or the lookup kit, run once on the recording and once on the fake, so the fake answers as the
  provider does. A provider with pages uses the provider kit, its scenario in `src/<id>/scenario.test-support.ts`
  where the recorder finds it; one that looks up a person or a company uses the lookup kit
  ([testing](docs/modules/testing.md));
- its page under `docs/modules/`, its row in the README's providers table, and its two `exports` lines (`./<id>` and
  `./<id>/fake`), which `src/exports.test.ts` compares with the source tree.

## Recordings hold no one's data

Every recording must pass `src/fixtures-privacy.test.ts`, which `pnpm check` runs. It refuses any email address off
the reserved domains (`example.com`, `.test`) and any phone number written with a leading `+` outside the fictional
555-0100 to 555-0199 range. It does not catch names, street addresses, ids or numbers in other formats, so read every
recording before you commit it and replace each real one with a synthetic one. A recording of an entry keeps only the
paths the entry reads, with the account's id and name and the saved values already swapped for kit values; a module
scenario's recording keeps each answer whole.

## Code you did not write

- Write each provider module from the provider's own documentation. Provider facts (URLs, scopes, header names,
  signature schemes) are fine to use.
- Never copy code from Nango, Airbyte, n8n, Twenty or Midday, nor from the `ee/` folders of Onyx or Mastra. Their
  licenses are not compatible with Apache 2.0, or impose terms this project cannot pass on, so their code is not
  accepted. You may read them for ideas.
- Code copied from an Apache 2.0 or MIT source is welcome. Add the source and its license to `NOTICE`, and put a header
  comment on the copied file or block naming the source and its license.
- Code under any other license is not accepted.

## Changelog and releases

A pull request that makes a change users can see adds its line to `CHANGELOG.md` under an `Unreleased` heading at the
top. The release pull request bumps the version in `package.json` and moves those lines under the new version's
heading. A breaking change lists the migration beside it.

Release tags must match the package version. After review and merge, the maintainer pushes a `v*` tag; CI repeats the
gates and publishes to npm. Apps pin exact versions.

## Security issues

Do not open an issue for a vulnerability. Follow [SECURITY.md](SECURITY.md).
