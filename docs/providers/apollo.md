# Apollo

Generated from [`src/catalogue/apollo.ts`](../../src/catalogue/apollo.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.apollo.io/reference/authentication>
- Import: `import { apollo } from '0-integrations/catalogue/apollo'`
- Categories: sales
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Typed module: [`0-integrations/apollo`](../modules/apollo.md)
- Base URL: `https://api.apollo.io/api/v1`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `apiKey` | API key | the user, secret | For your own Apollo account: a master API key, or a key given api/v1/users/api\_profile, which sign-in calls, and every endpoint your app calls. |

## Operations

See the [typed module](../modules/apollo.md) for its methods.

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
