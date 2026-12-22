# Pydio Cells

Generated from [`src/catalogue/pydio.ts`](../../src/catalogue/pydio.ts) by `pnpm providers`. All providers: [providers](../providers.md).

- Docs: <https://docs.pydio.com/latest/developer-guide/introduction/authentication/>
- Import: `import { pydio } from '0-integrations/catalogue/pydio'`
- Categories: storage
- Tier: declared ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/a`
- Handler: [`integrations()`](../modules/handler.md#the-config) — `entries` includes it; `oauth.pydio` holds OAuth client + pinned `values`.
- Client: [`client()`](../modules/client.md#operations) — methods below on `api`.

## Sign-in

### OAuth 2

The user consents at `https://{host}/oidc/oauth2/auth`; the code is exchanged at `https://{host}/oidc/oauth2/token`; the access token is sent as a Bearer token in `authorization`.

| Field | Title | Entered by | Help |
|---|---|---|---|
| `host` | Pydio Cells host | the app (pin it in `oauth.pydio.values`) | The host name of your own Pydio Cells server, without https://, as its site's External URL gives it (the address people open to connect, which a reverse proxy can expose); if that URL has a port other than 443, add it (cells.example.com:8443). It must answer on HTTPS with a publicly trusted certificate: a site on plain HTTP, or on the self-signed certificate Cells generates for its default 0.0.0.0:8080, cannot connect. Its admin first registers this app there as an OAuth 2 client (Enterprise: Authentication, then + OAUTH2 Client; Home: staticClients in pydio.json), with the scope openid email profile pydio offline and the app's callback URL; a server without that client cannot connect. |

Before consenting, the user reads: “It reaches all you may do on your Pydio Cells server, deleting and sharing included, and through the server's S3 API it can read and write your files' contents.”

- Redirect URI: `<baseUrl>/callback/pydio`.
- Scopes: `openid`, `email`, `profile`, `pydio`, `offline`.
- Refresh: `https://{host}/oidc/oauth2/token`.
- Revoke: none declared.

## Operations

Optional keys (`?`) are omitted when absent or null.

### `api.files.get(…)`

`GET /tree/stat/{Node}` · [docs](<https://docs.pydio.com/latest/developer-guide/rest-api/tree-service/get-a-tree-stat-node/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Node` | path, `/`-joined segments | `string` | yes | The file's or folder's path, its workspace's slug first, with no leading `/`: `personal-files/folder/file.txt`. |

Returns `{ Node?: { Path: string; Uuid?: string; Type?: string; Size?: string; MTime?: string; Etag?: string } }`.

### `api.files.list(…)`

`POST /tree/stats` · [docs](<https://docs.pydio.com/latest/developer-guide/rest-api/tree-service/post-a-tree-stats/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `NodePaths` | body | `string[]` | no | The paths to read; a path ending in `/*` lists a folder's children, and `/*` the workspaces. |
| `Limit` | body | `integer` | no | At most this many nodes. |
| `Offset` | body | `integer` | no | The position the listing starts at. |

Returns `{ Nodes?: { Path: string; Uuid?: string; Type?: string; Size?: string; MTime?: string; Etag?: string }[]; Pagination?: { Total?: integer; CurrentOffset?: integer; NextOffset?: integer; Limit?: integer } }`.
