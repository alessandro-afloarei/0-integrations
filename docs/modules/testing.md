# `testing`

`0-integrations/testing` provides fakes, in-memory stores, webhook delivery generators, and contract tests so you can test integrations without network calls or external databases.

## Exports

| Export | Purpose |
|---|---|
| `fakeFetch(routes)` / `sequence` / `respondFrom` | Scripted `fetch` replacement recording every call (`method`, `url`, `headers`, `body`, `bytes`). |
| `fakeProvider(entry, options)` | Derives full fake routes from any catalogue entry (auth, identify, operations, paging, downloads, XML, SigV4). |
| `fakeDelivery(webhook, options)` | Signs a realistic webhook delivery (or challenge) matching an entry's `webhook` config. |
| `kitValues(entry)` | Returns deterministic stand-in `values` for an entry's plain/saved fields. |
| `memoryStore()` / `memoryKeys()` / `memoryLock()` / `openLock()` | In-memory `ConnectionStore`, `Keys` (driven by `Date.now()`), and locks for tests and local dev. |
| `checkConnectionStore(store)` | Contract suite for any custom `ConnectionStore` (concurrency, CAS, case sensitivity, isolation, `withAccount`, `webhook` and `all`). |
| `checkKeys(keys)` | Contract suite for TTL, atomic `add`/`take`, non-consuming `get`, lock leases, and `pace` when the store has it. |

Deep provider modules also ship tailored fakes at `0-integrations/<id>/fake` (for example `fakeHubSpot`, `fakeNotion`).

## A fake derived from an entry

`fakeProvider(entry, { key, values?, account?, client?, code?, expiresIn?, operations? })` derives working routes for any entry: checks auth (header, Basic, query, SigV4, token/OAuth 2), answers `identify`, and synthesizes responses from each operation's `result` (2 pages for paged ops, 302 download redirects, XML when `http.xml: true`). Override any operation via `operations`. Pass complete `values` (defaults are not auto-applied).

```ts
// Custom operation handler:
const { fetch } = fakeFetch(fakeProvider(notion, { key: 'kit-token', operations: {
  'pages.markdown': call => ({ markdown: `# Page ${call.path.pageId ?? ''}`, truncated: false }) } }));
const page = await client(notion, { token: 'kit-token', fetch }).pages.markdown({ pageId: 'p1' });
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

Run `checkConnectionStore(store)` and `checkKeys(keys)` against your Postgres/Redis/custom storage in CI. Both use random prefixes/IDs so they are safe on a shared test database and throw `checkConnectionStore: <reason>` or `checkKeys: <reason>` on failure (`checkKeys` waits ~1s to verify TTL expiry).

## A delivery for a webhook route

`fakeDelivery(webhook, { url, body?, at?, challenge? })` returns `{ secret, request }` signed to match any webhook declaration (`hmac`, `ed25519`, RSA `publicKey` / JWKS, `jwt`, `standard`, `token`, `basic`), including `deliveryId` / `deliveryId.each` fields and challenges. See [`webhooks`](webhooks.md#receiving-a-delivery).

## The provider kit

Deep provider modules run `providerKit(scenario, { recording, fake })` or `lookupKit(scenario, { recording, fake })` from `src/kit.test-support.ts` against recordings at `src/catalogue/<id>.recording.json` so fakes stay faithful to provider responses.

To replace a synthetic `providerKit` recording from a dedicated test account:

```sh
printf 'Key: ' && read -rs RECORD_KEY && \
  RECORD_KEY="$RECORD_KEY" RECORD_PROVIDER='google.mail' RECORD_ACCOUNT='test@example.com' \
  pnpm vitest run src/record.test.ts
```

`providerKit` recordings keep full provider responses (including mailbox contents) — record only from a small test account and manually scrub before committing.

## Recording an entry

The entry recorder captures an identity check only and scrubs keys, tokens, account IDs, names, and saved values to `kit-*` stand-ins (keeping secrets out of shell history):

```sh
printf 'Key: ' && read -rs RECORD_KEY && \
  RECORD_KEY="$RECORD_KEY" RECORD_PROVIDER='linear' \
  pnpm vitest run src/record.test.ts
# Add RECORD_VALUES='{"apiHost":"api.intercom.io"}' for entries with plain host/region fields (bare host only).
```

- Refuses to write if a redirect occurred, a value is < 4 chars, a real value leaked, or replay fails.
- `src/fixtures-privacy.test.ts` catches non-reserved emails and phone numbers, not names or IDs — always inspect recordings before committing and never copy files from `.record-test-*`.
