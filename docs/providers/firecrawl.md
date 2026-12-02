# Firecrawl

Generated from [`src/catalogue/firecrawl.ts`](../../src/catalogue/firecrawl.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `firecrawl`, imported from `0-integrations/catalogue/firecrawl`
- Categories: search
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.firecrawl.dev/api-reference/v2-introduction
- Base URL: `https://api.firecrawl.dev`

## Sign-in

### OAuth 2

The person consents at `https://www.firecrawl.dev/api/oauth/authorize`; the code is exchanged at `https://www.firecrawl.dev/api/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Firecrawl team, from the dashboard: Firecrawl asks an app where each person connects their own account to use OAuth. |

- Scopes asked: `firecrawl:global`, `offline_access`.
- Refresh: a grant with a refresh token is refreshed at `https://www.firecrawl.dev/api/oauth/token`.
- Revoke: RFC 7009 at `https://www.firecrawl.dev/api/oauth/revoke`, the refresh token.

```ts
import { firecrawl } from '0-integrations/catalogue/firecrawl';

// In integrations({ ... }):
entries: [firecrawl],
oauth: { firecrawl: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/firecrawl; the person starts with a form posted to https://app.example.com/api/integrations/connect/firecrawl.
const api = await app.open(firecrawl, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Firecrawl team, from the dashboard: Firecrawl asks an app where each person connects their own account to use OAuth. |

```ts
import { firecrawl } from '0-integrations/catalogue/firecrawl';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(firecrawl, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/firecrawl.
const api = await app.open(firecrawl, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
