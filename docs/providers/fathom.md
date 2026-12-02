# Fathom

Generated from [`src/catalogue/fathom.ts`](../../src/catalogue/fathom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `fathom`, imported from `0-integrations/catalogue/fathom`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.fathom.ai/quickstart
- Base URL: `https://api.fathom.ai/external/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Fathom account, from User Settings, then API Access: Fathom asks an app other people install to use OAuth. The key reads the meetings you recorded or that were shared with you or your team. |

```ts
import { fathom } from '0-integrations/catalogue/fathom';

// In integrations({ ... }):
entries: [fathom],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/fathom.
const api = await app.open(fathom, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
