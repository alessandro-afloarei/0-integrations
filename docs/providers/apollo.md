# Apollo

Generated from [`src/catalogue/apollo.ts`](../../src/catalogue/apollo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `apollo`, imported from `0-integrations/catalogue/apollo`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.apollo.io/reference/authentication
- Base URL: `https://api.apollo.io/api/v1`

## Sign-in

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Apollo account: a master API key, or a key given api/v1/users/api_profile, which sign-in calls, and every endpoint your app calls. |

```ts
import { apollo } from '0-integrations/catalogue/apollo';

// In integrations({ ... }):
entries: [apollo],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/apollo.
const api = await app.open(apollo, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
