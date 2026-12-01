import type { Keys } from './credentials.js';

/** The app's own Redis client as one function: a command and its arguments, answering the server's reply. With
 * `ioredis`, `args => redis.call(...args)`; with `redis` (node-redis), `args => client.sendCommand(args)`. */
export type Command = (args: [command: string, ...args: string[]]) => Promise<unknown>;

// One script, so nothing runs between the read and the delete: the key's value, deleted, when no value is given or the
// kept one equals it. It ends without a return for "absent", a nil to RESP2 and RESP3 clients alike (a Lua false would
// reach a RESP3 client as a boolean).
const TAKE = "local v = redis.call('GET', KEYS[1]) if v and (ARGV[1] == nil or v == ARGV[1]) then redis.call('DEL', KEYS[1]) return v end";

/** `Keys` on Redis, through the app's own client, judged by the server's clock: each method one command on one key,
 * every key under `prefix`. `lockFrom(redisKeys(command))` is the refresh lock. */
export function redisKeys(command: Command, prefix = 'integrations:'): Keys {
  // A reply of another type (a buffer, a number) is a client set up otherwise: thrown, never read as absent or taken.
  const unexpected = () => new Error('redis_reply_unexpected');
  return {
    async add(key, value, ttlSeconds) {
      const reply = await command(['SET', prefix + key, value, 'NX', 'EX', String(ttlSeconds)]);
      if (reply !== 'OK' && reply !== null) throw unexpected();
      return reply === 'OK';
    },
    async take(key, value) {
      const reply = await command(['EVAL', TAKE, '1', prefix + key, ...(value === undefined ? [] : [value])]);
      if (typeof reply !== 'string' && reply !== null) throw unexpected();
      return reply;
    },
  };
}
