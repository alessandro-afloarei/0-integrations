# Unipile

Generated from [`src/catalogue/unipile.ts`](../../src/catalogue/unipile.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `unipile`, imported from `0-integrations/catalogue/unipile`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developer.unipile.com/v2.0/docs/api-keys
- Base URL: `https://api.unipile.com/v2`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { unipile } from '0-integrations/catalogue/unipile';

// In integrations({ ... }):
entries: [unipile],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/unipile.
const api = await app.open(unipile, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
