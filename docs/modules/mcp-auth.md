# `mcp-auth`

`mcpAuth` (`0-integrations/mcp-auth`) lets assistants such as Claude and ChatGPT sign a person in to your [MCP endpoint](mcp.md) with OAuth. It is the endpoint's half of that sign-in: it tells the assistant where to sign in, and checks the token it comes back with.

The other half is an authorization server, which you bring: the identity provider that already signs your users in, if it supports OAuth 2.1 for MCP. This module is not one.

```ts
import { mcpHandler } from '0-integrations/mcp';
import { mcpAuth } from '0-integrations/mcp-auth';

const auth = mcpAuth({ resource: 'https://app.example.com/mcp', issuer: 'https://auth.example.com', scopes: ['mcp'] });
const mcp = mcpHandler({ name: 'acme', version: '1.0.0' });

// GET /.well-known/oauth-protected-resource/mcp  (auth.metadataUrl)
export const GET = () => auth.metadata();

// POST /mcp
export async function POST(request: Request): Promise<Response> {
  const who = await auth.authorize(request);
  if (who instanceof Response) return who; // 401 with where to sign in, or 403
  const owner = await ownerOf(who.subject); // your user for the token's `sub`
  return mcp(request, await toolsOf(owner));
}
```

| Option | What it is |
|---|---|
| `resource` | The URL of your MCP endpoint, exactly as a person enters it in their assistant, path included. |
| `issuer` | Your authorization server's issuer, exactly as its own metadata states it. |
| `scopes` | The scopes a token needs. They are also what an assistant is told to ask for. |
| `metadataUrl` | Where you serve `metadata()`, if not at the well-known address of `resource`. Any HTTPS address works, which helps where a platform cannot route `/.well-known/`. |
| `fetch` | Used to read the issuer's metadata and keys. |

## What it does

- **`metadata()`** is the protected resource metadata ([RFC 9728](https://datatracker.ietf.org/doc/html/rfc9728)): your `resource`, your `issuer` as its one authorization server, and `scopes`. It is public and the same for everyone. Serve it at `auth.metadataUrl`.
- **`authorize(request)`** resolves to `{ subject, scopes, claims }` for a good token, or to the response to return:
  - **`401`** when there is no token or it is not good, with a `WWW-Authenticate` header that points to the metadata. This is what starts an assistant's sign-in.
  - **`403`** with `insufficient_scope` when the token lacks a scope you require.
- **A good token** is a JWT signed by your issuer with RS256 or ES256, that names your issuer as `iss`, your `resource` in `aud`, a `sub`, and an `exp` in the future. Clocks may differ by a minute.
- **The issuer's keys** are found through its metadata (`/.well-known/oauth-authorization-server`, or else `/.well-known/openid-configuration`) and kept for ten minutes. A token signed with a key that is not among them makes the keys be read again, at most once a minute.

## What your authorization server must do

- **Publish its metadata** at one of the two well-known addresses, with `code_challenge_methods_supported` that includes `S256`.
- **Let assistants register.** Either Client ID Metadata Documents (`client_id_metadata_document_supported: true`, with `none` among `token_endpoint_auth_methods_supported`) or dynamic client registration (a `registration_endpoint`).
- **Accept the assistants' redirect addresses**, below.
- **Put the resource in the token.** Assistants send `resource=<your endpoint's URL>` when they ask for a token. The token's `aud` must carry it, or `authorize` refuses the token.
- **Issue JWT access tokens** signed with RS256 or ES256, with a `kid`. Opaque tokens are not supported.
- **Issue refresh tokens** and rotate them, so a person is not sent to sign in again every hour.

What the two assistants ask for, as their own guides said on 2026-12-27. Check them before you go live:

| | Claude | ChatGPT |
|---|---|---|
| Redirect address | `https://claude.ai/api/mcp/auth_callback`, and for Claude Code `http://localhost/callback` and `http://127.0.0.1/callback` on any port | `https://chatgpt.com/connector_platform_oauth_redirect` when your server returns `iss` in every authorization response, otherwise one per connection, shown where the connection is managed |
| Registration | Dynamic registration, or Client ID Metadata Documents when both values above are advertised | Client ID Metadata Documents first, dynamic registration if chosen or needed |
| Other | `resource` must equal the URL as entered. Only the first authorization server listed is used. Answers within 10 seconds | Sends `resource` on the authorization and the token request |
| Guide | [Authentication for connectors](https://claude.com/docs/connectors/building/authentication) | [Authentication](https://developers.openai.com/plugins/build/auth) |

## Limits to know

- **Not an authorization server.** It signs nobody in and issues no token.
- **`authorize` rejects when the issuer cannot be read**: `issuer_metadata_invalid`, `issuer_keys_invalid`, or the network's own error. A token cannot be judged then, so answer with a `503`, not a `401` that would send people to sign in again.
- **A new signing key** is picked up within a minute of the first token that uses it. Publish a key before you sign with it.
- **A revoked token works until it expires.** Nothing is asked of the issuer per request, so keep access tokens short-lived.
- **Tested with the official MCP client**, through a whole sign-in against a test authorization server. It was not tested with Claude or ChatGPT themselves.
