# GitLab

Generated from [`src/catalogue/gitlab.ts`](../../src/catalogue/gitlab.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.gitlab.com/api/rest/authentication/>
- Import: `import { gitlab } from '0-integrations/catalogue/gitlab'`
- Categories: code
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v4`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.gitlab` holds OAuth client + pinned `values`; `webhooks` holds `secrets` + `onDelivery`.

## Sign-in

### OAuth 2

The user consents at `https://{host}/oauth/authorize`; the code is exchanged at `https://{host}/oauth/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Help |
|---|---|---|---|---|
| `host` | GitLab host | the app (pin it in `oauth.gitlab.values`) | `gitlab.com` | gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |

- Redirect URI: `<baseUrl>/callback/gitlab`.
- Scopes: `read_user`.
- Refresh: `https://{host}/oauth/token`.
- Revoke: RFC 7009 at `https://{host}/oauth/revoke`, sending refresh token, else access token.

### Key

Use `signInWith(gitlab, 'key')` in `entries` to select this sign-in.

The user enters a key, sent on every call in the `private-token` header; nothing to refresh or revoke.

| Field | Title | Entered by | Default | Help |
|---|---|---|---|---|
| `host` | GitLab host | the user | `gitlab.com` | gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Personal access token | the user, secret |  |  |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.

## Webhook

Standard Webhooks: base64 secret (optional `whsec_` prefix).
Deduped on `webhook-id`; deliveries without it are not deduped.

Webhook endpoint: `<baseUrl>/webhooks/gitlab`.
