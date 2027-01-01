import { AsyncLocalStorage } from 'node:async_hooks';
import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { ApprovalDenied, ApprovalRequired, ConnectRequired, hasOutcome, ResultBlocked } from './errors.js';
import type { AgentTool } from './tools.js';

export type McpConfig = { name: string; version: string;
  /** The web origins whose pages may call the endpoint, such as `https://app.example.com`. A request from any other page is refused. */
  origins?: readonly string[];
  /** Told of everything a tool throws, with the tool's name as the client gave it, and of every request the SDK could not serve, with no name. */
  onError?: (error: unknown, tool?: string) => void };

// A client is given an error's message only when it is one of the codes a tool throws for its caller's own mistake, or the library's own error.
// Any other message could say more than a client should read: a database's address, a token.
const CODES = /^(?:param_missing|param_invalid|param_unknown|param_group_missing|args_invalid|cursor_invalid|from_invalid|value_blocked|tool_unknown)(?:: [\x20-\x7e]{0,200})?$/u;
const shown = (error: unknown, tool: AgentTool | undefined) => {
  // Told only that it failed, a model makes the write again.
  const unsure = (error instanceof ConnectRequired || hasOutcome(error)) && error.outcome === 'unknown' && tool?.kind !== 'read';
  if (error instanceof ConnectRequired) {
    return `connect_required: ${error.provider} has to be connected first. Give the person this link, to sign in to it: ${error.url} Once they say it is done, ${unsure
      ? 'look whether this call was done before you make it again' : 'make this call again'}.`;
  }
  if (error instanceof ApprovalRequired) {
    return `approval_required: a person has to say yes to this call first. Give them this link, where they read what it does: ${error.url} Once they say it is done, make this exact call again.`;
  }
  if (error instanceof ApprovalDenied) return 'approval_denied: the person said no to this call. Do not make it again unless they ask for it.';
  if (error instanceof ResultBlocked) return `result_blocked: ${tool?.kind === 'read' ? '' : 'the call was made, so do not make it again. '}Its result has something this app does not show.`;
  if (hasOutcome(error)) return unsure ? `${error.message}: it may have been done, so look before you do it again` : error.message;
  return error instanceof TypeError && CODES.test(error.message) ? error.message : 'tool_failed';
};

/**
 * An MCP endpoint for your app: a handler that answers one request with the tools you give it for that request.
 * Your route decides who is calling and which tools they get, and answers a caller it does not know itself.
 * It serves the stateless 2026-07-28 revision and, one request at a time, clients of the revisions before it. Needs `@modelcontextprotocol/server`.
 */
export function mcpHandler({ name, version, origins = [], onError }: McpConfig): (request: Request, tools: readonly AgentTool[]) => Promise<Response> {
  // What the app's own callback throws must not become the answer.
  const report = (error: unknown, tool?: string) => {
    try { onError?.(error, tool); } catch { /* the failure of an observer is not the client's to read */ }
  };
  // The SDK builds a server for each request from a function that takes no tools, so they reach it this way.
  const given = new AsyncLocalStorage<readonly AgentTool[]>();
  const { fetch } = createMcpHandler(() => {
    const tools = given.getStore() ?? [];
    // The tools are the caller's own list, so the two methods are answered here and not by the SDK's registry. The list never changes within a request.
    const mcp = new McpServer({ name, version }, { capabilities: { tools: { listChanged: false } } }), { server } = mcp;
    // Anything that is not a read is marked as able to destroy: an update can overwrite what was there.
    server.setRequestHandler('tools/list', () => ({ tools: tools.map(({ name: tool, description, kind, inputSchema }) => ({ name: tool, description, inputSchema,
      annotations: { readOnlyHint: kind === 'read', destructiveHint: kind !== 'read' } })) }));
    server.setRequestHandler('tools/call', async ({ params }, { mcpReq: { signal } }) => {
      const tool = tools.find(each => each.name === params.name);
      try {
        if (!tool) throw new TypeError(`tool_unknown: ${params.name}`);
        // A result with no JSON, such as `undefined` or a function, reads as null: TypeScript's own types say `stringify` always answers text.
        const text = JSON.stringify(await tool.execute(params.arguments ?? {}, { signal })) as string | undefined;
        return { content: [{ type: 'text', text: text ?? 'null' }] };
      } catch (error) {
        report(error, params.name.slice(0, 200));
        return { content: [{ type: 'text', text: shown(error, tool) }], isError: true };
      }
    });
    return mcp;
  // No stream is kept open between requests: nothing here ever changes for one to tell of.
  }, { maxSubscriptions: 0, onerror: error => { report(error); } });
  return (request, tools) => {
    // Only a browser sends an origin, and a page that is not yours must not call the endpoint with what your user is signed in with.
    const origin = request.headers.get('origin');
    return origin !== null && !origins.includes(origin) ? Promise.resolve(new Response(null, { status: 403 })) : given.run(tools, () => fetch(request));
  };
}
