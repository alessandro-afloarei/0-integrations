# `mcp-auth-server`

`mcpAuthServer` (`0-integrations/mcp-auth-server`) is a sign-in server for your [MCP endpoint](mcp.md), inside your app. With it, assistants such as Claude and ChatGPT can sign a person in using the login your app already has: no identity provider that speaks OAuth is needed.

Use it when you have none. If your identity provider already supports OAuth 2.1 for MCP, [`mcpAuth`](mcp-auth.md) is all you need.

```ts
import { mcpHandler } from '0-integrations/mcp';
import { mcpAuthServer } from '0-integrations/mcp-auth-server';

const auth = mcpAuthServer({
  issuer: 'https://app.example.com',
  resource: 'https://app.example.com/mcp',
  secret: process.env.MCP_AUTH_SECRET ?? '',
  keys,                                                 // the same key store the handler has
  user: async request => (await session(request))?.userId ?? null,
  signInUrl: 'https://app.example.com/login',
  name: 'Acme',
  scopes: ['mcp'],
});
const mcp = mcpHandler({ name: 'acme', version: '1.0.0' });

// Every request to your app, before your own routes.
export async function handle(request: Request): Promise<Response> {
  const answered = await auth.handle(request);
  if (answered) return answered;
  if (new URL(request.url).pathname !== '/mcp') return yourRoutes(request);
  const who = await auth.authorize(request);
  if (who instanceof Response) return who; // 401 with where to sign in, or 403
  const owner = await ownerOf(who.subject);
  if (!owner) return new Response(null, { status: 403 });
  return mcp(request, await toolsOf(owner));
}
```

| Option | What it is |
|---|---|
| `issuer` | Where the server answers: an HTTPS address of your app, with or without a path. Only a loopback address may be plain HTTP. |
| `resource` | The URL of your MCP endpoint, exactly as a person enters it in their assistant. |
| `secret` | At least 32 characters that you keep. It signs every token. A missing or shorter one throws `secret_short`. |
| `keys` | Your key store, [as the handler has it](credentials.md): `postgresKeys`, `redisKeys`, or your own. |
| `user(request)` | Who is signed in to your app in this browser: their id, or `null`. This is your app's real session check, and everything rests on it. |
| `signInUrl` | Your sign-in page. Someone who is not signed in is sent there with `return_to`, the address to send them back to afterwards. |
| `name` | Your app's name, as the person reads it when asked. |
| `scopes` | The scopes a token carries and the endpoint asks for. |
| `clients` | The assistants that may sign people in, by client id. Any assistant that publishes a client document, when left out. |
| `fetch` | Reads an assistant's client document. By default one that refuses private addresses, plain HTTP and redirects. |

## What a person sees

1. In their assistant they add your endpoint's address and choose to connect.
2. Their browser opens your app. If they are not signed in, they sign in on your own page first.
3. A page of your app asks: "Let *the assistant* use your *Acme* account?", with the assistant's name, its address, and where they will be sent back. They choose Allow or Deny.
4. They are back in the assistant, connected.

They are asked every time an assistant connects. The page is plain HTML with no script, in English, and cannot be shown inside another site's frame.

## The addresses it answers

`handle(request)` answers these by path, and resolves to `null` for anything else. With `issuer: 'https://app.example.com/oauth'` the last three are under `/oauth`.

| Path | What it is |
|---|---|
| `/.well-known/oauth-protected-resource/mcp` | Your endpoint's metadata, as [`mcpAuth`](mcp-auth.md) serves it: `auth.metadataUrl`. |
| `/.well-known/oauth-authorization-server` | The server's own metadata. |
| `/authorize` | The sign-in and the question. |
| `/token` | Where the assistant exchanges its code, and later renews its token. |

## How it stays safe

- **An assistant is known by a document at its own address.** Its client id is an HTTPS address, and the document there must name that address as its id ([Client ID Metadata Documents](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-00)). A person is sent back only to an address that document lists, to the letter. For a program on the person's own machine the port is not compared, and the page warns that it is one.
- **The document is read only for someone signed in to your app**, through a fetch that refuses private addresses, plain HTTP and redirects, at most 64 KB and 5 seconds. It is kept for five minutes, and a failure for one.
- **Every code is proven.** An assistant must use PKCE with S256, a code lasts one minute and works once, and it is given only to the assistant it was issued to.
- **The answer is the person's own.** The Allow form carries a value signed for that person and that exact request, good for ten minutes, and a form posted from another site is refused.
- **Tokens.** An access token lasts 15 minutes and is checked by `authorize` with no lookup. A refresh token lasts 30 days from its last use, works once, and gives a new one each time. Codes and refresh tokens are kept in your key store only as keyed hashes, under `mcp-auth:`.
- **`authorize(request)`** accepts only this server's own access tokens for this `resource`, and answers as [`mcpAuth`](mcp-auth.md#what-it-does) does.

## Claude and ChatGPT

The server's metadata says what both ask for: client documents (`client_id_metadata_document_supported`), public clients (`none`), PKCE with `S256`, and `iss` on every answer. With these, both identify themselves by their published client document, according to their own guides ([Claude](https://claude.com/docs/connectors/building/authentication), [ChatGPT](https://developers.openai.com/plugins/build/auth), read on 2026-12-27). There is nothing to register on either side.

## Limits to know

- **Not tried with Claude or ChatGPT themselves.** It was tested with the official MCP client through a whole sign-in, and its consent page in a real browser.
- **Assistants that only register dynamically cannot connect.** There is no registration endpoint, so the server keeps no list of assistants.
- **One endpoint.** A token is for `resource` and nothing else.
- **Your sign-in page must send people back only to `return_to` when it begins with this server's `/authorize` address.** Sending them wherever it says would make your sign-in page a way to any site.
- **To cut one person off**, have `ownerOf` return nobody for them: the endpoint then answers `403` whatever token they hold. There is no list of tokens to revoke one from. A new `secret` ends every sign-in at once.
- **A refresh token used twice** is refused the second time, and nothing else happens: the tokens that came from the first use stay good.
- **No rate limit.** Put your own in front of `/authorize` and `/token`.
- **The page cannot be restyled or translated** yet.
