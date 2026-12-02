# HubSpot

Generated from [`src/catalogue/hubspot.ts`](../../src/catalogue/hubspot.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `hubspot`, imported from `0-integrations/catalogue/hubspot`
- Categories: crm
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.hubspot.com/docs/api-reference/legacy/authentication/oauth-tokens/v1/migration-guide
- Base URL: `https://api.hubapi.com`

## Sign-in

### OAuth 2

The person consents at `https://app.hubspot.com/oauth/authorize`; the code is exchanged at `https://api.hubapi.com/oauth/2026-03/token`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own HubSpot account: the static auth access token of an app installed in it, holding the oauth scope that sign-in needs; an app for other accounts connects with the OAuth 2 sign-in, as HubSpot requires. |

- Scopes asked: `oauth`, `crm.objects.companies.read`, `crm.objects.contacts.read`, `crm.objects.deals.read`, `crm.objects.owners.read`.
- Refresh: a grant with a refresh token is refreshed at `https://api.hubapi.com/oauth/2026-03/token`.
- Revoke: RFC 7009 at `https://api.hubapi.com/oauth/2026-03/token/revoke`, the refresh token.

```ts
import { hubspot } from '0-integrations/catalogue/hubspot';

// In integrations({ ... }):
entries: [hubspot],
oauth: { hubspot: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/hubspot; the person starts with a form posted to https://app.example.com/api/integrations/connect/hubspot.
const api = await app.open(hubspot, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

### Key

The person enters a key, sent on every call as entered: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `accessToken` | Access token | the person, secret |  |  | For your own HubSpot account: the static auth access token of an app installed in it, holding the oauth scope that sign-in needs; an app for other accounts connects with the OAuth 2 sign-in, as HubSpot requires. |

```ts
import { hubspot } from '0-integrations/catalogue/hubspot';
import { signInWith } from '0-integrations/catalogue';

// In integrations({ ... }):
entries: [signInWith(hubspot, 'key')],

// The person's form posts { secret: { accessToken } } to https://app.example.com/api/integrations/connect/hubspot.
const api = await app.open(hubspot, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.
