# Google

Generated from [`src/catalogue/google.ts`](../../src/catalogue/google.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Id: `google`, imported from `0-integrations/catalogue/google`
- Categories: mail, calendar
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Docs: https://developers.google.com/identity/protocols/oauth2/web-server
- Base URL: `https://gmail.googleapis.com/gmail/v1`

## Sign-in

### OAuth 2

The person consents at `https://accounts.google.com/o/oauth2/v2/auth`; the code is exchanged at `https://oauth2.googleapis.com/token`.

Before consenting, the person reads: “Google's consent screen lets you untick a permission: keep both Gmail and Calendar ticked, or the connection is refused.”

- Scopes asked: `https://www.googleapis.com/auth/gmail.readonly`, `https://www.googleapis.com/auth/calendar.readonly`; each must be granted.
- Refresh: a grant with a refresh token is refreshed at `https://oauth2.googleapis.com/token`.
- Revoke: none declared.

```ts
import { google } from '0-integrations/catalogue/google';

// In integrations({ ... }):
entries: [google],
oauth: { google: { client: { clientId, clientSecret } } },

// Redirect URI: https://app.example.com/api/integrations/callback/google; the person starts with a form posted to https://app.example.com/api/integrations/connect/google.
const api = await app.open(google, connectionId, owner);
// No operation declared: api?.json(path) calls the provider.
```

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

The `x-goog-channel-token` header is the secret itself.

The handler checks deliveries at `https://app.example.com/api/integrations/webhooks/google` once `webhooks: { secrets: { google: secret } }` holds the secret.
