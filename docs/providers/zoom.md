# Zoom

Generated from [`src/catalogue/zoom.ts`](../../src/catalogue/zoom.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `zoom`, imported from `0-integrations/catalogue/zoom`
- Categories: meetings
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.zoom.us/docs/internal-apps/s2s-oauth/
- Base URL: `https://api.zoom.us/v2`

## Sign-in

### Token

What the person enters is posted to `https://zoom.us/oauth/token` for a short-lived token, asked again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accountId` | Account ID | the person |  |  |  |
| `clientId` | Client ID | the person |  |  |  |
| `clientSecret` | Client secret | the person, secret |  |  |  |

```ts
import { zoom } from '0-integrations/catalogue/zoom';

// In integrations({ ... }):
entries: [zoom],

// The person's form posts { secret: { clientSecret }, values: { accountId, clientId } } to https://app.example.com/api/integrations/connect/zoom.
const api = await app.open(zoom, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
