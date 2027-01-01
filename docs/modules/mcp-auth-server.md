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
| `clients` | The assistants that may sign people in, by client id. Left out, any assistant that publishes a client document may ask, and what stands between it and a person's account is that person's answer on the page: list the ones you mean to let in before real people use this. An assistant you stop listing gets no new token, and the tokens it holds are refused at once. |
| `registration` | Where assistants that publish no client document may send a person back: see [Assistants that register themselves](#assistants-that-register-themselves). Left out, they are turned away. |
| `caller(request)` | Who a request comes from, for a [limit](#a-limit-on-requests) on each. |
| `page(request)` | The look and the language of the pages: see [Your own look and words](#your-own-look-and-words). |
| `fetch` | Reads an assistant's client document. By default one that refuses private addresses, plain HTTP and redirects. |

## What a person sees

1. In their assistant they add your endpoint's address and choose to connect.
2. Their browser opens your app. If they are not signed in, they sign in on your own page first.
3. A page of your app asks "Let an assistant use your *Acme* account?", with the assistant's name, the site where it says who it is and its full address there, and the site they will be sent back to. They choose Allow or Deny.
4. They are back in the assistant, connected.

They are asked every time an assistant connects. The page is plain HTML with no script, and cannot be shown inside another site's frame. It does not say which of your accounts is signed in.

A request the server cannot answer, from an assistant it does not know or one that asks wrongly, gets a page of your app that says so. Nobody is sent to an assistant's address before they were shown it and chose Allow or Deny.

## Your own look and words

`page` is given the request of the person's browser, and answers with what should be other than it is:

```ts
page: async request => ({
  lang: 'it',
  css: 'body { font-family: Inter, sans-serif } button { border-radius: 8px }',
  words: { title: 'Permettere a un assistente di usare il tuo account {app}?', asks: '{assistant} vuole agire per te in {app}.', allow: 'Consenti', deny: 'Nega' },
}),
```

- **`css`** comes after the page's own. The page loads nothing, so an image or a font from an address does not show. It is your code and is not checked: keep every line in sight, since they are what the person decides by.
- **`words`** replaces lines by name. One you leave out stays in English. Words are shown as text, never as HTML.

| Line | In English |
|---|---|
| `title` | Let an assistant use your {app} account? |
| `asks` | {assistant} wants to act for you in {app}. |
| `says` | It says who it is on {host}, at {id}. |
| `back` | You will be sent back to {redirect}. |
| `registered` | It gave this name itself, and nobody has checked it. |
| `device` | That is a program on this device. Go on only if you started this yourself, just now. |
| `allow`, `deny` | Allow, Deny |
| `unknownTitle`, `unknown` | This assistant cannot sign you in. It sent a request this app cannot answer ({code}). |
| `expiredTitle`, `expired` | This page has expired. Go back to the assistant and connect again. |
| `foreignTitle`, `foreign` | This request was refused. It did not come from this page. |
| `busyTitle`, `busy` | Too many requests. Wait a minute, then go back to the assistant and connect again. |

A line keeps everything that is in braces in the English one. One that does not throws `page_words_invalid: <line>`, since a person must see who is asking and where they will be sent.

## Assistants that register themselves

Claude and ChatGPT publish a document that says who they are. Other assistants ask to be registered first ([RFC 7591](https://datatracker.ietf.org/doc/html/rfc7591)). List where the ones you mean to let in send a person back:

```ts
registration: ['https://assistant.example.com/oauth/callback', 'http://127.0.0.1/callback'],
```

- **The address is what you can trust.** Anyone can register under any name, so the page tells the person that nobody has checked it. Only an address you list gets the person's answer, to the letter, apart from the port of a program on their own machine.
- **`registration: 'any'`** lets every assistant in that the person allows. Someone can then register as "Claude" with an address of their own, and what stands between them and the account is that the person reads where they are sent. List addresses if you can.
- **Nothing is stored.** The id an assistant gets holds its name and addresses, signed. Take an address off the list, and its assistants are refused at once.
- **`clients` is for the others**: it lists assistants by the address of their document, and says nothing about registered ones.

## A limit on requests

`caller` says who a request comes from, and each caller can then send ten requests a second to the server's addresses, or up to a hundred in a burst after a pause. It limits how often they ask, not how many requests are being answered at one time. Past it they get `429` with `retry-after`, and a person gets a page that says to wait.

```ts
caller: request => request.headers.get('x-real-ip'), // what your own proxy writes, never what a visitor can
```

It needs a key store with `pace`, as the bundled ones have, or throws `keys_pace_missing`. When people use an assistant such as Claude or ChatGPT on the web, it is that service that calls these addresses, for all of them: keep that in mind before you put a lower limit in front. A request for which it answers `null` is not counted, and neither are the metadata addresses or your endpoint.

## Ending a sign-in

`await auth.signOut(subject, client)` ends every sign-in a person made in one assistant. The assistant is refused at its next request, and can only ask the person to connect it again. `subject` is their id, as `user` gave it, and `client` is the assistant's id, `who.claims.client` of a request it made.

For a page where people see their assistants, note `who.claims.client` with the time when `authorize` lets a request in, and call `signOut` from a button there.

An assistant can give its own sign-in back too, at `/revoke` ([RFC 7009](https://datatracker.ietf.org/doc/html/rfc7009)), as one does when a person removes the connection in it. The access token it holds stays good for what is left of its 15 minutes.

## The addresses it answers

`handle(request)` answers these by path, whatever host the request came to, and resolves to `null` for anything else. With `issuer: 'https://app.example.com/oauth'` the last four are `/oauth/authorize`, `/oauth/token`, `/oauth/revoke` and `/oauth/register`, and the server's metadata is at `/.well-known/oauth-authorization-server/oauth`.

| Path | What it is |
|---|---|
| `/.well-known/oauth-protected-resource/mcp` | Your endpoint's metadata, as [`mcpAuth`](mcp-auth.md) serves it: `auth.metadataUrl`. |
| `/.well-known/oauth-authorization-server` | The server's own metadata. |
| `/authorize` | The sign-in and the question. |
| `/token` | Where the assistant exchanges its code, and later renews its token. |
| `/revoke` | Where the assistant gives its sign-in back. |
| `/register` | Where an assistant registers itself, if `registration` is set. |

## How it stays safe

- **An assistant is known by a document at its own address.** Its client id is an HTTPS address with a path and no port, and the document there must name that address as its id ([Client ID Metadata Documents](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-00)). A person is sent back only to an address that document lists, to the letter, and only if it is HTTPS or a program on the person's own machine. For such a program the port, and nothing else, is left out of the comparison, and the page warns that it is one. The assistant's name is shown without control characters or ones that take no room, with a run of spaces as one, cut to 60 characters, and a document whose name then has no letter or digit is not accepted.
- **The document is read only for someone signed in to your app**, through a fetch that refuses private addresses, plain HTTP and redirects, at most 64 KB and 5 seconds. It is kept for five minutes. People who connect the same assistant at the same moment share one read, and one person can cause ten reads a minute, counted for them alone. While an assistant's address cannot be reached (it fails, refuses, stalls, or says it is asked too often), a document read within the last hour stays in use, and the address is asked again a minute later. When the address answers that nothing is there (`404` or `410`), or with something that is not that assistant's document, the document is dropped at once. The documents of 64 assistants are kept at a time, and an address that holds none takes no place.
- **Every code is proven.** An assistant must use PKCE with S256, a code lasts one minute and works once, and it is given only to the assistant it was issued to. A code tried a second time gets nothing; the sign-in its first use began goes on.
- **The answer is the person's own.** The Allow form carries a value signed for that person and that exact request, good for ten minutes, and a form posted from another site is refused.
- **Tokens.** An access token lasts 15 minutes. `authorize` checks it with one read of your key store, for whether the person [ended the sign-in](#ending-a-sign-in). A sign-in lasts 30 days from its last use, with a refresh token that works once and gives a new one each time, whether or not the assistant asked for `offline_access`. One that was already replaced ends the sign-in when it is used again: it is then in two hands, and nobody can tell the assistant's from a thief's. Of two renewals with the same token at the same moment, at most one gets a new token. The other gets nothing, and if it comes a moment later it ends the sign-in, as a reused token does. Codes and sign-ins are kept in your key store under keyed hashes, one row each, under `mcp-auth:`.
- **One server, one endpoint.** Everything is signed with a key made from `secret`, `issuer` and `resource`, so a second server of your app can use nothing of the first's, even with the same secret and store.
- **`authorize(request)`** accepts only this server's own access tokens for this `resource`, and answers as [`mcpAuth`](mcp-auth.md#what-it-does) does.

## Claude and ChatGPT

The server's metadata says what both ask for: client documents (`client_id_metadata_document_supported`), public clients (`none`), PKCE with `S256`, and `iss` on every answer it sends back to an assistant. With these, both identify themselves by their published client document, according to their own guides ([Claude](https://claude.com/docs/connectors/building/authentication), [ChatGPT](https://developers.openai.com/plugins/build/auth), read on 2026-12-27). There is nothing to register on either side.

## Limits to know

- **Not tried with Claude or ChatGPT themselves.** It was tested with the official MCP client through a whole sign-in. Its consent page was clicked through in a real browser by hand, once; no test in the repo does that.
- **One endpoint.** A token is for `resource` and nothing else.
- **Your session cookie should be `SameSite=Lax`.** `Strict` is not sent when the assistant brings the person to your app, so they would look signed out. `None` lets any site make a signed-in person's browser call this server.
- **Your sign-in page needs its own protection against a forged sign-in**, since the question does not say which account is signed in.
- **Several instances of your app** need the same `secret`, the same `issuer` and `resource` to the letter, and one shared key store. Each keeps its own copies of the assistants' documents, and its own count of reads.
- **`handle` and `authorize` reject when your key store fails.** Catch that and answer `503`.
- **Do not add CORS headers with credentials** to these addresses. The token address already allows any origin, without cookies.
- **On Postgres, schedule `pruneKeys()`** as for the handler: expired codes and sign-ins are removed by it.
- **Your sign-in page must send people back only to `return_to` when it begins with this server's `/authorize` address.** Sending them wherever it says would make your sign-in page a way to any site.
- **To cut one person off** from every assistant, have `ownerOf` return nobody for them: the endpoint then answers `403` whatever token they hold. A new `secret` ends every sign-in at once.
- **A sign-in has no end date** as long as it is used at least every 30 days, and an access token already issued stays good for its 15 minutes after the sign-in ended by itself. `signOut` ends both at once.
- **One small row stays** in your key store for each person's assistant, under `mcp-auth:mark:`, until they end it. It is what their sign-ins are good for: without it they have to connect again.
- **An assistant that retries a renewal** whose answer it did not get ends its own sign-in, as a reused refresh token does. The person connects again. So does one whose renewal met a failure of your key store halfway.
- **A replaced refresh token used in the instant its replacement is being stored** is refused, but does not end the sign-in. Whoever holds it gets nothing; the reuse goes unnoticed that once.
- **Keep tokens out of your logs, their beginnings too.** The part of an access token before the dot can be read by anyone: it holds the person's id, the assistant's client id and the scopes.
- **What an assistant asks on `/authorize` may be 32 KB in all**, its `state` included, with no line break in any of it, and a request to `/token` 64 KB.
- **No rate limit without a [`caller`](#a-limit-on-requests)**, apart from the one on reading assistants' documents.
- **With `clients` left out, the limits on reading documents are each person's, not the server's.** Several accounts together can have an assistant's host read ten times a minute each, and someone who publishes 64 documents of their own can push an assistant's out of the ones kept: one more read while its address answers, and the loss of its hour while it does not. Another site can also use up a signed-in person's ten reads by sending their browser here, which keeps that person from connecting for a minute. None of this happens for an assistant in `clients`: an address not listed is never read.
