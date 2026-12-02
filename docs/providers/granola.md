# Granola

Generated from [`src/catalogue/granola.ts`](../../src/catalogue/granola.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `granola`, imported from `0-integrations/catalogue/granola`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.granola.ai/introduction
- Base URL: `https://public-api.granola.ai/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { granola } from '0-integrations/catalogue/granola';

// In integrations({ ... }):
entries: [granola],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/granola.
const api = await app.open(granola, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
