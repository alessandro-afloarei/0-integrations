import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { describe, expect, test } from 'vitest';
import { identifyAccount, lookupNames } from './account.js';
import { signInWith, type Entry } from './catalogue.js';
import { finishConnect } from './connect.js';
import { ProviderHttpError } from './errors.js';
import { paginate, type Page } from './paginate.js';
import { instantMs, safeDetail } from './http-response.js';
import { parseJson, secretFields } from './rules.js';
import { fakeFetch, kitValues, type Route } from './testing.js';

export type Exchange = { key: 'good' | 'bad'; method: string; url: string; body?: unknown; status: number;
  headers?: Record<string, string>; response: unknown };
export type Recording = { provider: string; synthetic: boolean; source: string; recordedAt: string; exchanges: Exchange[];
  auth?: 'key' | 'token' | 'access token'; operation?: string };

export type KitScenario<C, I> = {
  provider: string;
  operation: unknown extends C ? string : keyof C & string;
  standIn?: string;
  client(input: { apiKey: string; fetch: typeof fetch }): C;
  identify(client: C): Promise<unknown>;
  page(client: C, input: { since?: string | undefined; cursor?: string | undefined }): Promise<Page<I>>;
  id(item: I): string;
  changedAt(item: I): string;
  since: string;
  retriesRateLimit: boolean;
};

export async function findScenario(name: string): Promise<KitScenario<unknown, unknown> | undefined> {
  const [id] = name.split('.');
  if (!id || !/^[a-z][a-z0-9]*$/u.test(id)) return;
  const file = `src/${id}/scenario.test-support.ts`;
  if (!existsSync(file)) return;
  const scenarios = await import(pathToFileURL(file).href) as Record<string, unknown>;
  return Object.values(scenarios).find((value): value is KitScenario<unknown, unknown> =>
    typeof value === 'object' && value !== null && 'provider' in value && value.provider === name
      && 'page' in value && typeof value.page === 'function');
}

export async function catalogueEntries(): Promise<[string, Entry][]> {
  const files = globSync('src/catalogue/*.ts').filter(file => !file.endsWith('.test.ts')).sort();
  return Promise.all(files.map(async file => {
    const id = basename(file, '.ts');
    const found = Object.values(await import(pathToFileURL(file).href) as Record<string, unknown>)
      .find(value => typeof value === 'object' && value !== null && 'id' in value && value.id === id);
    if (!found) throw new Error(`${file} exports no entry whose id is ${id}`);
    return [id, found as Entry];
  }));
}

export function catalogueRecordings(): (Recording & { file: string })[] {
  return globSync('src/catalogue/*.recording.json').sort().map(file => {
    const json = JSON.parse(readFileSync(file, 'utf8')) as Omit<Recording, 'synthetic'> & { synthetic?: unknown };
    return { ...json, file: basename(file), synthetic: json.synthetic !== false };
  });
}

export const GOOD_KEY = 'kit-good-key';
export const BAD_KEY = 'kit-bad-key';

export function recordedSignIn(entry: Entry): Entry {
  const { kind } = entry.auth.find(auth => auth.kind !== 'oauth2') ?? entry.auth[0];
  return signInWith(entry, kind);
}

export function signIn(entry: Entry, key: string, fetch: typeof globalThis.fetch, values = kitValues(entry), appKey = 'kit-app-key') {
  if (entry.auth[0].kind === 'oauth2') return identifyAccount(entry, { token: key, fetch, values, clientId: 'kit-client', appKey });
  const secret = secretFields(entry)[0]?.name ?? '';
  return finishConnect(entry, { secret: { [secret]: key }, values, fetch, appKey });
}

const requestBody = async (request: Request): Promise<unknown> => {
  const text = await request.text();
  return text === '' ? undefined : parseJson(text) ?? text;
};

export function replay(recording: Recording, key: Exchange['key']): typeof fetch {
  return async (input, init) => {
    const request = new Request(input, init);
    const body = await requestBody(request);
    const exchange = recording.exchanges.find(item => item.key === key && item.method === request.method
      && item.url === request.url && isDeepStrictEqual(item.body, body));
    if (!exchange) throw new Error(`${recording.provider} recording: no ${key}-key answer for ${request.method} ${request.url}`);
    return Response.json(exchange.response, { status: exchange.status, headers: exchange.headers ?? {} });
  };
}

export async function replayProblem(whole: Entry, recording: Recording): Promise<string | null> {
  const entry = recordedSignIn(whole);
  const sent = { good: 0, bad: 0 };
  const counted = (key: Exchange['key']): typeof fetch => (input, init) => { sent[key] += 1; return replay(recording, key)(input, init); };
  const held = (key: Exchange['key']) => recording.exchanges.filter(exchange => exchange.key === key).length;
  const good = await signIn(entry, GOOD_KEY, counted('good')).catch(() => undefined);
  if (good === undefined || (good.account === null) !== (entry.identify?.id === undefined) || sent.good > held('good')) {
    return 'the sign-in with the key';
  }
  const bad = await signIn(entry, BAD_KEY, counted('bad')).then(() => undefined, (error: unknown) => error);
  return bad instanceof ProviderHttpError && bad.code === 'rejected' && sent.bad <= held('bad') ? null : 'the bad key as rejected';
}

export function recordingAuth(entry: Entry) {
  const { kind } = recordedSignIn(entry).auth[0];
  return kind === 'oauth2' ? 'access token' : kind;
}

export async function replayEvidence(entry: Entry, recording: Recording & { file: string }) {
  if (recording.synthetic) return null;
  const { file, provider, source, recordedAt, auth, operation } = recording;
  const scenario = await findScenario(provider);
  if (file !== `${provider}.recording.json` || (scenario ? provider.split('.')[0] : provider) !== entry.id
    || !source.trim() || instantMs(`${recordedAt}T00:00:00Z`) === undefined
    || auth !== recordingAuth(entry) || operation !== (scenario?.operation ?? 'identity')) {
    throw new Error(`recording metadata mismatch: ${file}`);
  }
  if (scenario) {
    const client = scenario.client({ apiKey: GOOD_KEY, fetch: replay(recording, 'good') });
    await scenario.identify(client);
    const page = await scenario.page(client, {});
    if (page.items.length === 0 || page.skipped.length) throw new Error(`recording has no complete first page: ${file}`);
    await expect(scenario.identify(scenario.client({ apiKey: BAD_KEY, fetch: replay(recording, 'bad') }))).rejects.toMatchObject({ code: 'rejected' });
  } else {
    const problem = await replayProblem(entry, recording);
    if (problem) throw new Error(`recording refused: the file does not replay ${problem}`);
  }
  return { file, provider, source, recordedAt, auth, operation };
}

export function recorder(real: typeof fetch, key: Exchange['key'], waits: readonly string[] = []): { fetch: typeof fetch; exchanges: Exchange[] } {
  const exchanges: Exchange[] = [];
  return { exchanges, async fetch(input, init) {
    const request = new Request(input, init);
    const body = await requestBody(request.clone());
    const response = await real(request);
    const text = await response.clone().text();
    const headers = Object.fromEntries(['retry-after', 'content-type', 'link', ...waits].flatMap(name => {
      const value = response.headers.get(name);
      // Keep wait headers only when numeric or ISO 8601 so free text cannot enter fixtures.
      return value === null || (waits.includes(name) && !/^\d+(?:\.\d+)?$/u.test(value) && instantMs(value) === undefined) ? [] : [[name, value]];
    }));
    exchanges.push({ key, method: request.method, url: request.url, ...(body === undefined ? {} : { body }),
      status: response.status, headers, response: parseJson(text) ?? null });
    return response;
  } };
}

const waitsOf = ({ http }: Entry) => [http.retry?.wait, ...(http.rateLimit?.when ?? []).map(rule => rule.wait)]
  .filter(wait => wait !== undefined);
export const waitHeaders = (entry: Entry) => waitsOf(entry).flatMap(wait => ('header' in wait ? [wait.header].flat() : []));

export function answerReads(entry: Entry): { values: string[]; codes: string[] } {
  const { identify, errors, http } = entry;
  const [auth] = entry.auth;
  const detail = errors?.detail ?? [];
  const values = [...lookupNames(entry).filter(name => !name.startsWith('connection.')).map(name => name.replace(/^tokenAnswer\./u, '')),
    ...auth.kind === 'token' ? [auth.request.token ?? 'access_token', 'expires_in'] : [],
    ...waitsOf(entry).flatMap(wait => ('path' in wait ? [wait.path] : []))];
  const codes = [...[...identify?.rejectWhen ?? [], errors?.failed, ...(errors?.rules ?? []).map(rule => rule.when), ...http.rateLimit?.when ?? []]
    .flatMap(when => (when?.path === undefined ? [] : [when.path])), ...typeof detail === 'string' ? [detail] : detail];
  return { values, codes: codes.filter(path => !values.includes(path)) };
}

export function onlyRead(value: unknown, paths: readonly string[], codes: readonly string[] = [], prefix = ''): unknown {
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const whole = paths.filter(path => Object.hasOwn(record, path));
  const nested = new Map<string, string[]>();
  for (const path of paths) {
    const head = path.slice(0, path.indexOf('.'));
    if (!whole.includes(path) && path.includes('.') && Object.hasOwn(record, head)) nested.set(head, [...nested.get(head) ?? [], path.slice(head.length + 1)]);
  }
  const shell = (item: unknown) => (Array.isArray(item) ? [] : typeof item === 'object' && item !== null ? {} : item);
  const prose = (path: string, item: unknown) => typeof item === 'string' && codes.includes(prefix + path) && safeDetail(item) !== item;
  const kept: Record<string, unknown> = Object.fromEntries([...whole.flatMap((path): [string, unknown][] =>
    (prose(path, record[path]) ? [] : [[path, shell(record[path])]])),
    ...[...nested].flatMap(([head, rest]): [string, unknown][] => {
      const inner = onlyRead(record[head], rest, codes, `${prefix}${head}.`);
      return inner === undefined ? [] : [[head, inner]];
    })]);
  return Array.isArray(value) ? Object.assign([], kept) : kept;
}

export type Swap = [real: string, kit: string];
const SHORTEST_SWAP = 4;
const forms = (value: string) => [value, JSON.stringify(value).slice(1, -1), encodeURIComponent(value),
  new URLSearchParams({ v: value }).toString().slice(2)];
function swapped(value: unknown, text: (text: string) => string, whole: ReadonlyMap<string, string>): unknown {
  if (typeof value === 'string') return text(value);
  if (typeof value === 'number') return whole.get(String(value)) ?? value;
  if (typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) return value.map(item => swapped(item, text, whole));
  return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, swapped(item, text, whole)]));
}
const decoded = (text: string) => text.replaceAll('+', ' ').replace(/%([0-9a-f]{2})/giu, (_, hex: string) => String.fromCharCode(Number.parseInt(hex, 16)));
// Try all 4 byte alignments so embedded base64 runs (e.g. Basic/JWT) decode on their own boundary.
const unbased = (text: string) => (text.match(/[A-Za-z0-9+/_-]{6,}/gu) ?? [])
  .flatMap(run => [0, 1, 2, 3].map(at => Buffer.from(run.slice(at), 'base64').toString('utf8')));

export function scrub(exchanges: readonly Exchange[], swaps: { sent: readonly Swap[]; answered?: readonly Swap[] }): Exchange[] {
  const all = [...swaps.sent, ...swaps.answered ?? []];
  const short = all.find(([real]) => real.length < SHORTEST_SWAP);
  if (short) throw new Error(`recording refused: the value for ${short[1]} is under ${String(SHORTEST_SWAP)} characters, too short to swap safely`);
  // Swap to NUL markers before verifying so leak detection only exempts scrubbed spans.
  const marker = (at: number) => `\u0000${String(at)}\u0000`;
  const standIn = new Map<string, string>();
  all.forEach(([real], at) => { if (at < swaps.sent.length) for (const form of forms(real)) if (!standIn.has(form)) standIn.set(form, marker(at)); });
  const pattern = new RegExp([...standIn.keys()].sort((a, b) => b.length - a.length)
    .map(form => form.replace(/[.*+?^${}()|[\]\\/]/gu, '\\$&')).join('|') || '(?!)', 'gu');
  const inText = (text: string) => text.replace(pattern, form => standIn.get(form) ?? form);
  const whole = new Map(all.map(([real], at): [string, string] => [real, marker(at)]).reverse());
  const out = exchanges.map(({ response, ...exchange }) => ({ ...Object.fromEntries(Object.entries(exchange).map(([part, value]) =>
    [part, ['key', 'method', 'status'].includes(part) ? value : swapped(value, inText, whole)])),
  response: swapped(response, text => whole.get(text) ?? text, whole) }) as Exchange);
  out.forEach((exchange, at) => {
    for (const part of ['url', 'headers', 'body', 'response'] as const) {
      const written = JSON.stringify(exchange[part] ?? null);
      const seen = [written, decoded(written)].flatMap(text => [text, ...unbased(text)]).map(text => text.toLowerCase());
      const left = all.find(([real]) => forms(real).some(form => seen.some(text => text.includes(form.toLowerCase()))));
      if (left) throw new Error(`recording refused: the value for ${left[1]} is still in exchange ${String(at + 1)}'s ${part} after the swap`);
    }
  });
  return out.map(exchange => swapped(exchange, text => text.replace(/\u0000(\d+)\u0000/gu, (_, at: string) => all[Number(at)]?.[1] ?? ''), new Map()) as Exchange);
}

export async function playScenario<C, I>(scenario: KitScenario<C, I>, fetchFor: (key: Exchange['key']) => typeof fetch,
  keys: { good: string; bad: string } = { good: GOOD_KEY, bad: BAD_KEY }): Promise<{ all: I[][]; changed: I[] }> {
  const client = scenario.client({ apiKey: keys.good, fetch: fetchFor('good') });
  await scenario.identify(client);
  const all: I[][] = [];
  for await (const page of paginate(cursor => scenario.page(client, { cursor }))) all.push(page.items);
  const changed: I[] = [];
  for await (const page of paginate(cursor => scenario.page(client, { since: scenario.since, cursor }))) changed.push(...page.items);
  await scenario.identify(scenario.client({ apiKey: keys.bad, fetch: fetchFor('bad') })).catch(() => undefined);
  return { all, changed };
}

function rateLimitedOnce(fetchImpl: typeof fetch): typeof fetch {
  let limited = false;
  return (input, init) => {
    if (limited) return fetchImpl(input, init);
    limited = true;
    return Promise.resolve(Response.json({ message: 'Too many requests' }, { status: 429, headers: { 'retry-after': '0.001' } }));
  };
}

type Transports = { recording: Recording; fake: Route[] };

const sourcesOf = ({ recording, fake }: Transports): [string, (key: Exchange['key']) => typeof fetch][] => [
  [`recording${recording.synthetic ? ' (synthetic)' : ''}`, key => replay(recording, key)],
  ['fake', () => fakeFetch(fake).fetch],
];

export function providerKit<C, I>(scenario: KitScenario<C, I>, transports: Transports): void {
  describe.each(sourcesOf(transports))(`${scenario.provider} kit on its %s`, (_name, fetchFor) => {
    const client = (key: Exchange['key'], wrap: (fetchImpl: typeof fetch) => typeof fetch = f => f) =>
      scenario.client({ apiKey: key === 'good' ? GOOD_KEY : BAD_KEY, fetch: wrap(fetchFor(key)) });

    test('signs in with a key', async () => {
      await expect(scenario.identify(client('good'))).resolves.toBeDefined();
    });

    test('refuses a bad key as rejected', async () => {
      await expect(scenario.identify(client('bad'))).rejects.toMatchObject({ code: 'rejected' });
    });

    test('reads the first page', async () => {
      const page = await scenario.page(client('good'), {});
      expect(page.items.length).toBeGreaterThan(0);
      expect(page.skipped).toEqual([]);
    });

    test('pages to the end, every item once', async () => {
      const { all } = await playScenario(scenario, fetchFor);
      const ids = all.flat().map(item => scenario.id(item));
      expect(all.length).toBeGreaterThan(1);
      expect(new Set(ids).size).toBe(ids.length);
    });

    test('reads only what changed since a time', async () => {
      const { all, changed } = await playScenario(scenario, fetchFor);
      const since = Date.parse(scenario.since);
      expect(changed.length).toBeGreaterThan(0);
      expect(changed.length).toBeLessThan(all.flat().length);
      for (const item of changed) expect(Date.parse(scenario.changedAt(item))).toBeGreaterThanOrEqual(since);
    });

    test(scenario.retriesRateLimit ? 'waits out a 429, then reads' : 'reports a 429 as rate_limited', async () => {
      const read = scenario.page(client('good', rateLimitedOnce), {});
      if (scenario.retriesRateLimit) await expect(read).resolves.toMatchObject({ skipped: [] });
      else await expect(read).rejects.toMatchObject({ code: 'rate_limited' } satisfies Partial<ProviderHttpError>);
    });
  });
}

type Lookup = { found: unknown; credits: number | null };

export type LookupScenario<C> = {
  provider: string;
  client(input: { apiKey: string; fetch: typeof fetch }): C;
  identify(client: C): Promise<unknown>;
  person(client: C, known: boolean): Promise<Lookup>;
  company(client: C): Promise<Lookup>;
  noMatchCredits: number | null;
  retriesRateLimit: boolean;
};

export function lookupKit<C>(scenario: LookupScenario<C>, transports: Transports): void {
  describe.each(sourcesOf(transports))(`${scenario.provider} lookup kit on its %s`, (_name, fetchFor) => {
    const client = (key: Exchange['key'], wrap: (fetchImpl: typeof fetch) => typeof fetch = f => f) =>
      scenario.client({ apiKey: key === 'good' ? GOOD_KEY : BAD_KEY, fetch: wrap(fetchFor(key)) });

    test('proves a key', async () => {
      await expect(scenario.identify(client('good'))).resolves.toBeDefined();
    });

    test('refuses a bad key as rejected', async () => {
      await expect(scenario.identify(client('bad'))).rejects.toMatchObject({ code: 'rejected' });
    });

    test('finds a person it knows', async () => {
      expect((await scenario.person(client('good'), true)).found).not.toBeNull();
    });

    const spend = scenario.noMatchCredits === null ? 'its spend unreported' : `charging ${String(scenario.noMatchCredits)}`;
    test(`answers a person it does not know with null, not an error, ${spend}`, async () => {
      await expect(scenario.person(client('good'), false)).resolves.toEqual({ found: null, credits: scenario.noMatchCredits });
    });

    test('finds a company', async () => {
      expect((await scenario.company(client('good'))).found).not.toBeNull();
    });

    test(scenario.retriesRateLimit ? 'waits out a 429, then looks up' : 'reports a 429 as rate_limited', async () => {
      const lookup = scenario.person(client('good', rateLimitedOnce), true);
      if (scenario.retriesRateLimit) expect((await lookup).found).not.toBeNull();
      else await expect(lookup).rejects.toMatchObject({ code: 'rate_limited' } satisfies Partial<ProviderHttpError>);
    });
  });
}
