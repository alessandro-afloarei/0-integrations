# Zoom

Generated from [`src/catalogue/zoom.ts`](../../src/catalogue/zoom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://developers.zoom.us/docs/internal-apps/s2s-oauth/>
- Id: `zoom`, imported from `0-integrations/catalogue/zoom`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://api.zoom.us/v2`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Token

What the person enters is posted to `https://zoom.us/oauth/token` for a short-lived token, sent on every call as a Bearer token in `authorization` and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  |  |
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  |  |

## Operations

None declared: `api.json(path)` calls the provider.
