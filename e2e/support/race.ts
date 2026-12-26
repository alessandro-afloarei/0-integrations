import postgres from 'postgres';
import type { Query } from '0-integrations/postgres';
import { queryOf } from './database.js';

const sleep = (ms: number) => new Promise(resolve => { setTimeout(resolve, ms); });

// Two racers wait on a row the holder's open transaction has locked, and go on once it commits.
export function openRace(url: string) {
  const pool = postgres(url, { max: 2 });
  const holder = postgres(url, { max: 1 });
  const racers = [postgres(url, { max: 1 }), postgres(url, { max: 1 })] as const;

  async function behind<T>(hold: (query: Query) => Promise<unknown>, race: (query: Query, at: number) => Promise<T>,
    lingerMs = 0): Promise<T[]> {
    const pids = await Promise.all(racers.map(async sql => Number((await sql`select pg_backend_pid() as pid`)[0]?.pid)));
    let results: Promise<T[]> = Promise.resolve([]);
    await holder.begin(async tx => {
      await hold(queryOf(tx));
      results = Promise.all(racers.map((sql, at) => race(queryOf(sql), at)));
      const ended: { done?: boolean; error?: unknown } = {};
      results.then(() => { ended.done = true; }, (error: unknown) => { ended.done = true; ended.error = error; });
      for (const started = Date.now(); ;) {
        const [row] = await pool`select count(*)::int as waiting from pg_stat_activity where pid = any(${pids}) and wait_event_type = 'Lock'`;
        if (row?.waiting === racers.length) break;
        if (ended.done) throw new Error('the racers ended without waiting on the holder', { cause: ended.error });
        if (Date.now() - started > 3_000) throw new Error(`after 3 s, ${String(row?.waiting)} of 2 racers wait on the holder`);
        await sleep(10);
      }
      await sleep(lingerMs);
    });
    return results;
  }
  return { pool, holder, racers, behind, close: () => Promise.all([pool, holder, ...racers].map(sql => sql.end({ timeout: 5 }))) };
}
