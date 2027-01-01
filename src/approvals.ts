import { createHmac, randomBytes } from 'node:crypto';
import type { Keys } from './credentials.js';
import { ApprovalDenied, ApprovalRequired, ConnectRequired, hasOutcome } from './errors.js';
import { isRecord, parseJson } from './rules.js';
import type { AgentTool, ToolKind } from './tools.js';
import { decrypt, encrypt, type Sealed } from './vault.js';

export type ApprovalsConfig = {
  /** Your key store, as the handler has it, one that can read a key as every bundled one can. It holds each call for an hour, and each yes for ten minutes. */
  keys: Keys & { get: NonNullable<Keys['get']> };
  /** At least 32 random characters that you keep, and use for nothing else. What is kept of a call is encrypted with it. */
  secret: string;
  /** The page of your app where a person reads the call and answers, for the id of one. */
  url: (id: string) => string };
/** A call that waits for a person, as they are to read it. */
export type AskedCall = { tool: string; description: string; kind: ToolKind; args: Readonly<Record<string, unknown>> };
export type Approvals = {
  /** The same tools, where a call of one of `kinds` runs only after `person` said yes to it. `scope` is the connection's id: a yes is good on that one alone. */
  guard(tools: readonly AgentTool[], asker: { person: string; scope: string; kinds?: readonly ToolKind[] }): AgentTool[];
  /** The call behind an id, or `null` when it is not this person's to answer, was answered or is too old. */
  find(id: string, person: string): Promise<AskedCall | null>;
  /** Keeps this person's answer. `false` when there was nothing left to answer, so nothing was allowed. */
  answer(id: string, person: string, allow: boolean): Promise<boolean> };

const ASKED_TTL_S = 3600, ANSWER_TTL_S = 600, MAX_ARGS = 65_536;
// The encryption's own record of its keys: there is one here.
const SEALED = { kekVersion: 1, dekVersion: 1, format: 2 } as const;
type Kept = AskedCall & { nonce: string; person: string; answer?: 'yes' | 'no'; until?: number };

// The same call whatever order its fields come in.
const sorted = (value: unknown): unknown => (Array.isArray(value) ? value.map(sorted)
  : isRecord(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sorted(value[key])])) : value);

/**
 * Asks a person before an agent's risky call runs. The first such call throws `ApprovalRequired` with a link to your page. Once the person said yes there,
 * the same call, with the same arguments, runs once. Any other arguments are another call, and are asked about again.
 */
export function toolApprovals({ keys, secret, url }: ApprovalsConfig): Approvals {
  if (typeof secret !== 'string' || secret.length < 32) throw new TypeError('secret_short');
  const keyFor = (use: string) => createHmac('sha256', secret).update(`approvals:${use}`).digest(), naming = keyFor('name'), sealing = keyFor('seal');
  // A call is found by what it is, so making it again finds its answer. The store alone cannot tell whose it is, nor what it says.
  const nameOf = (call: readonly string[]) => createHmac('sha256', naming).update(JSON.stringify(call)).digest('base64url');
  const at = (name: string) => `approval:${name}`;
  const seal = (name: string, kept: Kept) => JSON.stringify(encrypt(sealing, JSON.stringify(kept), name, SEALED));
  const read = async (name: string) => {
    const text = await keys.get(at(name));
    return text === null ? null : { text, kept: JSON.parse(decrypt(sealing, parseJson(text) as Sealed, name)) as Kept };
  };
  // An id names the call and this one asking of it: a page left open from an earlier time cannot answer a later one.
  const idOf = (name: string, { nonce }: Kept) => `${name}.${nonce}`;
  const question = (name: string, kept: Kept) => new ApprovalRequired(kept.tool, idOf(name, kept), url(idOf(name, kept)));
  const waiting = async (id: string, person: string) => {
    const [name = '', nonce] = id.split('.'), found = /^[\w-]{43}$/u.test(name) ? await read(name) : null;
    return found?.kept.nonce === nonce && found?.kept.person === person && found.kept.answer === undefined ? { name, ...found } : null;
  };

  async function run(tool: AgentTool, args: unknown, asker: { person: string; scope: string }, options?: { signal?: AbortSignal | undefined }, again = true): Promise<unknown> {
    if (!isRecord(args)) throw new TypeError('args_invalid');
    // A person is not asked about a call that cannot be made.
    const { required = [], properties = {}, additionalProperties } = tool.inputSchema;
    for (const name of required) if (args[name] === undefined) throw new TypeError(`param_missing: ${name}`);
    for (const name of Object.keys(args)) if (additionalProperties === false && !Object.hasOwn(properties, name)) throw new TypeError(`param_unknown: ${name}`);
    const text = JSON.stringify(sorted(args));
    if (text.length > MAX_ARGS) throw new TypeError('args_invalid');
    const retried = () => {
      if (!again) throw new Error('approval_busy');
      return run(tool, args, asker, options, false);
    };
    const name = nameOf([asker.person, asker.scope, tool.name, text]), found = await read(name);
    if (!found) {
      const kept: Kept = { tool: tool.name, description: tool.description, kind: tool.kind, args: JSON.parse(text) as Kept['args'], person: asker.person, nonce: randomBytes(16).toString('base64url') };
      // Where the same call was asked about at the same moment, that one is the one to answer.
      if (await keys.add(at(name), seal(name, kept), ASKED_TTL_S)) throw question(name, kept);
      return retried();
    }
    const { kept } = found;
    if (kept.answer === undefined) throw question(name, kept);
    if (kept.answer === 'no') throw new ApprovalDenied(tool.name);
    // Taken before it runs, so of two at the same moment one runs and the other is asked about again.
    if (await keys.take(at(name), found.text) === null) return retried();
    try { return await tool.execute(kept.args, options); } catch (error) {
      // What never left was not done, so the yes still stands for what is left of its time.
      const left = Math.ceil(((kept.until ?? 0) - Date.now()) / 1000);
      if ((hasOutcome(error) || error instanceof ConnectRequired) && error.outcome === 'not_sent' && left > 0) await keys.add(at(name), found.text, left);
      throw error;
    }
  }

  return {
    guard: (tools, { person, scope, kinds = ['write', 'delete'] }) => {
      // An empty one would be the same for everyone.
      if (typeof person !== 'string' || person === '') throw new TypeError('approval_person_missing');
      if (typeof scope !== 'string' || scope === '') throw new TypeError('approval_scope_missing');
      return tools.map(tool => (kinds.includes(tool.kind) ? { ...tool, execute: (args, options) => run(tool, args, { person, scope }, options) } : tool));
    },
    async find(id, person) {
      const found = await waiting(id, person);
      return found && { tool: found.kept.tool, description: found.kept.description, kind: found.kept.kind, args: found.kept.args };
    },
    async answer(id, person, allow) {
      const found = await waiting(id, person);
      if (!found || await keys.take(at(found.name), found.text) === null) return false;
      return keys.add(at(found.name), seal(found.name, { ...found.kept, answer: allow ? 'yes' : 'no', until: Date.now() + ANSWER_TTL_S * 1000 }), ANSWER_TTL_S);
    } };
}
