# Apollo

Generated from [`src/catalogue/apollo.ts`](../../src/catalogue/apollo.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.apollo.io/reference/authentication>
- Id: `apollo`, imported from `0-integrations/catalogue/apollo`
- Categories: sales
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.apollo.io/api/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Apollo account: a master API key, or a key given api/v1/users/api\_profile, which sign-in calls, and every endpoint your app calls. |

## Operations

None declared: `api.json(path)` calls the provider.
