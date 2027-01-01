import { createHmac, randomBytes } from 'node:crypto';
import type { Keys } from './credentials.js';
import { ApprovalDenied, ApprovalRequired, ConnectRequired, hasOutcome } from './errors.js';
import { sorted } from './paging.js';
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

const ASKED_MS = 3_600_000, ANSWER_MS = 600_000, MAX_ARGS = 65_536;
// What is kept says itself until when it is good. The store keeps it longer, so that an answer is there for as long as its question is.
const KEPT_S = (ASKED_MS + ANSWER_MS) / 1000;
// The encryption's own record of its keys: there is one here.
const SEALED = { kekVersion: 1, dekVersion: 1, format: 2 } as const;
type Question = AskedCall & { nonce: string; person: string; until: number };
type Answer = { allow: boolean; until: number };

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
  const keep = (name: string, value: Question | Answer) => keys.add(at(name), JSON.stringify(encrypt(sealing, JSON.stringify(value), name, SEALED)), KEPT_S);
  const read = async (name: string): Promise<{ text: string; value: unknown } | null> => {
    const text = await keys.get(at(name));
    return text === null ? null : { text, value: JSON.parse(decrypt(sealing, parseJson(text) as Sealed, name)) };
  };
  const answerTo = async (id: string) => (await read(id))?.value as Answer | undefined;
  // An id names the call and this one asking of it: a page left open from an earlier time cannot answer a later one. The answer is kept under it, beside the question,
  // so there is no moment at which the call finds neither.
  const idOf = (name: string, { nonce }: Question) => `${name}.${nonce}`;
  const open = async (id: string, person: string) => {
    const name = id.split('.')[0] ?? '', question = /^[\w-]{43}$/u.test(name) ? (await read(name))?.value as Question | undefined : undefined;
    return question?.person === person && idOf(name, question) === id && Date.now() < question.until && !await answerTo(id) ? question : null;
  };

  async function run(tool: AgentTool, args: unknown, asker: { person: string; scope: string }, options?: { signal?: AbortSignal | undefined }, again = true): Promise<unknown> {
    if (!isRecord(args)) throw new TypeError('args_invalid');
    // A person is not asked about a call that cannot be made.
    const { required = [], properties = {}, additionalProperties } = tool.inputSchema;
    for (const name of required) if (args[name] === undefined) throw new TypeError(`param_missing: ${name}`);
    for (const name of Object.keys(args)) if (additionalProperties === false && !Object.hasOwn(properties, name)) throw new TypeError(`param_unknown: ${name}`);
    // The same call whatever order its fields come in.
    const text = JSON.stringify(args, sorted);
    if (text.length > MAX_ARGS) throw new TypeError('args_invalid');
    const retried = () => {
      if (!again) throw new Error('approval_busy');
      return run(tool, args, asker, options, false);
    };
    const name = nameOf([asker.person, asker.scope, tool.name, text]), found = await read(name), kept = found?.value as Question | undefined;
    const ask = (question: Question) => new ApprovalRequired(tool.name, idOf(name, question), url(idOf(name, question)));
    if (!found || !kept) {
      const question: Question = { tool: tool.name, description: tool.description, kind: tool.kind, args: JSON.parse(text) as Question['args'], person: asker.person,
        nonce: randomBytes(16).toString('base64url'), until: Date.now() + ASKED_MS };
      // Where the same call was asked about at the same moment, that one is the one to answer.
      if (await keep(name, question)) throw ask(question);
      return retried();
    }
    let answer = await answerTo(idOf(name, kept));
    if (!answer) {
      if (Date.now() < kept.until) throw ask(kept);
      // Closed in the place of an answer, where only the first stands: one on its way at the last moment either came before, and counts, or is told that it came too late.
      answer = { allow: false, until: 0 };
      if (!await keep(idOf(name, kept), answer)) return retried();
    }
    if (!answer.allow && Date.now() < answer.until) throw new ApprovalDenied(tool.name);
    // Taken before it runs, so of two at the same moment one runs and the other is asked about again. So is one whose time is over, also while it was being taken.
    if (await keys.take(at(name), found.text) === null || !answer.allow || Date.now() >= answer.until) return retried();
    try { return await tool.execute(kept.args, options); } catch (error) {
      // What never left was not done, so the question is put back with its yes, which is good for no longer than it was.
      if ((hasOutcome(error) || error instanceof ConnectRequired) && error.outcome === 'not_sent') await keys.add(at(name), found.text, KEPT_S);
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
      const question = await open(id, person);
      return question && { tool: question.tool, description: question.description, kind: question.kind, args: question.args };
    },
    async answer(id, person, allow) {
      const until = Date.now() + ANSWER_MS;
      // Kept once: of two answers at the same moment the first stands. One that took longer to keep than it is good for is none.
      return await open(id, person) !== null && await keep(id, { allow, until }) && Date.now() < until;
    } };
}
