# Lusha

Generated from [`src/catalogue/lusha.ts`](../../src/catalogue/lusha.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `lusha`, imported from `0-integrations/catalogue/lusha`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.lusha.com/authentication
- Base URL: `https://api.lusha.com`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { lusha } from '0-integrations/catalogue/lusha';

// In integrations({ ... }):
entries: [lusha],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/lusha.
const api = await app.open(lusha, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
