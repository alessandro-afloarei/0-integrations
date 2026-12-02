# Pydio Cells

Generated from [`src/catalogue/pydio.ts`](../../src/catalogue/pydio.ts) by `pnpm providers`: do not edit. Every provider: [providers](../providers.md).

- Docs: <https://docs.pydio.com/latest/developer-guide/introduction/authentication/>
- Id: `pydio`, imported from `0-integrations/catalogue/pydio`
- Categories: storage
- Tier: declared, the entry passes the schema and the lints ([tiers](../../ROADMAP.md#tiers))
- Base URL: `https://{host}/a`
- Connect: [the handler](../modules/handler.md#the-config): `entries` takes it; `oauth.pydio` holds the app's OAuth client and the `values` it pins.
- Call: [the client](../modules/client.md#operations): each operation below is a method of the client, `api`.

## Sign-in

### OAuth 2

The person consents at `https://{host}/oidc/oauth2/auth`; the code is exchanged at `https://{host}/oidc/oauth2/token`; the access token is sent on every call as a Bearer token in `authorization`.

| Field | Title | Entered by | Default | Choices | Help |
|---|---|---|---|---|---|
| `host` | Pydio Cells host | the app (pin it in `oauth.pydio.values`) |  |  | The host name of your own Pydio Cells server, without https://, as its site's External URL gives it (the address people open to connect, which a reverse proxy can expose); if that URL has a port other than 443, add it (cells.example.com:8443). It must answer on HTTPS with a publicly trusted certificate: a site on plain HTTP, or on the self-signed certificate Cells generates for its default 0.0.0.0:8080, cannot connect. Its admin first registers this app there as an OAuth 2 client (Enterprise: Authentication, then + OAUTH2 Client; Home: staticClients in pydio.json), with the scope openid email profile pydio offline and the app's callback URL; a server without that client cannot connect. |

Before consenting, the person reads: “It reaches all you may do on your Pydio Cells server, deleting and sharing included, and through the server's S3 API it can read and write your files' contents.”

- Redirect URI to register: the handler's `baseUrl` followed by `/callback/pydio`.
- Scopes asked: `openid`, `email`, `profile`, `pydio`, `offline`.
- Refresh: a grant with a refresh token is refreshed at `https://{host}/oidc/oauth2/token`.
- Revoke: a call carrying the access token, `POST /auth/token/revoke`.

## Operations

A key ending in `?` is optional: when the provider leaves it out or sends null, the result has no such key.

### `api.files.get(…)`

`GET /tree/stat/{Node}` · [docs](<https://docs.pydio.com/latest/developer-guide/rest-api/tree-service/get-a-tree-stat-node/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `Node` | path, `/`-joined segments | a string | yes | The file's or folder's path, its workspace's slug first, with no leading `/`: `personal-files/folder/file.txt`. |

Returns an object with `Node?` (an object with `Path` (a string), `Uuid?` (a string), `Type?` (a string), `Size?` (a string), `MTime?` (a string), `Etag?` (a string)).

### `api.files.list(…)`

`POST /tree/stats` · [docs](<https://docs.pydio.com/latest/developer-guide/rest-api/tree-service/post-a-tree-stats/>)

| Parameter | In | Type | Required | Description |
|---|---|---|---|---|
| `NodePaths` | body | a list, each a string | no | The paths to read; a path ending in `/*` lists a folder's children, and `/*` the workspaces. |
| `Limit` | body | an integer | no | At most this many nodes. |
| `Offset` | body | an integer | no | The position the listing starts at. |

Returns an object with `Nodes?` (a list, each an object with `Path` (a string), `Uuid?` (a string), `Type?` (a string), `Size?` (a string), `MTime?` (a string), `Etag?` (a string)), `Pagination?` (an object with `Total?` (an integer), `CurrentOffset?` (an integer), `NextOffset?` (an integer), `Limit?` (an integer)).
