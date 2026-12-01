import { expect, test } from 'vitest';
import { redisKeys, type Command } from './redis.js';

// The adapter against a scripted client: the exact commands it sends and how it reads each reply. This pins the wire and
// proves nothing about Redis itself (that the script compares and deletes in one step, that the server keeps the expiry):
// the e2e suite runs the contract and the races against a real server.
const TAKE = "local v = redis.call('GET', KEYS[1]) if v and (ARGV[1] == nil or v == ARGV[1]) then redis.call('DEL', KEYS[1]) return v end";

/** A client answering `replies` in turn, keeping each command it was sent. */
function scripted(...replies: unknown[]) {
  const sent: string[][] = [];
  const command: Command = args => {
    sent.push(args);
    return Promise.resolve(replies.shift());
  };
  return { sent, command };
}

test('an add is one SET of the prefixed key, only if absent, its expiry in seconds: OK is kept, nil is not', async () => {
  const { sent, command } = scripted('OK', null);
  const keys = redisKeys(command);
  expect([await keys.add('lock:a', 'token', 60), await keys.add('lock:a', 'other', 1)]).toEqual([true, false]);
  expect(sent).toEqual([['SET', 'integrations:lock:a', 'token', 'NX', 'EX', '60'], ['SET', 'integrations:lock:a', 'other', 'NX', 'EX', '1']]);
});

test('a take is one script on the prefixed key, with the value only when one is given, answering the bulk string or nil', async () => {
  const { sent, command } = scripted('token', null, '', null);
  const keys = redisKeys(command);
  expect([await keys.take('lock:a', 'token'), await keys.take('lock:a'), await keys.take('webhook:x', ''), await keys.take('connect:s')])
    .toEqual(['token', null, '', null]);
  expect(sent).toEqual([['EVAL', TAKE, '1', 'integrations:lock:a', 'token'], ['EVAL', TAKE, '1', 'integrations:lock:a'],
    ['EVAL', TAKE, '1', 'integrations:webhook:x', ''], ['EVAL', TAKE, '1', 'integrations:connect:s']]);
});

test('a prefix of the caller\'s own is sent on every key', async () => {
  const { sent, command } = scripted('OK', 'v');
  const keys = redisKeys(command, 'app:7:');
  await keys.add('k', 'v', 5);
  await keys.take('k', 'v');
  expect(sent.map(args => args.find(arg => arg.endsWith(':k')))).toEqual(['app:7:k', 'app:7:k']);
});

test('the bounds go whole: a 512-character key, an 8 KiB value, a 1-second and a large expiry', async () => {
  const { sent, command } = scripted('OK', 'OK', 'v'.repeat(8192));
  const keys = redisKeys(command);
  const key = `k${'é'.repeat(510)}K`;
  await keys.add(key, 'v'.repeat(8192), 1);
  await keys.add(key, 'v', 2_147_483_648);
  expect(await keys.take(key)).toBe('v'.repeat(8192));
  expect(sent).toEqual([['SET', `integrations:${key}`, 'v'.repeat(8192), 'NX', 'EX', '1'],
    ['SET', `integrations:${key}`, 'v', 'NX', 'EX', '2147483648'], ['EVAL', TAKE, '1', `integrations:${key}`]]);
});

test('a reply of another type is thrown with a code naming no key or value, never read as absent', async () => {
  for (const reply of [Buffer.from('OK'), 1, 0, true, false, undefined, 'QUEUED', '']) {
    await expect(redisKeys(scripted(reply).command).add('secret-key', 'secret-value', 60)).rejects.toThrow(/^redis_reply_unexpected$/u);
  }
  for (const reply of [Buffer.from('token'), 1, 0, true, false, undefined, ['token']]) {
    await expect(redisKeys(scripted(reply).command).take('secret-key', 'secret-value')).rejects.toThrow(/^redis_reply_unexpected$/u);
  }
});

test("a client's own error is thrown as the client threw it", async () => {
  const failure = new Error('connection lost');
  const keys = redisKeys(() => Promise.reject(failure));
  await expect(keys.add('k', 'v', 1)).rejects.toBe(failure);
  await expect(keys.take('k')).rejects.toBe(failure);
});
