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
  const connectionId = await connectionOf(owner); // the HubSpot connection your app stored for them
  const api = await app.open(hubspot, connectionId, owner);
  if (!api) return new Response(null, { status: 403 });
  return mcp(request, agentTools(hubspot, api, { cursorKey: `${process.env.CURSOR_SECRET}:${connectionId}` }));
}
```

`mcpHandler(config)` returns `(request, tools) => Promise<Response>`. You call it with the request and the tools that caller may use, so who gets which tools is decided in your route and nowhere else.

| Option | What it is |
|---|---|
| `name`, `version` | How the server names itself to clients. |
| `origins` | The web origins whose pages may call the endpoint, such as `https://app.example.com`. None by default. |
| `onError(error, tool)` | Told of everything a tool throws, with the tool's name. |

## What a client sees

- **`tools/list`** has each tool's `name`, `description` and `inputSchema`, with `readOnlyHint` for a `read` and `destructiveHint` for a `delete`, so a client can ask its user before a risky call.
- **`tools/call`** answers with the JSON of the tool's result as text.
- **A failed call** is a result marked `isError`, with the error's code as text, such as `param_missing: id`, `rate_limited` or `tool_unknown: <name>`. A failure that is not one of the library's is `tool_failed`, with nothing of its message. `onError` gets every one of them whole.
- **Only what you gave.** A tool that is not in the list for that request cannot be called.

## Protocol

- **Stateless.** It serves the 2026-07-28 revision, where every request stands alone: no session, nothing kept between requests, so it runs on serverless routes and behind any load balancer.
- **Older clients too.** A client of the 2025 revisions is served the same way, one request at a time. `GET` and `DELETE`, which those revisions used for sessions, answer `405`.
- **`POST` only**, on one path of your choice.

## Lists across requests

Over MCP each call is a request of its own, and a route like the one above builds the tools again each time. A [list's cursor](tools.md#lists) is signed with a key those tools hold, so give them the same one every time: `cursorKey`, a secret of at least 32 characters that you keep, with the connection's id in it so that one connection's cursor is no use on another. Without it, a client can read the first page of a list and never the second.

## Limits to know

- **Sign-in is yours.** The handler checks nothing about who calls. Check it in your route, and answer `401` yourself.
- **Assistants that sign users in with OAuth** follow MCP's authorization rules: your app has to be the OAuth resource they expect, publish its protected resource metadata, and accept their bearer tokens. This module does none of that.
- **A request from a web page** carries an `Origin`. It is refused with `403` unless you name the origin in `origins`. A server calling the endpoint sends none and is not affected.
- **Results are the provider's data**, and text in a record can try to instruct the model that reads it. Give writes and deletions only where the client asks its user first.
- **Tools only.** No resources, prompts or change notifications.
