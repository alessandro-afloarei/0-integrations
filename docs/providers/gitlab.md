# GitLab

Generated from [`src/catalogue/gitlab.ts`](../../src/catalogue/gitlab.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.gitlab.com/api/rest/authentication/>
- Id: `gitlab`, imported from `0-integrations/catalogue/gitlab`
- Categories: code
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api/v4`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.gitlab` holds the app's OAuth client and the `values` it pins; `webhooks` its `secrets` and `onDelivery`.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://{host}/oauth/authorize`; the code is exchanged at `https://{host}/oauth/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | GitLab host | the app (pin it in `oauth.gitlab.values`) | `gitlab.com` |  | gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/gitlab`.
- Scopes asked: `read_user`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oauth/token`.
- Revoke: RFC 7009 at `https://{host}/oauth/revoke`, sending the refresh token, else the access token.

### Key

Offered in place of the first sign-in by `signInWith(gitlab, 'key')` in `entries`.

The person enters a key, sent on every call in the `private-token` header: nothing to refresh or revoke.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | GitLab host | the person | `gitlab.com` |  | gitlab.com, or the host name of your own GitLab, with the port and relative URL its external URL has (gitlab.example.com:2443, example.com/gitlab), without https:// and without a port of 443. A server on plain HTTP, or with a certificate that is not publicly trusted, cannot connect. |
| `accessToken` | Personal access token | the person, secret |  |  |  |

## Operations

None declared: `api.json(path)` calls the provider.

## Webhook

Standard Webhooks: the secret base64, after an optional `whsec_`.
Each delivery is deduped on the `webhook-id` header; a delivery without it is not deduped.

The handler checks deliveries at its `baseUrl` followed by `/webhooks/gitlab`.
