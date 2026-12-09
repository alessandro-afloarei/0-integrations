# Catalogue entry rules

> [!NOTE]
> **Long reference specification (meant for LLMs and entry authors).** This document holds the exhaustive rules for authoring provider entries in `src/catalogue/<id>.ts`, what `src/catalogue/catalogue.test.ts` enforces, and how entry recordings work. For the quick contributor guide, see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Sign-in and entry structure

- One file per provider: `src/catalogue/<id>.ts`, exporting `defineProvider({ id: '<id>', ... })` as `<id>` (lowercase letters and digits, starting with a letter).
- State only what differs from defaults. See [`catalogue`](modules/catalogue.md) for every field and the [design doc](design/entries-and-engine.md#auth) for sign-in rules.
- Cite the provider's official `https://` docs URL in `docs` on the entry and on every declared operation. Leave out any fact you cannot cite.
- Write all header names in lowercase (for example `x-api-key`).
- Pick one or two `categories` from the closed list, primary first. Declare the operations of that category's template (and `search` beside `list` when documented). See [Breadth entries](design/entries-and-engine.md#breadth-entries).
- Declare all documented sign-ins in one pass: OAuth 2 first, then `key`, then `token`. Later sign-ins may override `fields`, `http` (`baseUrl` and `host` only), `identify`, and `save` ([sign-in alternatives](design/entries-and-engine.md#sign-in-alternatives)).

### Starter examples by auth mode

| Sign-in | Reference entry |
|---|---|
| API key only | `src/catalogue/serpapi.ts` |
| OAuth 2 + API key | `src/catalogue/linear.ts` |
| OAuth 2 only | `src/catalogue/microsoft.ts` (drop the skeleton's secret field; the grant is the secret) |
| Token request | `src/catalogue/zoom.ts` |

### OAuth 2 and key sign-in details

- **One OAuth 2 app per entry.** If a provider replaces earlier scopes on re-consent (like Atlassian), note in the leading comment that apps connecting multiple products need a separate OAuth 2 app for each.
- **Partner-reviewed OAuth 2.** Declare it only when public docs cover the full flow (authorize URL, token URL, scopes, refresh) and note the review in the leading comment. Put user-facing consent notes in `help`, never developer notes. If URLs or scopes require onboarding, leave OAuth 2 out (wait or declare the key alone).
- **Personal / account-owner keys.** Declare a key the docs reserve for personal use, with `help` starting `"For your own <provider> account"` (or the provider's noun: store, Project) and naming the multi-account sign-in if documented. Omit the entry if the provider's terms forbid using the key in your own app.
- **Key `help`.** Name required token type, scopes, access level, role, or expiry defaults when docs make them matter.
- **PKCE.** Enabled by default. Set `pkce: false` only when the provider's docs explicitly say it is refused (cite in a comment) or a real sign-in failed with it on (note what happened).
- **Client authentication.** Use `clientAuth: 'basic'` (form-encoded pair per RFC 6749 §2.3.1). Use `'basicRaw'` only when docs explicitly require raw `base64(client_id:client_secret)` without encoding; a sample command alone is not proof.
- **Revoke (RFC 7009 §2.1).** Declare `revoke` whenever documented ([Revoke: one standard](design/entries-and-engine.md)). Default to `token: ['refresh', 'access']` unless docs specify otherwise (quote in a comment). Match documented client auth, else `revocation_endpoint_auth_methods_supported`, else `'basic'` (use raw only if required). Leave `revoke` out only with a comment quoting why.

## Operations, parameters, and result shapes

- **Result keys.** Mark a key required only when docs explicitly mark it required (`required` list, prose, or GraphQL `!`), or it is the record's `id`. An example value or non-nullable type alone is not enough. Keep the list envelope required.
- **Parameters.** Mark required only when docs mark it required. Conditionally required parameters stay optional with the condition in `description`. Always declare:
  - Every required path, query, or body parameter.
  - Any parameter that turns paging on.
  - Container filters when docs require at least one filter (or use `anyOf` if none is a single container).
  - Operation-specific required headers as `in: 'header'` (for example PagerDuty's `From`) or literal-typed headers for fixed values (Cal.com's `cal-api-version`).
  - `enum` must list two or more values.
- **Literal types.** Use literals (`send: true`, `actor_type: 'agent'`) for values the docs fix ("Must be ..."), top-level, nested, or in list items. Never use literals in `result`.
- **Alternative required sets (`anyOf`).** When docs require at least one of several input sets to find or create a record (`[['email'], ['phone', 'last_name']]`), make each parameter optional and declare `anyOf`. Do not repeat the rule in descriptions. Choose the reading that rejects fewer valid calls; omit `anyOf` if docs only list lookup options without requiring one.
- **Downloads and uploads.**
  - File byte downloads use `result: 'bytes'` and names like `<items>.download`, `<versions>.download`, `<objects>.download`, or `<assets>.download`. Path keys containing `/` use `segments: true`.
  - `multipart/form-data` requests declare `multipart: true`, with `form` parameters in documented order and `'bytes'` for file parts.
  - Raw byte uploads declare one `body` parameter of type `'bytes'`.
- **Extra bases.** Operations on another fixed base path or host declare `base`, referencing `http.bases`.
- **Empty JSON bodies (`json: true`).** Use when docs require a JSON body on a call with no body parameters (also on `identify` or request revokes). Never on `GET`, GraphQL, or form calls.
- **Empty 204 reads (`noContent: 'null'`).** Declare only when the operation's own page says 204 means empty/missing, not from a generic status table.
- **Credit-spending calls.** Mark `kind: 'write'` regardless of HTTP method and cite the credits page in the leading comment.
- **Headers.** Put every header required on all requests into `http.headers`, including `content-type`.
- **Page / offset paging.** Declare once docs state where numbering starts (even if past-end behavior is undocumented; the engine stops on an empty list or fails on `page_repeated`). Set `first` only when docs require a first value, behave differently without it, or use 1-based offsets (cited). Declare `total` beside a response count when past-end repeats the last page, is undocumented, or when the records list is optional/nullable.

## Category safety rules

- **Writes reaching people.** (Messages, customer replies, invites.) Note this in the leading comment and declare any opt-out or internal-only parameter (optional unless required). Do not expose author-impersonation fields on replies, notes, or updates unless the API requires naming the sending agent (explain in `description`). Never expose paths or enum values that send from an update, delete, or mark spam. If a numeric/open status cannot be an enum, list covered values in `description` and note if spam/deleted values are not checked.
- **`marketing`.** Never declare audience-sending writes: campaign/post creates must stay drafts (via literal or documented default). Subscriber writes and tracked events count as writes reaching people.
  - *Links:* create only (`POST`, comment noting immediate public visibility); no updates, deletes, signed/private/internal URLs, or creator contact info.
  - *Referrals:* reads only; partner name/email only on `<partners>.list`/`.search`/`.get` (comment noting personal data); never phone, address, DOB, payout/PayPal email, tax ID, bank details, tokens, or secrets.
- **`finance`.** Never move money or email customers: invoice/bill creates stay drafts; customer/contact/vendor writes omit payment/card/bank/billing/emailing fields (turn off with literals where available). Note in `description` if account notifications may email an address field. Every write is `kind: 'write'`.
- **`hr`.** Never act on a person or trigger pay: no person create/update; time-off creates only if guaranteed to await approval; candidate creates only if guaranteed no email is sent; notes only if internal; goal creates only as forced drafts. Never declare sensitive personal data in `result` (national ID, bank details, pay, DOB, home address, health, background check results). Fix profile parameters via literals to omit personal data. Note in webhook comments if deliveries can carry personal data. Every write is `kind: 'write'`.
- **`storage`.** Never destroy or publish data (no delete, overwrite, move, rename, copy-over, share/public URL, ACL/permission/policy change, pre-signed URL, key, or lifecycle rule; no admin/impersonation headers). Writes only add (folder/container create, bounded upload tickets, non-overwriting private uploads) with guards as literals on `required` parameters (no `key?` above). Omit writes that expose files publicly by default. Every operation must declare `result` with no `'unknown'` and no content link keys (`url`, `uri`, `href`, `link`, `download`, `preview`, `thumbnail`, `playback`, `signed`, `share`, `embed`, except upload ticket answers and `_embedded` containers; comment omitted keys). Request the narrowest scope (never a write scope that also grants sharing/permissions on user files unless limited to app-created/picked files like `drive.file`, documented in a comment). Every write is `kind: 'write'`.
- **`ecommerce`.** Reads only (`GET`, `HEAD`, GraphQL query, or documented read `POST`, named `list`, `get`, or `search`), narrowest read scopes, every `result` declared with no `'unknown'`. Buyer PII (name, email, phone, address) only on `customers.list` and `customers.get` (comment noting personal data and provider gate); never cards, PINs, POS location, IPs, or access links/tokens (public product page URLs are fine).

## What `src/catalogue/catalogue.test.ts` enforces

The table test validates every file in `src/catalogue/` automatically, with no per-entry test code:

- **Format & identity:** Matches entry types with no unknown keys, no functions, no `TODO`, JSON-serializable unchanged, unique `id` matching filename, valid `https://` `docs` on entry and every operation, 1–2 unique `categories` from the closed list.
- **Credentials & templates:** `auth.send` templates use only `{token}` (or key secret field) and declared fields, contain no control characters, never spell out defaults, and no field is named `token`. Every header name is a lowercase HTTP token.
- **SigV4 & XML (`send: { sigv4 }`):** Key sign-in only, `s3`, `accessKey` is one plain field, `region` is a literal or one plain field. No `authorization`, `host`, or `x-amz-*` headers/params. No `'bytes'` params or `multipart` (downloads are `GET` with `result: 'bytes'`). Uses `http.xml`: non-download/non-HEAD results are single-key objects without `number`; paging is `cursor`, `nextUrl`, or `linkHeader` without `more`; `equals` values are strings; no list index paths.
- **Sign-ins & fields:** At most one of each kind, ordered `oauth2`, `key`, `token`. Overrides (`fields`, `http.{baseUrl,host}`, `identify`, `save`) allowed only on later sign-ins, whose `save` cannot read `callback.*`. Key/token entries have one secret field and no scopes/RFC 7009 revoke; OAuth 2 entries declare scopes. No `identify`/`save` reads the token from `tokenAnswer.*`; no `save` key shadows a field. Unique field names; `choices` non-empty and unique containing `default`; secret/`optional` fields have neither. `optional` fields are plain and used only as whole `http.headers` values.
- **Hosts, URLs, and headers:** Base placeholders name plain fields or `save` keys (with `http.host` for host placeholders; `'*'` only when whole host is a typed field without literal ports). `http.bases` hold no placeholders. `http.headers` placeholders name plain fields or `save` keys (never secrets, `{token}`, credential headers, `authorization`, `cookie`, `host`, `content-type`, or framing headers; saved keys never beside request revokes). Host `choices` need a domain in `http.host` (never `'*'`), at most one per sign-in, optional `hosts` map for paired sign-in/API hosts, never beside `http.bases`.
- **OAuth 2 specifics:** `send` is header or Basic (never `query`) with no secret fields. `repeat` names `scope` (with non-empty `scopes.default` and `requireGranted`) and/or `redirect_uri` once. `{clientId}` appears only in fixed-host authorize paths, `client` revoke paths, and `http.headers`. `exchangeParams` never shadow engine params and contain no templates. `{appKey}` appears only in `http.headers` or `token` request body values. OAuth 2 reads every plain field; URLs share one host when any is typed; public clients (`clientAuth: 'none'`) keep PKCE.
- **Webhooks:** `{body}` is always signed; `{timestamp}` is signed iff a timestamp is declared (read separately, valid unit, or `unchecked: true` on `hmac` only). Signed schemes (`hmac`, `ed25519`, `publicKey`) use body paths for `deliveryId`. `part` has no delimiter/whitespace and no sibling `prefix`. `publicKey` uses `rsa-sha256` or `rsa-sha512` with distinct `keyId` header. `challenge` rules match valid body/query/header sources and `unsigned` only when documented; `hmac` only where the provider hashes the echoed value with the secret, answered as JSON. `deauthorize` names the provider's app-removal notice and the body path of the account id identify keeps.
- **Retries:** `retry.wait` and rate-limit `wait` use valid units (`s`, `ms`, `epochSeconds`, `epochMs`, `iso8601`). `retry.defaultWaitMs <= maxWaitMs` (default 60,000) and never beside `onlyStated`.
- **Operations:** Every `{name}` in a path is a required path param. Every param fits the method/body type and never collides with paging `send`. No literals in `result`, no empty/typo literals, no `nullable` literals. Paged ops name valid shapes and no `notFound`; `noContent` only on non-`bytes` reads; `records` reaches a list (matching `list` on `page`/`offset`/`last`, with `total` if `key?`). `first` is `1` on `page` and `0`/`1` on `offset`, never beside `zeroBased`. `anyOf` has 2+ sets of declared non-required args. No duplicate GraphQL queries, no client-method name clashes, no dotted prefix clashes.

## Entry recordings

A recording at `src/catalogue/<id>.recording.json` (or `<id>.<part>.recording.json`) adds a replay test:

- **Replay check:** Signs in once with a good key (must succeed, returning an account if `identify.id` is declared) and once with a bad key (must fail as `rejected`), without exceeding recorded exchanges.
- **Shape:** `{ provider, synthetic, source, recordedAt, exchanges }`, where each exchange is `{ key: 'good' | 'bad', method, url, body?, status, headers?, response }`. Replay matches method, full URL, and body, filling plain fields with kit values (`default`, else first choice, else first allowed host for whole-host fields, else `kit-<name>`).
- **Recording from a test account:**
  ```sh
  printf 'Key: ' && read -rs RECORD_KEY && \
    RECORD_KEY="$RECORD_KEY" RECORD_PROVIDER='linear' \
    pnpm vitest run src/record.test.ts
  # Add RECORD_VALUES='{"apiHost":"api.intercom.io"}' when the entry has plain fields.
  ```
  - For OAuth 2 entries, pass a test account's access token as `RECORD_KEY`. For dual OAuth 2 + key entries, record the key or token sign-in.
  - Provide every host placeholder value in `RECORD_VALUES` as a bare host (no `https://`).
  - Only a live capture (`synthetic: false`) upgrades an entry's tier to `recorded`. Hand-authored recordings from docs use `synthetic: true` (tier stays `declared`). Never copy files from `.record-test-*`.
  - See [`testing`](modules/testing.md#recording-an-entry-with-no-module) for exact scrubbing, swapping, and refusal rules.
