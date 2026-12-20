import type { Keys } from './credentials.js';

export type Command = (args: [command: string, ...args: string[]]) => Promise<unknown>;

// Ends without returning for absent so both RESP2 and RESP3 clients receive null.
const TAKE = "local v = redis.call('GET', KEYS[1]) if v and (ARGV[1] == nil or v == ARGV[1]) then redis.call('DEL', KEYS[1]) return v end";

export function redisKeys(command: Command, prefix = 'integrations:'): Keys & Required<Pick<Keys, 'get'>> {
  const unexpected = () => new Error('redis_reply_unexpected');
  const valueOf = (reply: unknown) => {
    if (typeof reply !== 'string' && reply !== null) throw unexpected();
    return reply;
  };
  return {
    async add(key, value, ttlSeconds) {
      if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1) throw new TypeError('ttl_invalid');
      const reply = await command(['SET', prefix + key, value, 'NX', 'EX', String(ttlSeconds)]);
      if (reply !== 'OK' && reply !== null) throw unexpected();
      return reply === 'OK';
    },
    get: key => command(['GET', prefix + key]).then(valueOf),
    take: (key, value) => command(['EVAL', TAKE, '1', prefix + key, ...(value === undefined ? [] : [value])]).then(valueOf),
  };
}
