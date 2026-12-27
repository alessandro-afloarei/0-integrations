import { AsyncLocalStorage } from 'node:async_hooks';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import type { AgentTool } from './tools.js';

export type McpConfig = { name: string; version: string;
  /** The web origins whose pages may call the endpoint, such as `https://app.example.com`. A request from any other page is refused. */
  origins?: readonly string[];
  /** Told of everything a tool throws, with the tool's name. The client is only given the error's code. */
  onError?: (error: unknown, tool: string) => void };

// What the library throws has a code for a message, such as `param_missing: id`. Anything else could say more than a client should read.
const CODE = /^[a-z_]+(?:: [^\n]{0,200})?$/u;

/**
 * An MCP endpoint for your app: a handler that answers one request with the tools you give it for that request.
 * Your route decides who is calling and which tools they get, and answers a caller it does not know itself.
 * It serves the stateless 2026-07-28 revision and, one request at a time, clients of the revisions before it. Needs `@modelcontextprotocol/server`.
 */
export function mcpHandler({ name, version, origins = [], onError }: McpConfig): (request: Request, tools: readonly AgentTool[]) => Promise<Response> {
  // The SDK builds a server for each request from a function that takes no tools, so they reach it this way.
  const given = new AsyncLocalStorage<readonly AgentTool[]>();
  const { fetch } = createMcpHandler(() => {
    const tools = given.getStore() ?? [];
    // The tools are the caller's own list, so the two methods are answered here and not by the SDK's registry.
    const mcp = new McpServer({ name, version }, { capabilities: { tools: {} } }), { server } = mcp;
    server.setRequestHandler('tools/list', () => ({ tools: tools.map(({ name: tool, description, kind, inputSchema }) => ({ name: tool, description, inputSchema,
      annotations: { readOnlyHint: kind === 'read', destructiveHint: kind === 'delete' } })) }));
    server.setRequestHandler('tools/call', async ({ params }, { mcpReq: { signal } }) => {
      try {
        const tool = tools.find(each => each.name === params.name);
        if (!tool) throw new TypeError(`tool_unknown: ${params.name}`);
        // `undefined`, the result of a call that answers nothing, has no JSON.
        return { content: [{ type: 'text', text: JSON.stringify(await tool.execute(params.arguments ?? {}, { signal }) ?? null) }] };
      } catch (error) {
        onError?.(error, params.name);
        return { content: [{ type: 'text', text: error instanceof Error && CODE.test(error.message) ? error.message : 'tool_failed' }], isError: true };
      }
    });
    return mcp;
  // A tool sends nothing before its result, so on the current revision an answer is one JSON body, never a stream.
  }, { responseMode: 'json' });
  return (request, tools) => {
    // Only a browser sends an origin, and a page that is not yours must not call the endpoint with what your user is signed in with.
    const origin = request.headers.get('origin');
    return origin !== null && !origins.includes(origin) ? Promise.resolve(new Response(null, { status: 403 })) : given.run(tools, () => fetch(request));
  };
}
