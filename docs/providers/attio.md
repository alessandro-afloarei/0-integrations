# Attio

Generated from [`src/catalogue/attio.ts`](../../src/catalogue/attio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `attio`, imported from `0-integrations/catalogue/attio`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://docs.attio.com/rest-api/guides/authentication
- Base URL: `https://api.attio.com/v2`

## Sign-in

### OAuth 2

The person consents at `https://app.attio.com/authorize`; the code is exchanged at `https://app.attio.com/oauth/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

- Scopes asked: —.
- Refresh: a grant with a refresh token is refreshed at `https://app.attio.com/oauth/token`.
- Revoke: RFC 7009 at `https://app.attio.com/oauth/revoke`, the access token.

```ts
import { attio } from '0-integrations/catalogue/attio';

// In integrations({ ... }):
entries: [attio],
oauth: { attio: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/attio; the person starts with a form posted to https://app.example.com/api/integrations/connect/attio.
const api = await app.open(attio, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `apiKey` | API key | the person, secret |  |  |  |

```ts
import { attio } from '0-integrations/catalogue/attio';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(attio, 'key')],

// The person's form posts { secret: { apiKey } } to https://app.example.com/api/integrations/connect/attio.
const api = await app.open(attio, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
