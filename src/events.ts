import { createHmac, randomUUID } from 'node:crypto';
import type { IntegrationEvent } from './handler.js';
import { sleep } from './http.js';
import type { Query } from './postgres.js';
import type { ProblemEvent } from './problems.js';
import type { SyncEvent } from './sync.js';

export type OutgoingEvent = IntegrationEvent | SyncEvent | ProblemEvent;
/** Where events go: an address of your own, the `whsec_` secret it checks them with, and the types it wants, which is all of them when left out. */
export type Receiver = { url: string; secret: string; types?: readonly OutgoingEvent['type'][] };
type Row = { id: string; receiver: string; type: string; body: string; attempts: number; claimed_by: string };

// A delivery is tried again after 5 seconds, then four times as long each time, up to 4 hours apart, until the next try would come more than a day after the event.
const FIRST_WAIT_S = 5, MAX_WAIT_S = 14_400, WINDOW_S = 86_400;
// While a receiver fails, its other events wait with it, this long at a time: tried one by one, each would take a turn that another receiver's event waits for.
const HOLD_S = 60;
const TIMEOUT_MS = 15_000, POLL_MS = 1000, CONCURRENCY = 4, PREFIX = 'whsec_';
// Whole milliseconds, up to the longest a timer waits. With another number a request's time limit throws before the request, and a poll comes round at once.
const MAX_TIMER_MS = 2_147_483_647;
const timed = (ms: number) => Number.isInteger(ms) && ms >= 1 && ms <= MAX_TIMER_MS;

/**
 * Keeps the events of the handler, of the sync worker and of the list of problems in `integrations.outbox` and sends each to your receivers, signed as Standard Webhooks
 * (https://www.standardwebhooks.com), until a receiver answers 2xx or a day has passed. Give `add` to them as `onEvent`, and call `run` in a long-running process.
 */
export function eventOutbox(config: { query: Query; receivers: readonly Receiver[]; onError: (error: unknown, at?: { id: string; receiver: string; type: string }) => void;
  fetch?: typeof fetch; timeoutMs?: number; pollMs?: number }) {
  const { query, receivers, onError, fetch: send = fetch, timeoutMs = TIMEOUT_MS, pollMs = POLL_MS } = config;
  if (!timed(timeoutMs)) throw new TypeError('timeout_invalid');
  if (!timed(pollMs)) throw new TypeError('poll_invalid');
  const keys = new Map<string, Buffer>();
  for (const { url, secret } of receivers) {
    // Also one with a user or a password, which `fetch` refuses before it sends.
    const to = URL.canParse(url) ? new URL(url) : null;
    if (!to || !/^https?:$/u.test(to.protocol) || to.username !== '' || to.password !== '') throw new TypeError('receiver_url_invalid');
    if (keys.has(url)) throw new TypeError(`receiver_duplicate: ${url}`);
    // As `verifyWebhook` reads one, so that every secret taken here is one a receiver can check with: base64 that is exactly its bytes, and not all zeros.
    const text = secret.slice(PREFIX.length).replace(/=+$/u, ''), key = Buffer.from(text, 'base64');
    if (!secret.startsWith(PREFIX) || key.toString('base64').replace(/=+$/u, '') !== text || key.every(byte => byte === 0)) throw new TypeError(`receiver_secret_invalid: ${url}`);
    keys.set(url, key);
  }
  // The claim outlasts the request, so that no second process sends the event meanwhile.
  const claimSeconds = Math.ceil(timeoutMs / 1000) + 30;
  // Drawn for each claim: a try that outlived its claim must not write over what the process that took the event after it has written.
  const claimNext = async () => (await query(`update integrations.outbox set claimed_by = $2, claimed_until = now() + $1::integer * interval '1 second'
    where (id, receiver) = (select id, receiver from integrations.outbox
      where next_try_at <= now() and failed_at is null and (claimed_until is null or claimed_until < now())
      order by next_try_at limit 1 for update skip locked)
    returning id, receiver, type, body, attempts, claimed_by`, [claimSeconds, randomUUID()]))[0] as Row | undefined;

  // Why it did not arrive, or null when the receiver has it.
  const post = async ({ id, receiver, body }: Row): Promise<string | null> => {
    const key = keys.get(receiver);
    if (!key) return 'receiver_unknown';
    // The id stays the same for every try, which is what a receiver tells a repeat by. The time is that of the try.
    const timestamp = String(Math.floor(Date.now() / 1000));
    try {
      const response = await send(receiver, { method: 'POST', body, redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { 'content-type': 'application/json',
        'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': `v1,${createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest('base64')}` } });
      await response.body?.cancel();
      return response.ok ? null : `status_${String(response.status)}`;
    } catch (error) {
      // A receiver that cannot be reached is tried again, and what kept the event from it is kept with the event.
      return error instanceof Error && error.name === 'TimeoutError' ? 'timeout' : 'unreachable';
    }
  };

  const deliver = async (row: Row): Promise<void> => {
    const { id, receiver, type, attempts, claimed_by: claim } = row, failure = await post(row);
    if (failure === null) {
      // Whoever has the claim by now: the receiver has the event.
      await query('delete from integrations.outbox where id = $1 and receiver = $2', [id, receiver]);
      return;
    }
    // An event for a receiver that is no longer configured has nowhere to go: it is given up at once.
    const wait = failure === 'receiver_unknown' ? WINDOW_S + 1 : Math.min(FIRST_WAIT_S * 4 ** attempts, MAX_WAIT_S);
    // The others are held only where no one else is writing to them: two failures at one receiver would else wait for each other's row, and one be ended as a deadlock.
    // And never past the end of their day: with a new event failing every few seconds, one held each time would never be tried again, and so never given up.
    const until = (of: string) => `least(now() + least($4::integer, ${String(HOLD_S)}) * interval '1 second', ${of}created_at + ${String(WINDOW_S)} * interval '1 second')`;
    const [tried] = await query(`with tried as (update integrations.outbox set attempts = attempts + 1, last_error = $3, claimed_by = null, claimed_until = null,
        next_try_at = now() + $4::integer * interval '1 second',
        failed_at = case when now() + $4::integer * interval '1 second' > created_at + ${String(WINDOW_S)} * interval '1 second' then now() end
      where id = $1 and receiver = $2 and claimed_by = $5 returning failed_at),
    held as (update integrations.outbox set next_try_at = ${until('')}
      where (id, receiver) in (select o.id, o.receiver from integrations.outbox o, tried
        where o.receiver = $2 and o.id <> $1 and o.failed_at is null and o.next_try_at < ${until('o.')}
        for update of o skip locked))
    select failed_at is not null as given_up from tried`, [id, receiver, failure, wait, claim]);
    if (tried?.given_up === true) onError(new Error(`event_undelivered: ${failure}`), { id, receiver, type });
  };

  return {
    /**
     * For `onEvent` of `integrations()`, of `syncWorker()` and of `problemList()`: saves the event once for each receiver that wants its type. Each calls it after what the event
     * reports has happened, and none waits for it, so a failure to save goes to `onError` here.
     */
    add: async (event: OutgoingEvent): Promise<void> => {
      const to = receivers.filter(({ types }) => !types || types.includes(event.type)).map(({ url }) => url);
      if (to.length === 0) return;
      try {
        await query(`insert into integrations.outbox (id, receiver, type, body) select $1, to_url, $2, $3 from jsonb_array_elements_text($4::text::jsonb) as to_url`,
          [randomUUID(), event.type, JSON.stringify({ type: event.type, timestamp: new Date().toISOString(), data: event }), JSON.stringify(to)]);
      } catch (error) {
        onError(error);
      }
    },
    /** Sends what is due, one event after the other, until nothing is or the time is up. A request under way then is still finished. */
    async tick({ until }: { until: number }): Promise<{ deliveries: number }> {
      if (!Number.isFinite(until)) throw new TypeError('until_invalid');
      let deliveries = 0;
      while (Date.now() < until) {
        const row = await claimNext();
        if (!row) break;
        await deliver(row);
        deliveries++;
      }
      return { deliveries };
    },
    /** Sends what is due until the signal aborts, then lets each request under way end, and resolves. */
    async run(signal: AbortSignal): Promise<void> {
      const running = new Set<Promise<void>>();
      while (!signal.aborted) {
        if (running.size >= CONCURRENCY) { await Promise.race(running); continue; }
        const row = await claimNext().catch((error: unknown) => { onError(error); return undefined; });
        if (!row) { await sleep(pollMs, signal); continue; }
        // A try whose outcome could not be written is made again once its claim has run out.
        const going = deliver(row).catch(onError).finally(() => { running.delete(going); });
        running.add(going);
      }
      await Promise.all(running);
    },
  };
}
