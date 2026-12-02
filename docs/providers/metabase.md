# Metabase

Generated from [`src/catalogue/metabase.ts`](../../src/catalogue/metabase.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `metabase`, imported from `0-integrations/catalogue/metabase`
- Categories: analytics
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://www.metabase.com/articles/set-up-metabase-from-code-with-the-api
- Base URL: `https://{host}/api`

## Sign-in

### Token

What the person enters is posted to `https://{host}/api/session` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Metabase host | the person |  |  | The host name of your self-hosted Metabase as its Site URL gives it (the web address people use to access it), such as metabase.example.com, without https://. If its HTTPS port is not 443, add it (metabase.example.com:8443); if it runs on a subpath, add that too (example.com/metabase), though Metabase does not officially support a subpath. Its HTTP port (MB_JETTY_PORT, 3000 by default) and any other plain HTTP server, or one with a certificate that is not publicly trusted, cannot connect. Not for a Metabase Cloud account. |
| `username` | Email | the person |  |  |  |
| `password` | Password | the person, secret |  |  |  |

```ts
import { metabase } from '0-integrations/catalogue/metabase';

// In integrations({ ... }):
entries: [metabase],

// The person's form posts { secret: { password }, values: { host, username } } to https://app.example.com/api/integrations/connect/metabase.
const api = await app.open(metabase, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
