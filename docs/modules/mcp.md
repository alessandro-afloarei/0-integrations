# `mcp`

`mcpHandler` (`0-integrations/mcp`) is an MCP endpoint for your app: MCP clients, such as an AI assistant your customer already uses, call the [tools](tools.md) you give them over HTTP. It runs inside your app, on your route, with your own sign-in.

It needs the official SDK as a peer: `npm install @modelcontextprotocol/server`.

```ts
import { mcpHandler } from '0-integrations/mcp';
import { agentTools, searchTools } from '0-integrations/tools';

const mcp = mcpHandler({ name: 'acme', version: '1.0.0' });

// POST /mcp
export async function POST(request: Request): Promise<Response> {
  const owner = await userOf(request); // your own check of who is calling
  if (!owner) return new Response(null, { status: 401, headers: { 'www-authenticate': 'Bearer' } });
  const connectionId = await connectionOf(owner); // the HubSpot connection your app stored for them, if they made one
  const api = connectionId ? await app.open(hubspot, connectionId, owner) : null;
  return mcp(request, agentTools(hubspot, api, { connectUrl: 'https://app.example.com/settings/integrations',
    cursorKey: { secret: process.env.CURSOR_SECRET ?? '', scope: connectionId ?? 'none' } }));
}
```

`mcpHandler(config)` returns `(request, tools) => Promise<Response>`. You call it with the request and the tools that caller may use, so who gets which tools is decided in your route and nowhere else.

| Option | What it is |
|---|---|
| `name`, `version` | How the server names itself to clients. |
| `origins` | The web origins whose pages may call the endpoint, such as `https://app.example.com`, written exactly as a browser sends them. None by default. |
| `onError(error, tool?)` | Told of everything a tool throws, with the tool's name as the client gave it, and of every request the SDK could not serve, with no name. What it throws itself is dropped. |

## What a client sees

- **`tools/list`** has each tool's `name`, `description` and `inputSchema`, with `readOnlyHint` for a `read`. A `write` and a `delete` both carry `destructiveHint`, since an update can overwrite what was there, so a client can ask its user before either.
- **`tools/call`** answers with the JSON of the tool's result as text.
- **A failed call** is a result marked `isError`, with the error's code as text, such as `param_missing: id`, `rate_limited` or `tool_unknown: <name>`. A write or a deletion that [may have been done](errors.md#was-it-done) all the same says so after the code, for the model to look before it does it again. Only the library's own errors and the codes of a caller's mistake are shown. Any other failure, from your database or from a bug, is `tool_failed` with nothing of its message. `onError` gets every one of them whole.
- **A missing sign-in** is a failed call too, `connect_required`, where you gave the tools a [`connectUrl`](tools.md#a-sign-in-that-is-missing). The answer tells the assistant to give the person that link, and to make the call again once they have connected. The tools it listed before stay the same, so it has nothing to set up again.
- **A call that waits for a person**, with [`toolApprovals`](approvals.md), is a failed call too: `approval_required` with the link where they answer, or `approval_denied` once they said no.
- **A call that has something [hidden](hidden-values.md)** is refused with `value_blocked: <argument>`. A result that had to be held back whole is `result_blocked`, and for a write or a deletion it says that the call was made.
- **Only what you gave.** A tool that is not in the list for that request cannot be called.

## Protocol

- **Stateless.** It serves the 2026-07-28 revision, where every request stands alone: no session, no stream left open, nothing kept between requests, so it runs on serverless routes and behind any load balancer. A request to listen for changes is refused without opening a stream.
- **Older clients too.** A client of the 2025 revisions is served the same way, one request at a time. `GET` and `DELETE`, which those revisions used for sessions, answer `405`. One request of those revisions can hold up to 100 calls, so count calls in a tool's `execute`, not requests, if you meter or limit them.
- **`POST` only**, on one path of your choice.

## Lists across requests

Over MCP each call is a request of its own, and a route like the one above builds the tools again each time. A [list's cursor](tools.md#lists) is signed with a key those tools hold, so give them the same one every time: `cursorKey: { secret, scope }`. `secret` is at least 32 characters that you keep, and `scope` is the connection's id, so that one connection's cursor is no use on another. A missing or shorter secret throws `cursor_key_short`, which is what an unset environment variable gives. Without `cursorKey`, a client can read the first page of a list and never the second.

## Limits to know

- **Sign-in is yours.** The handler checks nothing about who calls. Check it in your route, and answer `401` yourself.
- **Assistants that sign users in with OAuth**, such as Claude and ChatGPT, need the endpoint to be the OAuth resource they expect. [`mcpAuth`](mcp-auth.md) does that part, against an authorization server you bring, and [`mcpAuthServer`](mcp-auth-server.md) is one inside your app if you have none.
- **A request from a web page** carries an `Origin`. It is refused with `403` unless you name the origin in `origins`. A server calling the endpoint sends none and is not affected. Naming an origin only lets its requests through: a page on another origin also needs CORS headers, which your route adds.
- **Results are the provider's data**, and text in a record can try to instruct the model that reads it. Have a person [approve](approvals.md) writes and deletions, or give them only where the client asks its user first.
- **Tools only.** No resources, prompts or change notifications.
