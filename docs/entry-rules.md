# Catalogue entry rules

Rules for authoring provider entries in `src/catalogue/<id>.ts`. Mechanical schema and placement rules are enforced automatically by `pnpm check` (`src/catalogue/catalogue.test.ts`); this guide covers judgment calls tests cannot verify.

## General rules

- **One file per provider:** `src/catalogue/<id>.ts` exporting `defineProvider({ id: '<id>', ... })` as `<id>` (lowercase letters/digits, starting with a letter). State only what differs from defaults ([`catalogue`](modules/catalogue.md)).
- **Cite everything:** Put official `https://` doc URLs on `docs` for the entry and every operation. Leave out uncited fields or endpoints.
- **Headers:** Lowercase all header names; put headers required on every request in `http.headers`.
- **Sign-in order:** Declare all documented sign-ins in one pass: `oauth2`, then `key`, then `token`. Later sign-ins may override `fields`, `http.{baseUrl,host}`, `identify`, and `save`. Starter examples: `serpapi.ts` (key), `linear.ts` (OAuth 2 + key), `microsoft.ts` (OAuth 2), `zoom.ts` (token).

## Sign-in judgment calls

- **Partner-reviewed OAuth 2:** Declare only when public docs give the full flow (authorize URL, token URL, scopes, refresh). Put user-facing consent notices in `auth.help`, never developer notes.
- **Personal keys:** Declare if terms allow using them in your own app; start `field.help` with `"For your own <provider> account"` and name the multi-account sign-in if documented. Keep `help` concise.
- **PKCE:** On by default. Set `pkce: false` only when docs state it is refused or a real sign-in failed with it.
- **Client auth:** Use `'basicRaw'` when the docs state the header as the base64 of `client_id:client_secret`, in words or as a formula, with no encoding step. Otherwise use `'basic'` (RFC 6749 §2.3.1 form-encoded): a sample command alone, such as `curl -u`, states nothing. The two differ only for an ID or secret with a character outside letters, digits and `*-._`.
- **Revoke:** Declare whenever documented. Default to `token: ['refresh', 'access']` unless docs specify otherwise.

## Operations & shapes

- **Result & parameter requiredness:** Mark a field required only when docs explicitly mark it required (or it is the record's `id`). Keep list envelopes required. Use `anyOf` for alternative required input sets; use literals for fixed parameter values (never in `result`).
- **Special flags:**
  - `kind: 'write'` on credit-spending or people-reaching calls regardless of HTTP method (prevents retries).
  - `once: { name }` only where the operation's own page, or a page about all such calls, says that the provider does a repeat with the same key once. `name` is the header, or the parameter that holds the key; `max` and `uuid` as the page states them. Say in a comment how long the key is kept, with the page.
  - `noContent: 'null'` only when the operation's own page says `204` means empty/missing.
  - `first` on `page`/`offset` paging only when docs require a starting value or use 1-based offsets; declare `total` when past-end repeats or the records key is optional.
  - `since: { param }` only on `cursor`, `last`, or `linkCursor: true` lists where docs explicitly state `param` filters by modification time in ISO 8601 UTC (`Z`) and works alongside paging. Where the docs state another form, add `unit`: `'epochSeconds'` or `'epochMs'` for a Unix time (the parameter is then an `integer`), `'date'` for a day as `YYYY-MM-DD`. Where the time is part of what the parameter holds, add `value` with `{since}` in its place: a text (`'updateddate.GE:{since}'`), or an object for a `body` or `variables` parameter (`{ updatedAt: { after: '{since}' } }`). Where the docs say a next page takes the cursor alone, mark the parameter `firstPage: true`.

## Category templates

Name operations `<noun>.<verb>` using the provider's plural noun in lowerCamelCase (`list`, `get`, `create`, `update`, `search`, plus `download` in `storage`; no `delete` unless explicitly safe).

| Category | Standard operations |
|---|---|
| `tasks` | `<items>.list/get/create/update`, `<containers>.list` |
| `docs` | `<pages>.list` (or `.search`), `<pages>.get/create/update`, `<spaces>.list` |
| `chat` | `<channels>.list`, `<messages>.list/create`, `<users>.list` |
| `code` | `repositories.list/get`, `pullRequests.list/get/create` — or CI: `<runs>.list/get/create`, `<projects>.list` |
| `monitoring` | `<issues>.list/get/update`, `<projects>.list`, `<incidents>.create` |
| `crm` | `<contacts>.list/search/get/create/update`, `<companies>.list`, `<deals>.list` |
| `sales` | `<sequences>.list`, `<prospects>.list/get/create/update`, `<enrollments>.create` — or data: `<people/companies>.search/get` |
| `mail` | `<messages>.list/get`, `<folders>.list`, `<drafts>.create`, `<messages>.create` — or sending: `<emails>.list/get/create`, `<domains>.list` |
| `calendar` | `<calendars>.list`, `<events>.list/get/create/update` — or scheduling: `<eventTypes>.list`, `<bookings>.list/get/create` |
| `meetings` | `<meetings>.list/get/create/update`, `<recordings>.list` — or note-takers: `<meetings>.list/get`, `<transcripts>.get` |
| `support` | `<tickets>.list/search/get/create/update`, `<messages>.list/create`, `<notes>.create`, `<customers>.list`, `<inboxes>.list` |
| `marketing` | `<lists/campaigns/forms/channels/links/programs/partners>.list/get`, `<subscribers/posts>.list/get/create/update`, `<responses/referrals/commissions/payouts>.list` |
| `finance` | `<customers/contacts/vendors>.list/get/create/update`, `<invoices>.list/get/create`, `<payments/subscriptions/products/accounts/bills/transactions/cards>.list/get` |
| `hr` | `<employees/jobs/candidates/applications/stages/goals/reviews/courses>.list/get`, `<timeOff/candidates/notes/timeEntries/goals>.create` (draft/approval-gated only) |
| `storage` | `<drives/buckets/folders/items/objects/assets/versions>.list/get/download`, `<folders/buckets/items/objects/assets/uploads>.create` (non-overwriting only) |
| `ecommerce` | Reads only: `<products/orders/customers/locations/inventory/shipments/carriers/subscriptions/reviews/returns>.list/search/get` |

## Category safety rules

- **Writes reaching people:** Declare opt-out or internal-only parameters (`sendUpdates`, `private`) when documented. Never expose author-impersonation fields unless the API requires naming the sending agent, and never expose spam/delete actions through updates.
- **`marketing`:** Never send to audiences — campaign/post creates must remain drafts. Links: create only (`POST`), no updates/deletes or private URLs. Referrals: reads only, no tax/bank/payout/address PII.
- **`finance`:** Never move money or email customers — invoices/bills stay drafts; customer/vendor writes omit payment, bank, card, and email-sending fields. Every write is `kind: 'write'`.
- **`hr`:** Never trigger pay or message candidates/employees — no person create/update; time-off must await approval; notes internal only; goals draft only; never declare sensitive PII (national ID, bank, pay, DOB, address, health) in `result`. Every write is `kind: 'write'`.
- **`storage`:** Never destroy, overwrite, or publish files — no delete, overwrite, move, rename, share/ACL changes, or pre-signed/content link keys in `result`. Use narrowest scopes and non-overwrite literal guards. Every write is `kind: 'write'`.
- **`ecommerce`:** Reads only (`list`, `get`, `search`), narrowest read scopes, every `result` declared with no `'unknown'`. Buyer PII only on `customers.list`/`.get` (never cards, PINs, IPs, or access tokens).
