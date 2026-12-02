# SerpApi

Generated from [`src/catalogue/serpapi.ts`](../../src/catalogue/serpapi.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `serpapi`, imported from `0-integrations/catalogue/serpapi`
- Categories: search
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://serpapi.com/account-api
- Base URL: `https://serpapi.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { serpapi } from '0-integrations/catalogue/serpapi';

// In integrations({ ... }):
entries: [serpapi],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/serpapi.
const api = await app.open(serpapi, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
