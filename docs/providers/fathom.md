# Fathom

Generated from [`src/catalogue/fathom.ts`](../../src/catalogue/fathom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.fathom.ai/quickstart>
- Id: `fathom`, imported from `0-integrations/catalogue/fathom`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.fathom.ai/external/v1`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Key

The person enters a key, sent on every call in the `x-api-key` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  | For your own Fathom account, from User Settings, then API Access: Fathom asks an app other people install to use OAuth. The key reads the meetings you recorded or that were shared with you or your team. |

## Operations

None declared: `api.json(path)` calls the provider.
