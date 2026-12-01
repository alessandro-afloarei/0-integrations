// The Redis adapter on a real server (INTEGRATIONS_TEST_REDIS_URL, CI's service): the keys contract, and the races over
// connections of their own. Every key is under a prefix of this run's own, so parallel workers and other runs never meet;
// what a test leaves expires by itself. First, the suite's own connection (e2e/support/redis.ts) against a scripted
// socket, which runs with or without a server.
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type AddressInfo, type Socket } from 'node:net';
import { afterAll, describe, expect, test } from 'vitest';
import { lockFrom } from '0-integrations/credentials';
import { redisKeys } from '0-integrations/redis';
import { checkKeys } from '0-integrations/testing';
import { openRedis, REDIS_URL } from './support/redis.js';

const sleep = (ms: number) => new Promise(resolve => { setTimeout(resolve, ms); });
const failed = (reply: Promise<unknown>) => reply.then(() => 'answered', (error: unknown) => (error as Error).message);

// A scripted server on loopback, and the suite's connection to it.
async function scripted(onConnect: (socket: Socket) => void) {
  const server = createServer(onConnect);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, redis: openRedis(`redis://127.0.0.1:${String((server.address() as AddressInfo).port)}`) };
}

test("the suite's connection sends bulk strings and reads every reply the adapter can get, split across reads", async () => {
  const received: Buffer[] = [];
  // A simple string, a bulk string whose two-byte letter and line end fall in separate reads, a nil, an error.
  const letter = Buffer.from('é');
  const replies = [['+OK\r\n'], ['$4\r\nh', letter.subarray(0, 1), Buffer.concat([letter.subarray(1), Buffer.from('y\r')]), '\n'],
    ['$-1\r\n'], ['-ERR wrong\r', '\n']];
  const { server, redis } = await scripted(socket => {
    socket.on('data', chunk => {
      received.push(chunk);
      void (async () => { for (const part of replies.shift() ?? []) { socket.write(part); await sleep(5); } })();
    });
  });
  const answers = [];
  for (let at = 0; at < 3; at += 1) answers.push(await redis.command(['ECHO', 'ké']));
  expect([answers, await failed(redis.command(['ECHO', 'ké']))]).toEqual([['OK', 'héy', null], 'ERR wrong']);
  expect(Buffer.concat(received).toString()).toBe('*2\r\n$4\r\nECHO\r\n$3\r\nké\r\n'.repeat(4));
  await redis.close();
  server.close();
});

test("the suite's connection rejects a command waiting when the server closes, cleanly or halfway through a reply", async () => {
  for (const last of ['', '$10\r\nhel']) {
    const { server, redis } = await scripted(socket => { socket.on('data', () => { socket.end(last); }); });
    expect([await failed(redis.command(['GET', 'k'])), await failed(redis.command(['GET', 'k']))])
      .toEqual(['redis connection closed', 'redis connection closed']);
    server.close();
  }
});

test("the suite's connection rejects a command after a refused connect with the refusal", async () => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  server.close();
  await once(server, 'close');
  const redis = openRedis(`redis://127.0.0.1:${String(port)}`);
  await redis.close(); // ends once the refused socket has closed
  expect(await failed(redis.command(['PING']))).toMatch(/^connect ECONNREFUSED /u);
});

describe('the Redis adapter on a real server', () => {
  if (REDIS_URL === '') {
    test.skip('is not run: INTEGRATIONS_TEST_REDIS_URL is not set, so the run has no Redis');
    return;
  }
  const connections = [openRedis(REDIS_URL), openRedis(REDIS_URL)] as const;
  afterAll(() => Promise.all(connections.map(redis => redis.close())));
  const prefix = `e2e:${randomUUID()}:`;
  const [a, b] = connections.map(redis => redisKeys(redis.command, prefix)) as [ReturnType<typeof redisKeys>, ReturnType<typeof redisKeys>];

  test('the keys keep the keys contract, the lock included', async () => {
    await checkKeys(a);
  });

  test('of two adds of one key on two connections at once, exactly one is kept', async () => {
    const key = `race:${randomUUID()}`;
    const kept = await Promise.all([a.add(key, 'a', 60), b.add(key, 'b', 60)]);
    expect([kept.filter(Boolean).length, await a.take(key)]).toEqual([1, kept[0] ? 'a' : 'b']);
  });

  test('an add of a key that just expired is kept, on another connection', async () => {
    const key = `old:${randomUUID()}`;
    expect(await a.add(key, 'old', 1)).toBe(true);
    await sleep(1_100);
    expect([await b.add(key, 'new', 60), await a.take(key)]).toEqual([true, 'new']);
  });

  test('a take with another value deletes nothing, on another connection', async () => {
    const key = `value:${randomUUID()}`;
    await a.add(key, 'value', 60);
    expect([await b.take(key, 'other'), await b.take(key, ''), await a.take(key)]).toEqual([null, null, 'value']);
  });

  test('a lock held on one connection is busy on another, and free there once released', async () => {
    const name = `lock:${randomUUID()}`;
    const [first, second] = [lockFrom(a), lockFrom(b)];
    let entered = () => {};
    const inside = new Promise<void>(resolve => { entered = resolve; });
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    const holding = first(name, 60, async () => { entered(); await held; return 'first'; });
    await inside;
    const busy = await second(name, 60, () => Promise.resolve('second'));
    release();
    expect([busy, await holding, await second(name, 60, () => Promise.resolve('second'))]).toEqual(['busy', 'first', 'second']);
  });

  test("a holder whose lease lapsed and was taken over on another connection does not release the new holder's", async () => {
    const name = `lease:${randomUUID()}`;
    const [first, second] = [lockFrom(a), lockFrom(b)];
    let release = () => {};
    const held = new Promise<void>(resolve => { release = resolve; });
    let taking: Promise<unknown> = Promise.resolve();
    const lapsed = await first(name, 1, async () => {
      await sleep(1_100);
      let entered = () => {};
      const inside = new Promise<string>(resolve => { entered = () => { resolve('in'); }; });
      taking = second(name, 60, async () => { entered(); await held; return 'second'; });
      return Promise.race([inside, taking]);
    });
    expect([lapsed, await first(name, 60, () => Promise.resolve('third'))]).toEqual(['in', 'busy']);
    release();
    expect(await taking).toBe('second');
  });
});
