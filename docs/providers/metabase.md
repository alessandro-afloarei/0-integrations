# Metabase

Generated from [`src/catalogue/metabase.ts`](../../src/catalogue/metabase.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://www.metabase.com/articles/set-up-metabase-from-code-with-the-api>
- Id: `metabase`, imported from `0-integrations/catalogue/metabase`
- Categories: analytics
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### Token

What the person enters is posted to `https://{host}/api/session` for a short-lived token, sent on every call in the `x-metabase-session` header and asked for again when it expires or is refused; nothing is revoked.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Metabase host | the person |  |  | The host name of your self-hosted Metabase as its Site URL gives it (the web address people use to access it), such as metabase.example.com, without https://. If its HTTPS port is not 443, add it (metabase.example.com:8443); if it runs on a subpath, add that too (example.com/metabase), though Metabase does not officially support a subpath. Its HTTP port (MB\_JETTY\_PORT, 3000 by default) and any other plain HTTP server, or one with a certificate that is not publicly trusted, cannot connect. Not for a Metabase Cloud account. |
| `username` | Email | the person |  |  |  |
| `password` | Password | the person, secret |  |  |  |

## Operations

None declared: `api.json(path)` calls the provider.
