# Metabase

Generated from [`src/catalogue/metabase.ts`](../../src/catalogue/metabase.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.metabase.com/articles/set-up-metabase-from-code-with-the-api>
- Import: `import { metabase } from '0-integrations/catalogue/metabase'`
- Categories: analytics
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Token

Credentials are posted to `https://{host}/api/session` for a short-lived token, sent in the `x-metabase-session` header and renewed on expiry or 401; nothing is revoked.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Metabase host | the user | The host name of your self-hosted Metabase as its Site URL gives it (the web address people use to access it), such as metabase.example.com, without https://. If its HTTPS port is not 443, add it (metabase.example.com:8443); if it runs on a subpath, add that too (example.com/metabase), though Metabase does not officially support a subpath. Its HTTP port (MB\_JETTY\_PORT, 3000 by default) and any other plain HTTP server, or one with a certificate that is not publicly trusted, cannot connect. Not for a Metabase Cloud account. |
| `username` | Email | the user |  |
| `password` | Password | the user, secret |  |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
