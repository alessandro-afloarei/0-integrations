import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { defineProvider } from './catalogue.js';
import { client } from './client.js';
import { lockFrom, type Keys } from './credentials.js';
import { sync } from './sync.js';
import { fakeFetch, fakeProvider, memoryKeys } from './testing.js';

const BASE = 'https://api.tasks.test/v1';
const tasks = defineProvider({
  id: 'tasks', name: 'Tasks', auth: [{ kind: 'key' }], http: { baseUrl: BASE, retry: {} },
  paging: { cursor: { kind: 'cursor', next: 'next', send: { query: 'cursor' } } },
  operations: {
    'issues.list': { path: '/teams/{teamId}/issues', paging: 'cursor', records: 'items',
      params: { teamId: { in: 'path', type: 'string', required: true } }, result: { items: [{ id: 'string' }], 'next?': 'string' } },
  },
});
/** Three pages, by the cursor each is asked for with. */
const PAGES: Record<string, unknown> = { '': { items: [{ id: 'a1' }, { id: 'a2' }, { title: 'no id' }], next: 'c2' },
  c2: { items: [{ id: 'b1' }, { id: 7 }], next: 'c3' }, c3: { items: [{ id: 'c1' }] } };
const T0 = Date.UTC(2026, 0, 1);
const MINUTE = 60_000;

/** A provider answering each page by its cursor (or as `answer` does, when it answers), and a client of it; each
 * request's cursor in `asked`. */
function provider(answer: (cursor: string) => Response | undefined = () => undefined) {
  const asked: string[] = [];
  const fake = fakeFetch([{ url: /https:/, respond: request => {
    const cursor = new URL(request.url).searchParams.get('cursor') ?? '';
    asked.push(cursor);
    return answer(cursor) ?? Response.json(PAGES[cursor]);
  } }]);
  return { asked, api: client(tasks, { token: 'k', fetch: fake.fetch }) };
}
/** Every page of an unbroken walk, as JSON. */
async function unbroken() {
  const pages: unknown[] = [];
  for await (const page of provider().api.walk('issues.list', { teamId: 'T' })) pages.push(JSON.parse(JSON.stringify(page)));
  return pages as { records: { id: string }[]; skipped: unknown[]; next: unknown }[];
}
/** What an app saves of each page: its records and its `next`. */
const kept = (pages: { records: { id: string }[]; next: unknown }[]) => pages.map(({ records, next }) => ({ records, next }));
/** A run's input over `api`, on `keys`, each page's records and `next` saved in one write, as an app does. */
function runOf(api: ReturnType<typeof provider>['api'], keys: Keys, saved: { records: { id: string }[]; next: unknown }[]) {
  return { client: api, operation: 'issues.list' as const, args: { teamId: 'T' }, lock: lockFrom(keys), key: 'c1:issues', until: T0 + 10 * MINUTE,
    onPage: async ({ records, next }: { records: { id: string }[]; next: unknown }) => { await Promise.resolve(); saved.push(JSON.parse(JSON.stringify({ records, next })) as { records: { id: string }[]; next: unknown }); } };
}
/** Whether another holder can take `key`'s lease now (and then gives it back). */
const free = async (keys: Keys) => (await lockFrom(keys)('c1:issues', 1, () => Promise.resolve('taken'))) === 'taken';

// Time passes on both clocks (`advanceTimersByTime`); `setSystemTime` moves only the wall clock, as a corrected one does.
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date', 'performance'] }); vi.setSystemTime(T0); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

test('onPage gets each page as walk yields it, the next page asked for only once onPage returned; the end is done', async () => {
  const { asked, api } = provider();
  const pages: unknown[] = [];
  const result = await sync({ client: api, operation: 'issues.list', args: { teamId: 'T' }, from: null, lock: lockFrom(memoryKeys()), key: 'c1:issues',
    until: T0 + 10 * MINUTE, onPage: async page => {
      const before = asked.length;
      await new Promise(resolve => { setTimeout(resolve, 5); });
      expect(asked.length).toBe(before); // nothing asked for while the page is handled
      pages.push(JSON.parse(JSON.stringify(page)));
    } });
  expect(result).toEqual({ next: null, done: true });
  expect(pages).toEqual(await unbroken());
  expect(asked).toEqual(['', 'c2', 'c3']);
});

test('a deadline already past reads nothing: the value to continue from is the one given', async () => {
  const [first] = await unbroken();
  for (const from of [null, first?.next as { page: string }]) {
    const { asked, api } = provider();
    const saved: { records: { id: string }[]; next: unknown }[] = [];
    expect(await sync({ ...runOf(api, memoryKeys(), saved), from, until: T0 })).toEqual({ next: from, done: false });
    expect([asked, saved]).toEqual([[], []]);
  }
});

test('a deadline that falls between pages stops before the next: the value is the last page handed over, and a run from it reads the rest', async () => {
  const keys = memoryKeys();
  // The first page takes 11 minutes: the deadline, 10 minutes on, passes while it is read.
  const { asked, api } = provider(cursor => { if (cursor === '') vi.advanceTimersByTime(11 * MINUTE); return undefined; });
  const saved: { records: { id: string }[]; next: unknown }[] = [];
  const stopped = await sync({ ...runOf(api, keys, saved), from: null });
  const pages = await unbroken();
  expect(stopped).toEqual({ next: pages[0]?.next, done: false });
  expect([asked, saved]).toEqual([[''], kept(pages.slice(0, 1))]);
  expect(await free(keys)).toBe(true);
  const again = provider();
  const ended = await sync({ ...runOf(again.api, keys, saved), from: stopped === 'busy' ? null : stopped.next, until: T0 + 20 * MINUTE });
  expect(ended).toEqual({ next: null, done: true });
  expect([again.asked, saved]).toEqual([['c2', 'c3'], kept(pages)]);
});

/** `tasks` with its list bounded by the provider's record of each change, in `since`. */
const changed = defineProvider({ ...tasks, operations: { 'issues.list': { ...tasks.operations['issues.list'],
  params: { ...tasks.operations['issues.list'].params, since: { in: 'query', type: 'string' } }, since: { param: 'since' } } } });

test('on a `since` list the end is done with the next pass\'s start, even past the deadline; a stop mid-pass keeps the pass\'s bound and start', async () => {
  const asked: (string | null)[] = [];
  let slow = 'c2'; // the page that takes 11 minutes
  const fake = fakeFetch([{ url: /https:/, respond: request => {
    const { searchParams } = new URL(request.url);
    asked.push(searchParams.get('since'));
    if ((searchParams.get('cursor') ?? '') === slow) vi.advanceTimersByTime(11 * MINUTE);
    return Response.json({ '': { items: [{ id: 'a1' }], next: 'c2' }, c2: { items: [{ id: 'b1' }] } }[searchParams.get('cursor') ?? ''],
      { headers: { date: new Date(Date.now()).toUTCString() } });
  } }]);
  const api = client(changed, { token: 'k', fetch: fake.fetch });
  const run = { client: api, operation: 'issues.list' as const, args: { teamId: 'T' }, lock: lockFrom(memoryKeys()), key: 'c1:issues', onPage: () => Promise.resolve() };
  // The deadline passes while the last page is read: the pass has still ended, and the next starts at this one's start.
  const ended = await sync({ ...run, from: null, until: T0 + 10 * MINUTE });
  const call = expect.stringMatching(/^[\da-f]{16}$/u) as string;
  expect(ended).toEqual({ next: { page: null, call, since: '2025-12-31T23:59:59Z' }, done: true });
  // The deadline passes on the next pass's first page: not done, its value carries its bound and its own start.
  slow = '';
  const stopped = await sync({ ...run, from: ended === 'busy' ? null : ended.next, until: Date.now() + 10 * MINUTE });
  expect(stopped).toEqual({ next: { page: 'c2', call, since: '2025-12-31T23:59:59Z', started: '2026-01-01T00:10:59Z' }, done: false });
  expect(asked).toEqual([null, null, '2025-12-31T23:59:59Z']);
});

test('the derived fake reads a `since` list through `sync` to its end, and a second pass sends the first one\'s bound on every page', async () => {
  const fake = fakeFetch(fakeProvider(changed, { key: 'k' }));
  // The provider's clock, which the derived fake leaves out, on each answer.
  const dated: typeof fetch = async (input, init) => {
    const answer = await fake.fetch(input, init);
    answer.headers.set('date', new Date(Date.now()).toUTCString());
    return answer;
  };
  const api = client(changed, { token: 'k', fetch: dated });
  const run = { client: api, operation: 'issues.list' as const, args: { teamId: 'T' }, lock: lockFrom(memoryKeys()), key: 'c1:issues', onPage: () => Promise.resolve() };
  vi.setSystemTime(T0 + 1234);
  const first = await sync({ ...run, from: null, until: T0 + 10 * MINUTE });
  expect(first).toEqual({ next: { page: null, call: expect.stringMatching(/^[\da-f]{16}$/u) as string, since: '2026-01-01T00:00:00Z' }, done: true });
  const before = fake.calls.length;
  const second = await sync({ ...run, from: first === 'busy' ? null : first.next, until: T0 + 10 * MINUTE });
  const sent = fake.calls.slice(before).map(asked => new URL(asked.url).searchParams.get('since'));
  expect([second, sent]).toEqual([first, ['2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z']]);
});

test('a deadline is read on a clock that never goes back: a wall clock set back mid-run does not stretch the run', async () => {
  // The first page takes 11 minutes, and meanwhile the wall clock is corrected back to where the run began.
  const { asked, api } = provider(cursor => { if (cursor === '') { vi.advanceTimersByTime(11 * MINUTE); vi.setSystemTime(T0); } return undefined; });
  const saved: { records: { id: string }[]; next: unknown }[] = [];
  expect(await sync({ ...runOf(api, memoryKeys(), saved), from: null })).toEqual({ next: (await unbroken())[0]?.next, done: false });
  expect(asked).toEqual(['']);
});

test('a thrown onPage stops the run with its own error, the lease released; a run from the value saved ends with every record', async () => {
  const keys = memoryKeys();
  const { asked, api } = provider();
  const crash = new Error('database down');
  const saved: { records: { id: string }[]; next: unknown }[] = [];
  const run = runOf(api, keys, saved);
  const failing = { ...run, onPage: async (page: { records: { id: string }[]; next: unknown }) => {
    if (saved.length === 1) throw crash; // page 2 is never saved
    await run.onPage(page);
  } };
  await expect(sync({ ...failing, from: null })).rejects.toBe(crash);
  expect(asked).toEqual(['', 'c2']);
  expect(await free(keys)).toBe(true);
  const again = provider();
  expect(await sync({ ...runOf(again.api, keys, saved), from: saved.at(-1)?.next as { page: string } })).toEqual({ next: null, done: true });
  expect(again.asked).toEqual(['c2', 'c3']);
  const pages = await unbroken();
  expect(new Set(saved.flatMap(page => page.records.map(record => record.id)))).toEqual(new Set(pages.flatMap(page => page.records.map(record => record.id))));
  expect(saved).toEqual(kept(pages));
});

test("a run while another holds the key is 'busy', never a throw, and reads nothing; of two at once, one is", async () => {
  const keys = memoryKeys();
  const { asked, api } = provider();
  const saved: { records: { id: string }[]; next: unknown }[] = [];
  let release: () => void = () => undefined;
  const held = lockFrom(keys)('c1:issues', 60, () => new Promise<void>(resolve => { release = resolve; }));
  expect(await sync({ ...runOf(api, keys, saved), from: null })).toBe('busy');
  expect([asked, saved]).toEqual([[], []]);
  release();
  await held;
  const both = await Promise.all([sync({ ...runOf(api, keys, saved), from: null }), sync({ ...runOf(api, keys, saved), from: null })]);
  expect(both.filter(result => result === 'busy')).toHaveLength(1);
  expect(asked).toEqual(['', 'c2', 'c3']);
});

test.each([
  ['the end', () => undefined, { next: null, done: true }],
  ['a deadline stop', (cursor: string) => { if (cursor === 'c2') vi.advanceTimersByTime(11 * MINUTE); return undefined; }, { done: false }],
  ['a provider error', (cursor: string) => (cursor === 'c2' ? Response.json({ error: 'boom' }, { status: 400 }) : undefined), 'request_failed'],
])('the lease is released after %s', async (_name, answer, outcome) => {
  const keys = memoryKeys();
  const run = sync({ ...runOf(provider(answer).api, keys, []), from: null });
  if (typeof outcome === 'string') await expect(run).rejects.toMatchObject({ code: outcome });
  else expect(await run).toMatchObject(outcome);
  expect(await free(keys)).toBe(true);
});

test('the lease outlives until by one page request and one save, computed from until, never chosen by the app', async () => {
  const keys = memoryKeys();
  const ttls: number[] = [];
  const watched: Keys = { add: (key, value, ttl) => { ttls.push(ttl); return keys.add(key, value, ttl); }, take: (key, value) => keys.take(key, value) };
  const { api } = provider();
  const busy: unknown[] = [];
  const saved: { records: { id: string }[]; next: unknown }[] = [];
  const run = runOf(api, watched, saved);
  const until = T0 + 10 * MINUTE + 1;
  await sync({ ...run, from: null, until, onPage: async page => {
    // A page that ends 3 min 59 s after the deadline still holds the lease.
    vi.advanceTimersByTime(until + 239_000 - Date.now());
    busy.push(await sync({ ...runOf(provider().api, keys, []), from: null }));
    await run.onPage(page);
  } });
  expect(ttls).toEqual([601 + 240]);
  expect(busy).toEqual(['busy']);
});

test.each([
  ['a 429 asking for one second', () => new Response(null, { status: 429, headers: { 'retry-after': '1' } })],
  ['a 503', () => new Response(null, { status: 503 })],
  ['a network failure', () => { throw new TypeError('fetch failed'); }],
])('%s once is waited through or retried inside one run, as a plain walk does', async (_name, fail) => {
  vi.spyOn(Math, 'random').mockReturnValue(0); // no backoff to wait
  const failOnce = () => { let failed = false; return (cursor: string) => { if (cursor !== 'c2' || failed) return undefined; failed = true; return fail(); }; };
  const plain = provider(failOnce());
  for await (const page of plain.api.walk('issues.list', { teamId: 'T' })) expect(page.records.length).toBeGreaterThan(0);
  const { asked, api } = provider(failOnce());
  const saved: { records: { id: string }[]; next: unknown }[] = [];
  expect(await sync({ ...runOf(api, memoryKeys(), saved), from: null })).toEqual({ next: null, done: true });
  expect([asked, saved]).toEqual([plain.asked, kept(await unbroken())]);
  expect(asked).toEqual(['', 'c2', 'c2', 'c3']);
});

test("a rate limit past the engine's wait reaches the app with its wait; the value saved is the last page's", async () => {
  const keys = memoryKeys();
  const { api } = provider(cursor => (cursor === 'c2' ? new Response(null, { status: 429, headers: { 'retry-after': '120' } }) : undefined));
  const saved: { records: { id: string }[]; next: unknown }[] = [];
  await expect(sync({ ...runOf(api, keys, saved), from: null })).rejects.toMatchObject({ code: 'rate_limited', retryAfterMs: 120_000 });
  expect(saved).toEqual(kept((await unbroken()).slice(0, 1)));
  expect(await free(keys)).toBe(true);
});

test.each([
  ['no number', Number.NaN],
  ['no end', Number.POSITIVE_INFINITY],
  ['a lease past what Postgres keeps (2,147,483,647 s)', T0 + (2_147_483_647 - 240 + 1) * 1000],
  ['Number.MAX_SAFE_INTEGER', Number.MAX_SAFE_INTEGER],
])('an until that is %s is refused before the lease is taken, nothing read', async (_name, until) => {
  const { asked, api } = provider();
  const ttls: number[] = [];
  const keys: Keys = { add: (_key, _value, ttl) => { ttls.push(ttl); return Promise.resolve(true); }, take: () => Promise.resolve(null) };
  await expect(sync({ ...runOf(api, keys, []), from: null, until })).rejects.toEqual(new TypeError('until_invalid'));
  expect([asked, ttls]).toEqual([[], []]);
});

test.each([
  ['a fraction of a millisecond', T0 + 10 * MINUTE + 0.5, 601 + 240],
  ['the furthest a lease reaches', T0 + (2_147_483_647 - 240) * 1000, 2_147_483_647],
])('an until %s ahead reads the list, its lease a whole number of seconds', async (_name, until, ttl) => {
  const keys = memoryKeys();
  const ttls: number[] = [];
  const watched: Keys = { add: (key, value, seconds) => { ttls.push(seconds); return keys.add(key, value, seconds); }, take: (key, value) => keys.take(key, value) };
  expect(await sync({ ...runOf(provider().api, watched, []), from: null, until })).toEqual({ next: null, done: true });
  expect(ttls).toEqual([ttl]);
});
