import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { accessToken, lockFrom, readSecret, type Keys, type WithLock } from './credentials.js';
import { GrantRevoked, RefreshBusy, SecretUnavailable } from './errors.js';
import type { Grant } from './oauth.js';
import { hubspot } from './catalogue/hubspot.js';
import { memoryLock, memoryStore, openLock } from './testing.js';
import { createVault } from './vault.js';

const fresh: Grant = { accessToken: 'fresh', refreshToken: 'next-refresh', expiresAt: '2026-10-24T13:00:00Z' };
const old: Grant = { accessToken: 'old', refreshToken: 'old-refresh', expiresAt: '2026-10-24T12:10:00Z' };

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-10-24T12:00:00Z')); });
afterEach(() => vi.useRealTimers());

async function setup(value: unknown = old, withLock: WithLock = memoryLock()) {
  const { connections: secrets, tenantKeys } = memoryStore();
  const vault = createVault({ tenantKeys,
    keys: { current: 1, writeFormat: 2, get: () => Promise.resolve(Buffer.alloc(32, 1)) } });
  await secrets.insert({ id: 'c1', tenantId: 't1', ownerId: 'o1', provider: hubspot.id, kind: 'oauth2', account: null, values: {},
    accountKey: null, sealed: await vault.seal('t1', 'c1', value) });
  const replace = secrets.replace.bind(secrets);
  /** Another writer's save of the grant, whatever the test made of `replace`. */
  const overwrite = async (grant: Grant) => replace('c1', await vault.seal('t1', 'c1', grant), (await secrets.read('c1'))?.version ?? 0);
  const refresh = vi.fn<(token: string) => Promise<Grant>>().mockResolvedValue(fresh);
  return { secrets, tenantKeys, vault, provider: hubspot, connectionId: 'c1', withLock, refresh, overwrite };
}

test('memoryLock answers busy to a second holder and frees the key after', async () => {
  const lock = memoryLock();
  let release = () => {};
  const hold = new Promise<string>(resolve => { release = () => { resolve('done'); }; });
  const first = lock('key', 30, () => hold);
  expect(await lock('key', 30, () => Promise.resolve('other'))).toBe('busy');
  expect(await lock('other-key', 30, () => Promise.resolve('other'))).toBe('other');
  release();
  expect(await first).toBe('done');
  expect(await lock('key', 30, () => Promise.resolve('next'))).toBe('next');
  await expect(lock('key', 30, () => Promise.reject(new Error('failure')))).rejects.toThrow('failure');
  expect(await lock('key', 30, () => Promise.resolve('freed'))).toBe('freed');
});

test('memoryLock\'s lease ends after its ttl, and the first holder\'s release leaves the next one\'s', async () => {
  const lock = memoryLock();
  let release = () => {};
  const first = lock('key', 30, () => new Promise<string>(resolve => { release = () => { resolve('first'); }; }));
  vi.advanceTimersByTime(29_999);
  expect(await lock('key', 30, () => Promise.resolve('second'))).toBe('busy');
  vi.advanceTimersByTime(1);
  expect(await lock('key', 30, async () => {
    release();
    return [await first, await lock('key', 30, () => Promise.resolve('third'))];
  })).toEqual(['first', 'busy']);
  expect(await lock('key', 30, () => Promise.resolve('freed'))).toBe('freed');
});

test('openLock lets both in', async () => {
  const lock = openLock();
  let release = () => {};
  const first = lock('key', 30, () => new Promise<string>(resolve => { release = () => { resolve('first'); }; }));
  expect(await lock('key', 30, () => Promise.resolve('second'))).toBe('second');
  release();
  expect(await first).toBe('first');
});

/** Keys over a Map, every call recorded; `fail` makes `add` throw. */
function recordedKeys(fail?: 'add') {
  const kept = new Map<string, string>();
  const calls: unknown[][] = [];
  const keys: Keys = {
    add(key, value, ttlSeconds) {
      calls.push(['add', key, value, ttlSeconds]);
      if (fail === 'add') return Promise.reject(new Error('add failed'));
      if (kept.has(key)) return Promise.resolve(false);
      kept.set(key, value);
      return Promise.resolve(true);
    },
    take(key, value) {
      calls.push(['take', key, value]);
      const found = kept.get(key);
      if (found === undefined || (value !== undefined && found !== value)) return Promise.resolve(null);
      kept.delete(key);
      return Promise.resolve(found);
    },
  };
  return { keys, kept, calls };
}

test('lockFrom leases lock:<key> under a token of its own and releases only that token', async () => {
  const { keys, kept, calls } = recordedKeys();
  const lock = lockFrom(keys);
  expect(await lock('k', 30, () => { expect([...kept.keys()]).toEqual(['lock:k']); return Promise.resolve('done'); })).toBe('done');
  expect(await lock('k', 30, () => Promise.resolve('again'))).toBe('again');
  expect(kept.size).toBe(0);
  const [first, second] = [calls.slice(0, 2), calls.slice(2)];
  for (const pair of [first, second]) {
    expect(pair).toEqual([['add', 'lock:k', expect.any(String), 30], ['take', 'lock:k', pair[0]?.[2]]]);
  }
  expect(first[0]?.[2]).not.toBe(second[0]?.[2]);
});

test('lockFrom answers busy while a live lease is there, its work not run', async () => {
  const { keys, kept } = recordedKeys();
  kept.set('lock:k', 'another holder');
  const work = vi.fn(() => Promise.resolve('ran'));
  expect(await lockFrom(keys)('k', 30, work)).toBe('busy');
  expect(work).not.toHaveBeenCalled();
  expect(kept.get('lock:k')).toBe('another holder');
});

test('lockFrom rethrows the work\'s error and releases the lease', async () => {
  const { keys, kept } = recordedKeys();
  await expect(lockFrom(keys)('k', 30, () => Promise.reject(new Error('work failed')))).rejects.toThrow('work failed');
  expect(kept.size).toBe(0);
});

const thenable = { then: (_: unknown, reject: (error: Error) => void) => { reject(new Error('take failed')); } };
test.each<[string, Keys['take']]>([
  ['throws at once', () => { throw new Error('take threw'); }],
  ['rejects', () => Promise.reject(new Error('take rejected'))],
  ['answers a thenable with no catch', () => thenable as unknown as Promise<null>],
])('a release that %s keeps the work\'s result and the work\'s own error', async (_name, take) => {
  const keys: Keys = { add: () => Promise.resolve(true), take };
  expect(await lockFrom(keys)('k', 30, () => Promise.resolve('done'))).toBe('done');
  const failure = new GrantRevoked();
  expect(await lockFrom(keys)('k', 30, () => Promise.reject(failure)).catch((error: unknown) => error)).toBe(failure);
});

test('an add that throws rejects with its error, the work not run', async () => {
  const work = vi.fn(() => Promise.resolve('ran'));
  await expect(lockFrom(recordedKeys('add').keys)('k', 30, work)).rejects.toThrow('add failed');
  expect(work).not.toHaveBeenCalled();
});

test('returns a stored token that is good for 15 more minutes', async () => {
  const input = await setup(fresh);
  expect(await accessToken(input)).toBe('fresh');
  expect(input.refresh).not.toHaveBeenCalled();
});

test('refreshes inside the margin, seals the new grant and moves the version', async () => {
  const calls: [string, number][] = [];
  const lock = memoryLock();
  const input = await setup(old, (key, ttl, work) => { calls.push([key, ttl]); return lock(key, ttl, work); });
  expect(await accessToken(input)).toBe('fresh');
  expect(input.refresh).toHaveBeenCalledExactlyOnceWith('old-refresh');
  expect(calls).toEqual([['hubspot:refresh:c1', 60]]);
  expect(await readSecret(input)).toEqual({ value: fresh, tenantId: 't1', version: 2 });
});

test.each<[string, Grant, string | typeof RefreshBusy]>([
  ['a still-valid token', old, 'old'],
  ['RefreshBusy once the token has expired', { ...old, expiresAt: '2026-10-24T11:59:00Z' }, RefreshBusy],
])('the refresh lease outlasts the token request: a caller while it waits gets %s, never a second refresh', async (_name, grant, second) => {
  const ttls: number[] = [];
  const lock = memoryLock();
  const input = { ...await setup(grant, (key, ttl, work) => { ttls.push(ttl); return lock(key, ttl, work); }),
    provider: { ...hubspot, http: { ...hubspot.http, timeoutMs: 120_000 } } };
  input.refresh.mockImplementation(() => new Promise(resolve => { setTimeout(() => { resolve(fresh); }, 119_000); }));
  const first = accessToken(input);
  await vi.advanceTimersByTimeAsync(31_000);
  const answer = accessToken(input).catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(88_000);
  expect(input.refresh).toHaveBeenCalledExactlyOnceWith('old-refresh');
  expect(ttls).toEqual([150, 150]);
  expect(await first).toBe('fresh');
  const got = await answer;
  if (typeof second === 'string') expect(got).toBe(second);
  else expect(got).toBeInstanceOf(second);
});

test('two callers at once make one refresh', async () => {
  const input = await setup();
  const results = await Promise.all([accessToken(input), accessToken(input)]);
  expect(input.refresh).toHaveBeenCalledTimes(1);
  expect(results.every(token => token === 'fresh' || token === 'old')).toBe(true);
  expect(results).toContain('fresh');
});

test('busy with an expired token is RefreshBusy', async () => {
  const input = await setup({ ...old, expiresAt: '2026-10-24T11:59:59Z' }, () => Promise.resolve('busy'));
  await expect(accessToken(input)).rejects.toBeInstanceOf(RefreshBusy);
  expect(input.refresh).not.toHaveBeenCalled();
});

test('a token the provider refused is spent', async () => {
  const input = await setup(fresh);
  input.refresh.mockResolvedValue({ ...fresh, accessToken: 'replacement' });
  expect(await accessToken({ ...input, rejected: 'fresh' })).toBe('replacement');
  expect(input.refresh).toHaveBeenCalledTimes(1);
  await expect(accessToken({ ...await setup(fresh, () => Promise.resolve('busy')), rejected: 'fresh' }))
    .rejects.toBeInstanceOf(RefreshBusy);
});

test("a lost compare-and-swap returns the winner's grant", async () => {
  const input = await setup();
  vi.spyOn(input.secrets, 'replace').mockImplementation(async () => {
    await input.overwrite({ ...fresh, accessToken: 'winner' });
    return false;
  });
  expect(await accessToken(input)).toBe('winner');
});

test('invalid_grant after another writer refreshed is not a revoked grant', async () => {
  const input = await setup();
  input.refresh.mockImplementation(async () => {
    await input.overwrite(fresh);
    throw new GrantRevoked();
  });
  expect(await accessToken(input)).toBe('fresh');
});

test('invalid_grant with the version unchanged is GrantRevoked', async () => {
  const input = await setup();
  const read = vi.spyOn(input.secrets, 'read');
  input.refresh.mockImplementation(() => {
    read.mockClear();
    return Promise.reject(new GrantRevoked());
  });
  let settled = false;
  const result = accessToken(input).catch((error: unknown) => { settled = true; return error; });
  await vi.advanceTimersByTimeAsync(0);
  expect(read).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(4999);
  expect(settled).toBe(false);
  await vi.advanceTimersByTimeAsync(1);
  expect(await result).toBeInstanceOf(GrantRevoked);
  expect(read).toHaveBeenCalledTimes(11);
});

test('a broken lock still keeps one grant', async () => {
  const input = await setup(old, openLock());
  let refused = () => {};
  const refusal = new Promise<void>(resolve => { refused = resolve; });
  const replace = input.secrets.replace.bind(input.secrets);
  vi.spyOn(input.secrets, 'replace').mockImplementation(async (...args) => {
    await refusal;
    await new Promise<void>(resolve => { setTimeout(resolve, 1000); });
    return replace(...args);
  });
  let spent = false;
  input.refresh.mockImplementation(token => {
    expect(token).toBe('old-refresh');
    if (spent) {
      refused();
      return Promise.reject(new GrantRevoked());
    }
    spent = true;
    return Promise.resolve(fresh);
  });
  const result = Promise.all([accessToken(input), accessToken(input)]).catch((error: unknown) => error);
  await vi.advanceTimersByTimeAsync(999);
  expect((await input.secrets.read('c1'))?.version).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  expect((await input.secrets.read('c1'))?.version).toBe(2);
  await vi.advanceTimersByTimeAsync(500);
  expect(await result).toEqual(['fresh', 'fresh']);
  expect(input.refresh).toHaveBeenCalledTimes(2);
  expect(await readSecret(input)).toEqual({ value: fresh, tenantId: 't1', version: 2 });
});

test('a grant without a refresh token is GrantRevoked', async () => {
  await expect(accessToken(await setup({ ...old, refreshToken: null }))).rejects.toBeInstanceOf(GrantRevoked);
});

test('an API key stored as the secret is SecretUnavailable', async () => {
  await expect(accessToken(await setup({ apiKey: 'key' }))).rejects.toBeInstanceOf(SecretUnavailable);
});

test('readSecret of a missing row is SecretUnavailable', async () => {
  const input = await setup();
  await expect(readSecret({ ...input, connectionId: 'missing' })).rejects.toBeInstanceOf(SecretUnavailable);
});

test('the revocation window uses a moved grant with margin zero or reports RefreshBusy', async () => {
  for (const expiresAt of ['2026-10-24T12:05:00Z', '2026-10-24T11:59:00Z']) {
    const input = await setup();
    input.refresh.mockRejectedValue(new GrantRevoked());
    const result = accessToken(input).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(0);
    await input.overwrite({ ...fresh, expiresAt });
    await vi.advanceTimersByTimeAsync(500);
    if (expiresAt === '2026-10-24T12:05:00Z') expect(await result).toBe('fresh');
    else expect(await result).toBeInstanceOf(RefreshBusy);
  }
});

test('a save that throws once is retried, so the refreshed grant is kept', async () => {
  const input = await setup();
  const replace = input.secrets.replace.bind(input.secrets);
  let failures = 1;
  const secrets = { read: input.secrets.read.bind(input.secrets),
    replace: (...args: Parameters<typeof replace>) => failures-- > 0 ? Promise.reject(new Error('db timeout')) : replace(...args) };
  expect(await accessToken({ ...input, secrets })).toBe('fresh');
  expect(input.refresh).toHaveBeenCalledOnce();
  expect((await readSecret(input)).value).toEqual(fresh);
});
