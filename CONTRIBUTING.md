# Contributing

## Commands

Run `pnpm install` first (Node 22+).

| Command | Purpose |
|---|---|
| `pnpm check` | Typecheck, ESLint (0 warnings), `knip`, and unit tests. Required before opening a PR. |
| `pnpm e2e` | Builds `dist/` and runs `e2e/` against built subpaths. Set `INTEGRATIONS_TEST_DATABASE_URL` and `INTEGRATIONS_TEST_REDIS_URL` to include live Postgres and Redis tests. With the first one set, `e2e/sync-live.e2e.ts` also syncs real test accounts: Pipedrive with `INTEGRATIONS_LIVE_PIPEDRIVE_DOMAIN` and `INTEGRATIONS_LIVE_PIPEDRIVE_TOKEN` (it adds persons and deletes them again), HubSpot with `INTEGRATIONS_LIVE_HUBSPOT_TOKEN` (it only reads, and needs one contact). |
| `pnpm consumer` | Packs and installs the tarball in a temp folder, checks every subpath export, and verifies `zod` never leaks into `.d.ts`. Add `--browser` with `INTEGRATIONS_TEST_DATABASE_URL` to test the React screen in Chromium. |
| `pnpm providers` | Regenerates `docs/providers.md` and `docs/providers/<id>.md` from `src/catalogue/`. |
| `pnpm new <id>` | Scaffolds `src/catalogue/<id>.ts` (supports `--auth key\|oauth2\|token`). |
| `pnpm build` | Builds ESM output, `.d.ts` files, and `dist/catalogue.json`. |

## Adding a provider

Every provider is one plain-data file at `src/catalogue/<id>.ts` exporting `defineProvider({ id: '<id>', ... })` as `<id>`. No registry edit or test code is needed — `src/catalogue/catalogue.test.ts` and `e2e/sweep.e2e.ts` test every entry automatically.

1. Scaffold the file: `pnpm new <id>` (or `pnpm new <id> --auth oauth2`).
2. Fill it from the provider's official docs:
   - Declare only what differs from defaults ([`catalogue`](docs/modules/catalogue.md)).
   - Cite official `https://` docs on the entry and every operation.
   - Follow [`docs/entry-rules.md`](docs/entry-rules.md).
3. Regenerate docs and verify:
   ```sh
   pnpm providers
   pnpm check
   pnpm e2e
   ```
4. Optional — record from a test account following [`testing`](docs/modules/testing.md#recording-an-entry). Scrub and review for personal data before committing.
5. Add one line under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md) and open a PR.

If a provider needs an engine feature that does not exist yet, declare only what fits (or open a [provider request](.github/ISSUE_TEMPLATE/provider-request.yml)). Add an end-to-end case under `e2e/mechanisms/` in any PR that adds an engine mechanism.

## Adding a deep provider module

Add `src/<id>/<id>.ts` only when custom code is needed (rich parsing, incremental reads, hosted sign-in). Build on its catalogue entry and include:

- A fake at `src/<id>/fake.ts` and kit tests (`providerKit` or `lookupKit`).
- A guide at `docs/modules/<id>.md`, a row in [README.md](README.md#providers), and `./<id>` + `./<id>/fake` in `package.json`.

## Privacy, licensing & security

- **No personal data in fixtures:** `src/fixtures-privacy.test.ts` flags non-reserved emails and real phone numbers, but review every recording for names and IDs before committing.
- **Original code only:** Write entries from official provider documentation. Only Apache 2.0 or MIT code may be copied (credited in `NOTICE` and a header comment). Never copy from copyleft or source-available repos.
- **Releases:** Maintainers bump `package.json`, move `## Unreleased` in [CHANGELOG.md](CHANGELOG.md) under the new version, and push a matching `v*` tag to verify and stage on npm.
- **Security:** Report vulnerabilities privately via [SECURITY.md](SECURITY.md).
