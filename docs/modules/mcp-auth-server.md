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
| `issuer` | Where the server answers, as the outside world sees it: an HTTPS address of your app, with or without a path. Behind a proxy, the public address, not the inner one. Only a loopback address may be plain HTTP. |
| `resource` | The URL of your MCP endpoint, exactly as a person enters it in their assistant. |
| `secret` | At least 32 random characters that you keep, and use for nothing else. It signs every token. A missing or shorter one throws `secret_short`. |
| `keys` | Your key store, [as the handler has it](credentials.md): `postgresKeys`, `redisKeys`, or your own if it has `get`. |
| `user(request)` | Who is signed in to your app in this browser: their id, or `null`. Read it from your session cookie and from nothing else in the request. Everything rests on it. |
| `signInUrl` | Your sign-in page. Someone who is not signed in is sent there with `return_to`, the address to send them back to afterwards. |
| `name` | Your app's name, as the person reads it when asked. |
| `scopes` | The scopes a token carries and the endpoint asks for. |
| `clients` | The assistants that may sign people in, by client id. Any assistant that publishes a client document, when left out. An assistant you stop listing gets no new token, whatever it holds. |
| `fetch` | Reads an assistant's client document. By default one that refuses private addresses, plain HTTP and redirects. |

## What a person sees

1. In their assistant they add your endpoint's address and choose to connect.
2. Their browser opens your app. If they are not signed in, they sign in on your own page first.
3. A page of your app asks "Let an assistant use your *Acme* account?", with the assistant's name, the address where it says who it is, and where they will be sent back. They choose Allow or Deny.
4. They are back in the assistant, connected.

They are asked every time an assistant connects. The page is plain HTML with no script, in English, and cannot be shown inside another site's frame. It does not say which of your accounts is signed in.

A request the server cannot answer, from an assistant it does not know or one that asks wrongly, gets a page of your app that says so. Nobody is sent to an assistant's address before they were shown it and chose Allow or Deny.

## The addresses it answers

`handle(request)` answers these by path, whatever host the request came to, and resolves to `null` for anything else. With `issuer: 'https://app.example.com/oauth'` the last two are `/oauth/authorize` and `/oauth/token`, and the server's metadata is at `/.well-known/oauth-authorization-server/oauth`.

| Path | What it is |
|---|---|
| `/.well-known/oauth-protected-resource/mcp` | Your endpoint's metadata, as [`mcpAuth`](mcp-auth.md) serves it: `auth.metadataUrl`. |
| `/.well-known/oauth-authorization-server` | The server's own metadata. |
| `/authorize` | The sign-in and the question. |
| `/token` | Where the assistant exchanges its code, and later renews its token. |

## How it stays safe

- **An assistant is known by a document at its own address.** Its client id is an HTTPS address, and the document there must name that address as its id ([Client ID Metadata Documents](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-00)). A person is sent back only to an address that document lists, to the letter, and only if it is HTTPS or a program on the person's own machine. For such a program the port is not compared, and the page warns that it is one. The assistant's name is shown without anything invisible in it.
- **The document is read only for someone signed in to your app**, through a fetch that refuses private addresses, plain HTTP and redirects, at most 64 KB and 5 seconds. It is kept for five minutes, and a failure for one. People who connect the same assistant at the same moment share one read, a read that fails leaves a good document in use, and one host is read from at most ten times a minute.
- **Every code is proven.** An assistant must use PKCE with S256, a code lasts one minute and works once, and it is given only to the assistant it was issued to.
- **The answer is the person's own.** The Allow form carries a value signed for that person and that exact request, good for ten minutes, and a form posted from another site is refused.
- **Tokens.** An access token lasts 15 minutes and is checked by `authorize` with no lookup. A sign-in lasts 30 days from its last use, with a refresh token that works once and gives a new one each time. One that was already replaced ends the sign-in when it is used again: it is then in two hands, and nobody can tell the assistant's from a thief's. Codes and sign-ins are kept in your key store under keyed hashes, one row each, under `mcp-auth:`.
- **One server, one endpoint.** Everything is signed with a key made from `secret`, `issuer` and `resource`, so a second server of your app can use nothing of the first's, even with the same secret and store.
- **`authorize(request)`** accepts only this server's own access tokens for this `resource`, and answers as [`mcpAuth`](mcp-auth.md#what-it-does) does.

## Claude and ChatGPT

The server's metadata says what both ask for: client documents (`client_id_metadata_document_supported`), public clients (`none`), PKCE with `S256`, and `iss` on every answer it sends back to an assistant. With these, both identify themselves by their published client document, according to their own guides ([Claude](https://claude.com/docs/connectors/building/authentication), [ChatGPT](https://developers.openai.com/plugins/build/auth), read on 2026-12-27). There is nothing to register on either side.

## Limits to know

- **Not tried with Claude or ChatGPT themselves.** It was tested with the official MCP client through a whole sign-in. Its consent page was clicked through in a real browser by hand, once; no test in the repo does that.
- **Assistants that only register dynamically cannot connect.** There is no registration endpoint, so the server keeps no list of assistants.
- **One endpoint.** A token is for `resource` and nothing else.
- **Your session cookie should be `SameSite=Lax`.** `Strict` is not sent when the assistant brings the person to your app, so they would look signed out. `None` lets any site make a signed-in person's browser call this server.
- **Your sign-in page needs its own protection against a forged sign-in**, since the question does not say which account is signed in.
- **Several instances of your app** need the same `secret` and one shared key store. Each keeps its own copies of the assistants' documents.
- **`handle` rejects when your key store fails.** Catch that and answer `503`.
- **Do not add CORS headers with credentials** to these addresses. The token address already allows any origin, without cookies.
- **On Postgres, schedule `pruneKeys()`** as for the handler: expired codes and sign-ins are removed by it.
- **Your sign-in page must send people back only to `return_to` when it begins with this server's `/authorize` address.** Sending them wherever it says would make your sign-in page a way to any site.
- **To cut one person off**, have `ownerOf` return nobody for them: the endpoint then answers `403` whatever token they hold. There is no list of tokens to revoke one from. A new `secret` ends every sign-in at once.
- **A sign-in has no end date** as long as it is used at least every 30 days, and an access token already issued stays good for its 15 minutes after the sign-in ended.
- **An assistant that retries a renewal** whose answer it did not get ends its own sign-in, as a reused refresh token does. The person connects again.
- **No rate limit.** Put your own in front of `/authorize` and `/token`.
- **The page cannot be restyled or translated** yet.
