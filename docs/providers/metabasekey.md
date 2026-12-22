# Metabase (API key)

Generated from [`src/catalogue/metabasekey.ts`](../../src/catalogue/metabasekey.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://www.metabase.com/docs/latest/people-and-groups/api-keys>
- Import: `import { metabasekey } from '0-integrations/catalogue/metabasekey'`
- Categories: analytics
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/api`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it.

## Sign-in

### Key

The user enters a key, sent on every call in the `x-api-key` header; nothing to refresh or revoke.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Metabase host | the user | The host name of your Metabase, without https://: for a self-hosted one, as its Site URL gives it (the web address people use to access it), such as metabase.example.com; on Metabase Cloud, yourcompany.metabaseapp.com or its custom domain. If a self-hosted Metabase's HTTPS port is not 443, add it (metabase.example.com:8443); if it runs on a subpath, add that too (example.com/metabase), though Metabase does not officially support a subpath. Its HTTP port (MB\_JETTY\_PORT, 3000 by default) and any other plain HTTP server, or one with a certificate that is not publicly trusted, cannot connect, nor can a Metabase Cloud instance whose IP allowlist leaves out the address the app connects from. |
| `apiKey` | API key | the user, secret | For your own Metabase: on Metabase Cloud and the paid plans, Metabase's terms let only your employees and independent contractors use it, for your internal business purposes. In the Admin settings: Settings, Authentication, API Keys, Manage, then Create API Key; Metabase shows it once, and it works until it is deleted or regenerated. The key acts as the group you choose for it, not as a person: it has the same permissions as that group, and through the API it can do whatever that group can, changes included, so a key in the Administrators group has unrestricted access to all data and can change the Admin settings. For a narrow key, make a group with access to only what this app needs and choose it for the key. If that group is deleted, the key keeps working in the All Users group. |

## Operations

Use [the client](../modules/client.md) for raw requests via `api.json(path)`.
