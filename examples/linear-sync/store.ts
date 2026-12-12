import type { Query } from '0-integrations/postgres';
import type { Checkpoint } from '0-integrations/sync';

type Page = { records: unknown[]; skipped: (string | null)[]; next: Checkpoint | null };

export const issuesDb = (query: Query) => ({
  /** One run's view of a connection's row, read as the run starts: the value to read from, and the run's writes. */
  async issues(connectionId: string) {
    const [row] = await query('select issues_next::text as next, revision from linear_syncs where connection_id = $1', [connectionId]);
    if (typeof row?.next !== 'string') throw new Error('sync_row_missing');
    let revision = Number(row.revision);
    /** Runs a write that holds this run's revision as $2. Until it is known to have landed the run holds -1, which no
     * row has: a run whose write failed writes nothing more. */
    const write = async (text: string, params: string[]) => {
      const held = revision;
      revision = -1;
      const written = await query(text, [connectionId, held, ...params]);
      if (written.length === 0) throw new Error('sync_overtaken'); // another run wrote since: this one stops
      revision = held + 1;
    };
    return {
      next: JSON.parse(row.next) as Checkpoint | null,
      save: async ({ records, skipped, next }: Page) => {
        if (skipped.length) throw new Error('incomplete_page');
        await write(`with moved as (update linear_syncs set issues_next = $3::text::jsonb,
          revision = revision + 1 where connection_id = $1 and revision = $2 returning connection_id),
        kept as (insert into issues (connection_id, id, data)
          select $1, issue->>'id', issue from moved, jsonb_array_elements($4::text::jsonb) issue
          on conflict (connection_id, id) do update set data = excluded.data)
        select connection_id from moved`, [JSON.stringify(next), JSON.stringify(records)]);
      },
      reset: () => write(`update linear_syncs set issues_next = 'null', revision = revision + 1
        where connection_id = $1 and revision = $2 returning connection_id`, []), // the next run reads from the start
    };
  },
});
