# Exa

Generated from [`src/catalogue/exa.ts`](../../src/catalogue/exa.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `exa`, imported from `0-integrations/catalogue/exa`
- Categories: search
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://exa.ai/docs/reference/search
- Base URL: `https://api.exa.ai`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { exa } from '0-integrations/catalogue/exa';

// In integrations({ ... }):
entries: [exa],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/exa.
const api = await app.open(exa, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
