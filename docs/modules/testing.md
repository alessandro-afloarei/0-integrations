# `testing`

`0-integrations/testing` provides fakes, in-memory stores, webhook delivery generators, and contract tests so you can test integrations without network calls or external databases.

## Exports

| Export | Purpose |
|---|---|
| `fakeFetch(routes)` / `sequence` / `respondFrom` | Scripted `fetch` replacement recording every call (`method`, `url`, `headers`, `body`, `bytes`). |
| `fakeProvider(entry, options)` | Derives full fake routes directly from any catalogue entry (auth, identify, operations, paging, downloads, XML, SigV4). |
| `fakeDelivery(webhook, options)` | Signs a realistic webhook delivery (or challenge) matching an entry's `webhook` config. |
| `kitValues(entry)` | Returns deterministic stand-in `values` for an entry's plain/saved fields. |
| `memoryStore()` / `memoryKeys()` / `memoryLock()` / `openLock()` | In-memory `ConnectionStore`, `Keys` (driven by `Date.now()`), and locks for tests and local dev. |
| `checkConnectionStore(store)` | Contract test suite for any custom `ConnectionStore` (concurrency, CAS, case sensitivity, isolation, and `withAccount` when the store has it). |
| `checkKeys(keys)` | Contract checks for TTL, atomic `add`/`take`, non-consuming `get` when supplied, and lock leases. |

Deep provider modules also ship tailored fakes at `0-integrations/<id>/fake` (for example `fakeHubSpot`, `fakeNotion`).

## A fake derived from an entry

`fakeProvider(entry, { key, values?, account?, client?, code?, expiresIn?, operations? })` derives working HTTP routes for any entry:

- **Auth:** Checks `key` (header, Basic, query, SigV4, or token/OAuth 2 exchange), PKCE, scopes, refresh, and revoke. Returns `401` on invalid credentials (`403` on bad SigV4).
- **Identify & operations:** Answers `identify` with `account` (default `kit-account` / `kit-name`). Synthesizes responses from each operation's `result` (2 pages for paged ops, 302 download redirects to `https://download.kit.test`, XML when `http.xml: true`). Override any operation in `operations`.
- **Strictness:** Pass complete `values` (defaults are not auto-applied). Unmatched GraphQL queries throw; unmatched URLs fail as `unavailable`.

```ts
// Key provider:
const key = signInWith(trello, 'key');
const { fetch } = fakeFetch(fakeProvider(key, { key: 'kit-token', values: { apiKey: 'kit-key' } }));
const { account } = await finishConnect(key, { secret: { apiToken: 'kit-token' }, values: { apiKey: 'kit-key' }, fetch });
```

```ts
// Custom operation handler:
const { fetch } = fakeFetch(fakeProvider(notion, { key: 'kit-token', operations: {
  'pages.markdown': call => ({ markdown: `# Page ${call.path.pageId ?? ''}`, truncated: false }) } }));
const page = await client(notion, { token: 'kit-token', fetch }).pages.markdown({ pageId: 'p1' });
```

```ts
// Token provider (`key` is the secret field; calls use `kit-token`):
const values = { accountId: 'kit-account', clientId: 'kit-client' };
const s2s = signInWith(zoom, 'token');
const { fetch } = fakeFetch(fakeProvider(s2s, { key: 'kit-secret', values }));
const { account } = await finishConnect(s2s, { secret: { clientSecret: 'kit-secret' }, values, fetch });
```

```ts
// OAuth 2 provider:
const redirectUri = 'https://app.example.test/callback';
const start = await startConnect(linear, { clientId: 'kit-client', redirectUri, state: 'kit-state' });
const { fetch } = fakeFetch(fakeProvider(linear, { key: 'kit-token' }));
const code = new URL((await fetch(start.url)).headers.get('location') ?? '').searchParams.get('code') ?? '';
const { account } = await finishConnect(linear, {
  client: { clientId: 'kit-client', clientSecret: 'kit-secret' },
  code, redirectUri, codeVerifier: start.codeVerifier, fetch, onRevokeFailed: () => undefined,
});
```

## Store contract tests

Run `checkConnectionStore(store)` and `checkKeys(keys)` against your own Postgres/Redis/custom storage in CI. Both use random prefixes/IDs so they are safe on a shared test database and throw `checkConnectionStore: <reason>` or `checkKeys: <reason>` on failure. (`checkKeys` waits ~1s on the real clock to verify TTL expiry.)

## A delivery for a webhook route

`fakeDelivery(webhook, { url, body?, at?, challenge? })` returns `{ secret, request }` signed to match any webhook declaration (`hmac`, `ed25519`, RSA `publicKey` / JWKS, `standard`, `token`, `basic`), including `deliveryId` / `deliveryId.each` fields and `challenge` handshakes. See [`webhooks`](webhooks.md#receiving-a-delivery).

## End to end

- **`pnpm e2e`** — Builds the package and tests every subpath import (`0-integrations/*`) against a local HTTP world serving derived fakes through [examples/reference-app](../../examples/reference-app).
  - Set `INTEGRATIONS_TEST_DATABASE_URL` (role needs `CREATEDB`) and `INTEGRATIONS_TEST_REDIS_URL` to include live Postgres and Redis concurrency tests.
  - `e2e/mechanisms/` tests real-socket wire behaviors: `redirects`, `bodies`, `downloads`, `time`, `webhook-bytes`, `guard`, `signature`, and `xml`.
  - **Scope of the sweep:** Catches contradictory entry facts, engine bugs, and wiring defects. Because fakes are derived from the entries, wrong provider facts (wrong path, header, or param name) can only be caught by provider docs, live recordings, or live checks.
- **`pnpm consumer`** — Packs the tarball, installs it in a temporary folder outside the repo, imports every subpath, and verifies types (confirming `zod` never appears in `.d.ts`).
- **Emulator cross-check (`e2e/emulate.e2e.ts`)** — Cross-checks supported entries (GitHub, Linear, Stripe, Slack, Okta, Vercel, Resend, Google, Microsoft, S3) against the pinned `emulate` dev dependency. Provider docs win on disagreements; passes do not change entry tiers.

## Workflow checks

The [app suite](../../e2e/app.e2e.ts) checks saved connections with controlled responses for Slack, Stripe, Google Drive, Zoom, Help Scout and Microsoft Graph. The [Postgres suite](../../e2e/postgres.e2e.ts) connects Linear and checks the [example writer](../../examples/linear-sync/store.ts) against persisted issues and checkpoints. These tests run without live accounts.

## The provider kit

Deep provider modules run `providerKit(scenario, { recording, fake })` (for paged providers) or `lookupKit(scenario, { recording, fake })` (for credit-spending lookup providers) from `src/kit.test-support.ts`. Running the same scenario on both the recording and the fake keeps fakes faithful to provider responses.

Recordings live at `src/catalogue/<id>.recording.json` (or `<id>.<part>.recording.json`). `lookupKit` fixtures stay synthetic (recording live lookups spends credits, and the recorder refuses modules without a paged `providerKit` scenario). To replace a synthetic `providerKit` scenario recording from a dedicated test account:

```sh
printf 'Key: ' && read -rs RECORD_KEY && \
  RECORD_KEY="$RECORD_KEY" RECORD_PROVIDER='google.mail' RECORD_ACCOUNT='test@example.com' \
  pnpm vitest run src/record.test.ts
```

Pass `RECORD_ACCOUNT` for scenarios that define a stand-in account (for example `google.mail`, `microsoft.mail`, `unipile.mail`). **Unlike the entry recorder below, `providerKit` scenario recordings keep full provider responses (including mailbox contents)** — record only from a small test account and manually review/scrub the file before committing.

The recorder saves the credential kind, operation, scenario, capture date and source. The provider guide replays each real capture on its own. For a module, the first page must contain records with no skips and the identity check must reject a bad key. Supplying an OAuth access token exercises API access only. An OAuth sign-in claim requires a separate replay of the actual authorization code exchange.

## Recording an entry with no module

The entry recorder captures an identity check only. Run it with a test-account key and keep the secret out of shell history.

```sh
printf 'Key: ' && read -rs RECORD_KEY && \
  RECORD_KEY="$RECORD_KEY" RECORD_PROVIDER='linear' \
  pnpm vitest run src/record.test.ts
# For entries with plain fields (such as host/region), add RECORD_VALUES:
# RECORD_KEY="$RECORD_KEY" RECORD_PROVIDER='intercom' RECORD_VALUES='{"apiHost":"api.intercom.io"}' pnpm vitest run src/record.test.ts
```

- **`RECORD_KEY`:** Secret field value (or an OAuth 2 access token for an OAuth entry with `identify.request`).
- **`RECORD_VALUES`:** Non-secret plain values. Required for every host placeholder (bare host only, no `https://`).
- **Scrubbing:** Keeps only headers/paths the entry reads, swaps keys/tokens/account IDs/names/saved values for `kit-*` stand-ins, and refuses to write if a redirect occurred, a value is < 4 chars, a real value leaked anywhere in an exchange, or the replay check fails.
- **Manual review:** `src/fixtures-privacy.test.ts` catches non-reserved emails and phone numbers, not names or IDs. Always inspect the recording before committing, and never copy files from `.record-test-*`.
