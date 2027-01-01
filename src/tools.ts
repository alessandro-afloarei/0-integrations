import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Entry, Operation, Param, Shape } from './catalogue.js';
import type { Client } from './client.js';
import { ConnectRequired, GrantRevoked, ProviderHttpError } from './errors.js';
import type { Checkpoint } from './paging.js';
import { bytesIn, isRead, isRecord } from './rules.js';

export type ToolKind = 'read' | 'write' | 'delete';
/** JSON Schema, as far as a tool's input needs it. */
export type ToolSchema = { type?: 'string' | 'integer' | 'number' | 'boolean' | 'object' | 'array' | 'null'; description?: string; enum?: string[];
  const?: string | boolean; properties?: Record<string, ToolSchema>; required?: string[]; additionalProperties?: boolean; items?: ToolSchema; anyOf?: ToolSchema[] };
/** One thing an agent can call. `kind` says what a call can do to the account, for a rule on which calls a person approves. */
export type AgentTool = { name: string; description: string; kind: ToolKind; inputSchema: ToolSchema & { type: 'object' };
  execute(args: unknown, options?: { signal?: AbortSignal | undefined }): Promise<unknown> };

const SCALARS = ['string', 'integer', 'number', 'boolean'] as const;
const isScalar = (shape: string): shape is typeof SCALARS[number] => SCALARS.some(scalar => scalar === shape);

function schemaOf(shape: Shape): ToolSchema {
  if (typeof shape === 'boolean') return { const: shape };
  // Any other text is a value the provider wants as written.
  if (typeof shape === 'string') return shape === 'unknown' ? {} : isScalar(shape) ? { type: shape } : { const: shape };
  if (Array.isArray(shape)) return { type: 'array', items: schemaOf((shape as readonly [Shape])[0]) };
  const fields = Object.entries(shape as { readonly [key: string]: Shape }).map(([key, inner]) => ({ name: key.replace(/\?$/u, ''), optional: key.endsWith('?'), inner }));
  return { type: 'object', properties: Object.fromEntries(fields.map(({ name, inner }) => [name, schemaOf(inner)])),
    required: fields.filter(({ optional }) => !optional).map(({ name }) => name), additionalProperties: false };
}

function paramSchema({ type, enum: choices, nullable, description }: Param): ToolSchema {
  const schema: ToolSchema = choices ? { type: 'string', enum: [...choices] } : schemaOf(type);
  return { ...(nullable ? { anyOf: [schema, { type: 'null' }] } : schema), ...(description === undefined ? {} : { description }) };
}

const kindOf = (op: Operation): ToolKind => (isRead(op) ? 'read' : op.kind === 'delete' || ('method' in op && op.method === 'DELETE') ? 'delete' : 'write');
// A file cannot go through a model, in or out.
const carriesBytes = (op: Operation) => bytesIn(op.result ?? {}) || Object.values(op.params ?? {}).some(({ type }) => bytesIn(type));

type Loose = { walk(id: string, args: Readonly<Record<string, unknown>>, options: { from?: Checkpoint; signal?: AbortSignal }):
  AsyncIterable<{ records: unknown[]; next: Checkpoint | null; done: boolean }> };

// A checkpoint can name the next request's path, so a model must not be able to write one: a cursor is a checkpoint signed for its operation,
// with a key that only these tools have.
function cursors(key: Buffer, operation: string) {
  const sign = (checkpoint: string) => createHmac('sha256', key).update(`${operation}\n${checkpoint}`).digest('base64url');
  return { write: (next: Checkpoint) => `${sign(JSON.stringify(next))}.${JSON.stringify(next)}`,
    read(cursor: unknown): Checkpoint {
      const dot = typeof cursor === 'string' ? cursor.indexOf('.') : -1;
      if (typeof cursor !== 'string' || dot < 0) throw new TypeError('cursor_invalid');
      const checkpoint = cursor.slice(dot + 1), given = Buffer.from(cursor.slice(0, dot)), signed = Buffer.from(sign(checkpoint));
      // Well formed: half of a surrogate pair is signed as the character that stands in for it, so it would pass for that one.
      if (given.length !== signed.length || !timingSafeEqual(given, signed) || !checkpoint.isWellFormed()) throw new TypeError('cursor_invalid');
      return JSON.parse(checkpoint) as Checkpoint;
    } };
}

// A 403 is about one operation, which signing in again would not change. A key that is exchanged for a token is refused with a 400 as well as a 401.
const signInRefused = (error: unknown): error is GrantRevoked | ProviderHttpError => error instanceof GrantRevoked
  || (error instanceof ProviderHttpError && error.code === 'rejected' && (error.status === 401 || error.status === 400));

/**
 * The operations of a catalogue entry as tools an agent can call on one connection, through the client `open` or `client` gave for it.
 * Only reads unless `allow` says more, and only `operations` when it is given. An operation that takes or returns a file is left out.
 * A list returns one page as `{ records, cursor }`, and takes `cursor` back for the next one. A cursor is good only for the tool that gave it,
 * unless `cursorKey` gives the tools of every call the same key: a `secret` of at least 32 characters that you keep, and a `scope`, the connection's id,
 * so that the cursor of one connection is no use on another.
 * With a `connectUrl`, the page of your app where a person connects the provider, a call that needs them to sign in throws `ConnectRequired` with that link.
 * The tools are then the same before there is a connection: give `null`, as `open` does, in place of the client.
 */
export function agentTools<const E extends Entry>(entry: E, api: Client<E> | null, { allow = ['read'], operations, cursorKey, connectUrl }:
  { allow?: readonly ToolKind[]; operations?: readonly string[]; cursorKey?: { secret: string; scope: string }; connectUrl?: string } = {}): AgentTool[] {
  // The two are checked apart: joined in one text, a missing secret would hide behind a long scope. A missing environment variable gives no secret.
  if (cursorKey && (typeof cursorKey.secret !== 'string' || cursorKey.secret.length < 32)) throw new TypeError('cursor_key_short');
  if (cursorKey && (typeof cursorKey.scope !== 'string' || cursorKey.scope === '')) throw new TypeError('cursor_scope_missing');
  const signIn = (refused?: GrantRevoked | ProviderHttpError) => (connectUrl === undefined ? new TypeError('connect_url_missing')
    : new ConnectRequired(entry.name, connectUrl, refused?.outcome, refused && { cause: refused }));
  if (api === null && connectUrl === undefined) throw signIn();
  // A person is told to open it.
  if (connectUrl !== undefined && !(URL.canParse(connectUrl) && ['https:', 'http:'].includes(new URL(connectUrl).protocol))) throw new TypeError('connect_url_invalid');
  // The entry is in the key, so two entries that name an operation alike cannot read each other's cursors.
  const key = cursorKey ? createHmac('sha256', cursorKey.secret).update(`${entry.id}\n${cursorKey.scope}`).digest() : randomBytes(32);
  const declared: Readonly<Record<string, Operation>> = entry.operations ?? {};
  // A misspelt name would only make a tool disappear.
  for (const id of operations ?? []) if (!Object.hasOwn(declared, id)) throw new TypeError(`operation_unknown: ${id}`);
  return Object.entries(declared).filter(([id, op]) => !carriesBytes(op) && allow.includes(kindOf(op)) && (operations?.includes(id) ?? true)).map(([id, op]): AgentTool => {
    const paged = op.paging !== undefined, params = Object.entries(op.params ?? {}), cursor = cursors(key, id);
    return { name: `${entry.id}_${id.replaceAll('.', '_')}`, kind: kindOf(op),
      description: `${entry.name} ${id} (${'graphql' in op ? 'GraphQL' : `${op.method ?? 'GET'} ${op.path}`}).`
        + (paged ? ' Returns one page as { records, cursor }. Pass cursor back for the next page, until it is null.' : '')
        + (op.anyOf ? ` Give ${op.anyOf.map(group => group.join(' and ')).join(', or ')}.` : ''),
      inputSchema: { type: 'object', required: params.filter(([, { required }]) => required).map(([name]) => name), additionalProperties: false,
        properties: { ...Object.fromEntries(params.map(([name, param]) => [name, paramSchema(param)])),
          ...(paged ? { cursor: { type: 'string', description: 'The cursor of the page before, for the next one.' } } : {}) } },
      async execute(args, { signal } = {}) {
        if (!isRecord(args)) throw new TypeError('args_invalid');
        if (api === null) throw signIn();
        const options = signal ? { signal } : {};
        try {
          if (!paged) {
            const call = id.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown>)[key], api) as (args: unknown, options: { signal?: AbortSignal }) => Promise<unknown>;
            return await call(args, options);
          }
          const { cursor: given, ...rest } = args;
          const pages = (api as unknown as Loose).walk(id, rest, { ...options, ...(given === undefined || given === null ? {} : { from: cursor.read(given) }) });
          for await (const { records, next, done } of pages) return { records, cursor: done || next === null ? null : cursor.write(next) };
          return { records: [], cursor: null };
        } catch (error) { throw connectUrl !== undefined && signInRefused(error) ? signIn(error) : error; }
      } };
  });
}

/** Which tools may be used: names such as `hubspot_contacts_list`, or the start of some, such as `hubspot_*`. `*` is every tool, and an empty list none. */
export type ToolList = readonly string[];

/**
 * The tools that every one of the lists has, such as the customer's, the person's and the assistant's: what one of them leaves out is neither listed nor run.
 * A list that is `null` or `undefined` was never made, and limits nothing.
 */
export function allowedTools(tools: readonly AgentTool[], ...lists: readonly (ToolList | null | undefined)[]): AgentTool[] {
  const made = lists.filter(list => list !== null && list !== undefined);
  for (const entry of made.flat()) if (typeof entry !== 'string' || !/^(?:[\w-]+\*?|\*)$/u.test(entry)) throw new TypeError(`tool_list_invalid: ${JSON.stringify(entry).slice(0, 100)}`);
  return tools.filter(({ name }) => made.every(list => list.some(entry => (entry.endsWith('*') ? name.startsWith(entry.slice(0, -1)) : name === entry))));
}

const DANGER: readonly ToolKind[] = ['read', 'write', 'delete'];

/**
 * Two tools in place of many: `search_tools` finds tools by words and returns their input schemas, `run_tool` runs one of them by name.
 * An agent with many connections then loads two definitions, not hundreds. A tool that is not in `tools` can be neither found nor run.
 */
export function searchTools(tools: readonly AgentTool[]): [search: AgentTool, run: AgentTool] {
  const byName = new Map(tools.map(tool => [tool.name, tool]));
  const clash = tools.find((tool, at) => tools.findIndex(({ name }) => name === tool.name) !== at);
  if (clash) throw new TypeError(`tool_clash: ${clash.name}`);
  return [{ name: 'search_tools', kind: 'read',
    description: `Finds tools by words of their name or description, among ${String(tools.length)}. Returns up to 10 with the input each takes. Run one with run_tool.`,
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Words to look for, such as "hubspot contacts".' } }, required: ['query'], additionalProperties: false },
    execute(args) {
      if (!isRecord(args) || typeof args.query !== 'string') return Promise.reject(new TypeError('args_invalid'));
      const words = args.query.toLowerCase().split(/[^\da-z]+/u).filter(Boolean);
      const found = tools.map(tool => ({ tool, score: words.filter(word => `${tool.name} ${tool.description}`.toLowerCase().includes(word)).length }))
        .filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
      return Promise.resolve(found.map(({ tool: { name, description, kind, inputSchema } }) => ({ name, description, kind, inputSchema })));
    } },
  // As risky as the riskiest tool it can run.
  { name: 'run_tool', kind: DANGER[Math.max(0, ...tools.map(({ kind }) => DANGER.indexOf(kind)))] ?? 'read',
    description: 'Runs a tool that search_tools found, with the input its schema asks for.',
    inputSchema: { type: 'object', properties: { name: { type: 'string' }, args: { type: 'object' } }, required: ['name', 'args'], additionalProperties: false },
    execute(args, options) {
      const tool = isRecord(args) && typeof args.name === 'string' ? byName.get(args.name) : undefined;
      if (!isRecord(args) || !tool) return Promise.reject(new TypeError(`tool_unknown: ${isRecord(args) ? String(args.name) : ''}`));
      return tool.execute(args.args, options);
    } }];
}
