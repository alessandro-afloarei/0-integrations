import type { Entry, Identify, Value, Values } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { callBase, callRequest, createClient, type HttpClient } from './http.js';
import { responseJson } from './http-response.js';
import { callbackNames, fill, holds, placeholders, readPath } from './rules.js';

export type Account = { id: string; name: string };
type Read = (name: string) => Promise<unknown>;

export const lookupNames = (entry: Pick<Entry, 'identify' | 'save'>): string[] =>
  [entry.identify?.id, entry.identify?.name, ...Object.values(entry.save ?? {})].flat().filter(v => v !== undefined)
    .flatMap(v => (v.includes('{') ? placeholders(v).filter(name => name !== 'id') : [v]));

async function valueOf(value: Value, read: Read, where: string, id?: string): Promise<unknown> {
  if (typeof value === 'string' && value.includes('{')) {
    const found = new Map<string, unknown>();
    for (const name of placeholders(value)) found.set(name, name === 'id' ? id : await read(name));
    return fill(value, name => found.get(name), where);
  }
  for (const path of typeof value === 'string' ? [value] : value) {
    const found = await read(path);
    if (found !== undefined && found !== null) return found;
  }
  return undefined;
}

async function ask(entry: Entry, http: HttpClient, identify: Identify) {
  const response = await http.request(...callRequest(identify.request ?? {}));
  const answer = { status: response.status, headers: response.headers, body: response.data };
  for (const { detail, ...when } of identify.rejectWhen ?? []) if (holds(when, answer)) throw new ProviderHttpError('rejected', response.status, detail ?? null);
  return { status: response.status, body: responseJson(entry, response) };
}

const isId = (value: unknown): value is string | number => (typeof value === 'string' && value.trim() !== '')
  || (typeof value === 'number' && Number.isSafeInteger(value) && value > 0);

export async function identifyAccount(entry: Entry, input: { fetch: typeof fetch; token: string; values?: Values;
  tokenAnswer?: Values; clientId?: string; appKey?: string | undefined }): Promise<{ account: Account | null; values: Values; unverified?: true }> {
  const { identify = {}, save = {} } = entry;
  const values = input.values ?? {};
  const http = createClient(entry, { token: input.token, fetch: input.fetch, values, clientId: input.clientId, appKey: input.appKey,
    ...callBase(entry, identify.request ?? {}) }, true);
  let answer: Promise<{ status: number; body: unknown }> | undefined;
  const answered = () => (answer ??= ask(entry, http, identify));
  let id: string | undefined;
  const read: Read = async name => name.startsWith('tokenAnswer.') ? readPath(input.tokenAnswer, name.slice('tokenAnswer.'.length))
    : name.startsWith('connection.') || name.startsWith('callback.') ? values[name.slice(name.indexOf('.') + 1)]
    : readPath((await answered()).body, name);
  if (identify.request !== undefined && ((identify.id === undefined && identify.name === undefined) || callbackNames(entry).length > 0)) await answered();
  const text = (value: unknown) => (identify.lowercase && typeof value === 'string' ? value.trim().toLowerCase() : value);
  if (identify.id !== undefined) {
    const found = text(await valueOf(identify.id, read, entry.id));
    if (!isId(found)) throw new ProviderHttpError('invalid_response', (await answer)?.status ?? (input.tokenAnswer ? 200 : null), 'missing_fields');
    id = String(found);
  }
  const name = identify.name === undefined ? undefined : text(await valueOf(identify.name, read, entry.id, id));
  const saved: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(save)) {
    const found = await valueOf(value, read, entry.id, id);
    if (found !== undefined && typeof found !== 'object' && (typeof found !== 'number' || Number.isFinite(found))) saved[key] = found;
  }
  return { account: id === undefined ? null : { id, name: typeof name === 'string' && name.trim() !== '' ? name : id },
    values: { ...saved, ...values }, ...entry.auth[0].kind === 'key' && !answer && { unverified: true } };
}
