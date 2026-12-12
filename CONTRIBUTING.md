# Contributing to 0-integrations

Thanks for contributing. This guide covers local setup, checks, adding a provider, and PR expectations.

## Setup and checks

```sh
pnpm install
pnpm check       # typecheck, ESLint (0 warnings), knip, and unit tests
pnpm e2e         # builds package and runs e2e suite against dist/
pnpm consumer    # packs tarball and tests consumer imports & types
```

| Command | What it does |
|---|---|
| `pnpm check` | Typecheck, ESLint, `knip`, and Vitest (required before opening a PR). Needs no server, DB, or credentials. |
| `pnpm e2e` | Runs `e2e/` against built subpaths (`0-integrations/*`). Set `INTEGRATIONS_TEST_DATABASE_URL` and `INTEGRATIONS_TEST_REDIS_URL` to also test Postgres and Redis. |
| `pnpm consumer` | Packs and installs the tarball in a temp folder, verifies every subpath export, and confirms `zod` never leaks into `.d.ts`. |
| `pnpm consumer --browser` | Also tests the README screen in Chromium against a temporary Postgres database. Set `INTEGRATIONS_TEST_DATABASE_URL` to a test server where you can create databases. The runner needs Node 22.22.3+ on 22.x or 24.8+. It installs in the temporary consumer and checks the screen and stored rows with no live credentials. |
| `pnpm providers` | Regenerates `docs/providers.md` and `docs/providers/<id>.md` from `src/catalogue/`. |
| `pnpm new <id>` | Scaffolds a new provider entry at `src/catalogue/<id>.ts`. |
| `pnpm build` | Builds ESM output, declarations, and `dist/catalogue.json`. |

### Testing notes

- **Engine mechanisms:** Add an end-to-end case under `e2e/mechanisms/` in the PR that adds the mechanism.
- **New entries:** Add no test code. `src/catalogue/catalogue.test.ts` and the e2e sweep test every entry automatically. Filter a single entry in e2e by label: `-t 'linear (oauth2)'`.
- **Emulator cross-checks:** `e2e/emulate.e2e.ts` tests entries supported by the pinned `emulate` dev dependency. Provider docs remain the source of truth when they disagree; emulator passes do not change an entry's tier.

## Adding a provider (5 steps)

Every provider is a single plain-data file at `src/catalogue/<id>.ts` exporting `defineProvider({ id: '<id>', ... })` as `<id>`. No registry edit or test code is needed.

1. **Scaffold the entry:**
   ```sh
   pnpm new <id>
   ```
2. **Fill it from official provider docs:**
   - Only declare what differs from defaults ([`catalogue`](docs/modules/catalogue.md)).
   - Cite official `https://` docs on the entry and every operation. Leave out anything uncited.
   - Start from a sibling entry: `serpapi.ts` (key), `linear.ts` (OAuth 2 + key), `microsoft.ts` (OAuth 2), `zoom.ts` (token).
   - Follow the complete authoring & validation checklist in [`docs/entry-rules.md`](docs/entry-rules.md) (and the [design spec](docs/design/entries-and-engine.md)).
3. **Generate docs and verify:**
   ```sh
   pnpm providers
   pnpm check
   pnpm e2e
   ```
4. **Optional — record from a test account:**
   For evidence from a test account, follow the [recording guide](docs/modules/testing.md#recording-an-entry-with-no-module). Only claim the sign-in and operation replayed. Check the file for personal data before committing.
5. **Update changelog and open a PR:**
   Add one line under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md).

If a provider needs an engine feature that doesn't exist yet, don't force it into the wrong shape. Declare what fits (or skip the entry) and add the provider to [`docs/waiting-list.md`](docs/waiting-list.md). Mechanisms are built once three providers need them.

## Adding a deep provider module

Add `src/<id>/<id>.ts` only when a provider needs custom code (rich parsing, incremental reads, parsed webhooks, hosted sign-in). Build it on its entry with `client(entry, ...)` and include:

- A fake at `src/<id>/fake.ts`.
- Kit tests (`providerKit` or `lookupKit`) run on both the recording and the fake ([`testing`](docs/modules/testing.md)).
- A module doc under `docs/modules/<id>.md`, a row in the [README](README.md#providers), and `./<id>` + `./<id>/fake` exports in `package.json`.

## Privacy and licensing

- **Recordings hold no personal data.** `src/fixtures-privacy.test.ts` catches non-reserved emails (`example.com`, `.test`) and non-fictional `+` phone numbers, but not names, addresses, or IDs. Review every recording before committing.
- **Original code only.** Write entries and modules from each provider's own documentation.
- **No incompatible licenses.** Never copy code from Nango, Airbyte, n8n, Twenty, Midday, or the `ee/` folders of Onyx or Mastra (reading for ideas is fine).
- **Apache 2.0 / MIT code.** Permitted if credited in `NOTICE` and in a header comment naming source and license.

## Changelog and releases

- Add user-visible changes under `## Unreleased` in [CHANGELOG.md](CHANGELOG.md), including migration steps for breaking changes.
- Release PRs bump `package.json` and move `Unreleased` entries under the new version.
- Maintainers push a matching `v*` tag to trigger CI verification and npm publishing.

## Security

Do not open a public issue for a vulnerability. Follow [SECURITY.md](SECURITY.md).
