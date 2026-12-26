import { paceError, type Keys } from './credentials.js';

export type Command = (args: [command: string, ...args: string[]]) => Promise<unknown>;

// Ends without returning for absent so both RESP2 and RESP3 clients receive null.
const TAKE = "local v = redis.call('GET', KEYS[1]) if v and (ARGV[1] == nil or v == ARGV[1]) then redis.call('DEL', KEYS[1]) return v end";

// The key holds the time the next call may go; it expires a second after that, so Redis needs no pruning.
const PACE = `local t = redis.call('TIME')
local now = t[1] * 1000 + math.floor(t[2] / 1000)
local next = tonumber(redis.call('GET', KEYS[1])) or 0
local wait = 0
if ARGV[2] == 'hold' then
  next = math.max(next, now + tonumber(ARGV[3]))
else
  wait = math.max(0, next - now)
  if ARGV[2] == 'max' and wait > tonumber(ARGV[3]) then return string.format('%.0f', wait) end
  next = math.max(next, now) + tonumber(ARGV[1])
end
redis.call('SET', KEYS[1], string.format('%.0f', next), 'PX', next - now + 1000)
return string.format('%.0f', wait)`;

export function redisKeys(command: Command, prefix = 'integrations:'): Keys & Required<Pick<Keys, 'get' | 'pace'>> {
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
    async pace(key, intervalMs, ask) {
      const invalid = paceError(intervalMs, ask);
      if (invalid) throw invalid;
      const mode = ask === undefined ? [] : 'holdMs' in ask ? ['hold', String(ask.holdMs)] : ['max', String(ask.maxWaitMs)];
      const reply = await command(['EVAL', PACE, '1', prefix + key, String(intervalMs), ...mode]);
      if (typeof reply !== 'string' || !/^\d+$/u.test(reply)) throw unexpected();
      return Number(reply);
    },
  };
}
