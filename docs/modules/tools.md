# `tools`

`agentTools` (`0-integrations/tools`) turns the operations of a catalogue entry into tools an AI agent can call on one connection. Each tool runs through the client [`open`](handler.md) gave you, so it uses that connection's token, pace, retries and [errors](errors.md).

```ts
import { agentTools } from '0-integrations/tools';
import { hubspot } from '0-integrations/catalogue/hubspot';

const api = await app.open(hubspot, connectionId, owner);
const tools = agentTools(hubspot, api); // reads only
```

A tool is plain data and one function, with no dependency on an agent framework:

| Field | What it is |
|---|---|
| `name` | `<entry id>_<operation id>` with `_` for each `.`, such as `hubspot_contacts_list`. At most 64 letters, digits, `_` and `-`. |
| `description` | The provider, the operation and its request, such as `Pipedrive persons.list (GET /v2/persons).` |
| `kind` | `read`, `write` or `delete`: what a call can do to the account. |
| `inputSchema` | JSON Schema of the arguments, from the operation's declared parameters, with their descriptions. |
| `execute(args, { signal? })` | Runs the operation and resolves to its result. |

## What an agent may do

- **Reads only by default.** `agentTools(entry, api, { allow: ['read', 'write'] })` adds writes, and `'delete'` adds deletions. A `POST` the entry marks as a read, such as a search, is a read. A GraphQL call it does not mark counts as a write.
- **Fewer tools for one customer, person or assistant:** see [Lists of what is allowed](#lists-of-what-is-allowed).
- **Fewer operations:** `{ operations: ['contacts.list', 'deals.list'] }` keeps only those. A name the entry does not have throws `operation_unknown`.
- **What is left out is out.** A tool that is not in the list cannot be run, by name either (see [Many connections](#many-connections-two-tools)).
- **A person can confirm a call first.** [`toolApprovals`](approvals.md) asks them before a write or a deletion runs. To ask in your own way, decide by `kind`.
- **Some values stay hidden**, such as a salary or a card number, with [`hideValues`](hidden-values.md).
- **No files.** An operation that takes or returns a file has no tool.

## Lists of what is allowed

A customer's admin turns deletions off, a person wants their assistant to read only, and one assistant is trusted less than another. Keep a list for each, and `allowedTools` gives the tools that all of them have:

```ts
import { agentTools, allowedTools } from '0-integrations/tools';

const tools = allowedTools(agentTools(hubspot, api, { allow: ['read', 'write', 'delete'] }),
  customer.toolList,  // ['hubspot_contacts_*', 'hubspot_deals_list']
  person.toolList,    // null: they never made one
  assistant.toolList);
```

- **An entry is a tool's name, or the start of one with `*`** at its end. `['*']` is every tool.
- **A list that was never made limits nothing** (`null` or `undefined`). An empty one allows nothing.
- **A tool that is off is not there.** An assistant cannot list it, find it with `search_tools`, or run it by name.
- **The lists are yours to keep**, where you keep the customer's other settings. They are read each time you build the tools, so a change counts from the next request.
- **An entry that could match nothing**, such as `hubspot_*_list`, throws `tool_list_invalid`. A name no tool has is left alone: it may be that of another connection.
- **For a settings page**, `agentTools(hubspot, null, { allow, connectUrl })` has every tool's `name`, `description` and `kind` without a connection.
- **Which assistant is asking** is in the token it signed in with: `who.claims.client` with [`mcpAuthServer`](mcp-auth-server.md), and most often `client_id` or `azp` with [`mcpAuth`](mcp-auth.md).

## Lists

A tool for a paged operation returns one page, `{ records, cursor }`, and takes `cursor` back for the next one. `cursor` is `null` after the last page. The records are trimmed to the fields the entry declares, which keeps them short for a model.

A cursor is signed with a key that one `agentTools` call makes for its tools, because it can name the path of the next request, and a model must not write that. So a cursor works only with the tool that gave it: keep the same tools for one run of the agent. With tools built again, an old cursor throws `cursor_invalid`, and the agent has to call the tool without a cursor to read from the first page.

An app that builds the tools for every request, as an [MCP endpoint](mcp.md) does, gives them a key of its own: `agentTools(entry, api, { cursorKey: { secret, scope } })`. `secret` is at least 32 characters that you keep, the same on every call, and `scope` is the connection's id, so that one connection's cursor is no use on another. A missing or shorter secret throws `cursor_key_short`, and a missing scope `cursor_scope_missing`.

## A sign-in that is missing

A person who has not connected HubSpot, or whose sign-in HubSpot no longer accepts, has to act before a call can work. Give the tools the page of your app where they do it, and the assistant can send them there:

```ts
const api = connectionId ? await app.open(hubspot, connectionId, owner) : null; // `open` too answers null when it is gone
const tools = agentTools(hubspot, api, { connectUrl: 'https://app.example.com/settings/integrations' });
```

- **The tools are the same with and without a connection.** An assistant that listed them before the person connected can use them right after. Without a `connectUrl`, `null` in place of the client throws `connect_url_missing`.
- **The call throws [`ConnectRequired`](errors.md)** with `provider`, the name to show, and `url`, your page. In a chat of your own, show it as a button. [`mcpHandler`](mcp.md) writes it out for the assistant to pass on.
- **It is thrown** when there is no connection, when the grant was revoked, and when the provider refuses the sign-in itself: a `401`, or a key it does not exchange for a token. A `403` is about one operation, so it stays a `ProviderHttpError`, as does a provider that refuses a key in an answer with another status. `cause` has what the provider answered.
- **The link is a page, not a sign-in by itself.** Connecting starts with a form your page posts ([`handler`](handler.md), [`react`](react.md)), so that nobody can be connected by opening an address. Have the page ask for your app's own sign-in first: it connects whoever is signed in there.
- **Open the connection again for each run.** Tools built with `null` keep answering with the link after the person has connected.

## Give them to a model

With the [AI SDK](https://ai-sdk.dev):

```ts
import { generateText, jsonSchema, tool } from 'ai';

const result = await generateText({ model, prompt,
  tools: Object.fromEntries(tools.map(({ name, description, inputSchema, execute }) => [name,
    tool({ description, inputSchema: jsonSchema(inputSchema), execute: (args, { abortSignal }) => execute(args, { signal: abortSignal }) })])) });
```

Any other API takes the same three fields under its own names. For Anthropic's Messages API a tool is `{ name, description, input_schema: inputSchema }`, and you call `execute` with the `input` of each `tool_use` block. For MCP clients, [`mcpHandler`](mcp.md) serves the tools from a route of your app.

## Many connections, two tools

A user with ten connections has dozens of tools, and every definition costs tokens on every turn. `searchTools` puts two tools in their place:

```ts
import { searchTools } from '0-integrations/tools';

const [search, run] = searchTools([...agentTools(hubspot, hubspotApi), ...agentTools(pipedrive, pipedriveApi, { allow: ['read', 'write'] })]);
```

- **`search_tools({ query })`** returns up to 10 tools whose name or description has the words, most matches first, each with its `inputSchema`.
- **`run_tool({ name, args })`** runs one of them. A name that is not in the list throws `tool_unknown`.
- **`run_tool` has the `kind` of the riskiest tool in the list**, so a rule that asks a person before writes still applies.
- **Two tools with one name** throw `tool_clash`, as two connections of the same provider do. Rename one first: `{ ...tool, name: 'hubspot_eu_contacts_list' }`.

## Limits to know

- **Errors are thrown**, as from the client: `param_missing`, `param_invalid`, `param_unknown` for an argument the operation does not declare, [`ProviderHttpError`](errors.md), `cursor_invalid` for a cursor this tool did not give, and `from_invalid` for one given back with other arguments. Catch them and give the model the code, not the stack. For a write whose [`outcome`](errors.md#was-it-done) is `unknown`, tell it too that it may have been done, or it writes again.
- **Results are the provider's data.** Text in a record can try to instruct the model. Treat tool results as untrusted input, above all when writes are allowed.
- **A missing connection is yours to handle, unless you give a [`connectUrl`](#a-sign-in-that-is-missing).** `open` returns `null` for one.
- **Descriptions are short.** An entry declares what an operation sends, not what it is for, so the name carries the meaning.
