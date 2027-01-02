import { ConnectionChanged } from './errors.js';
import type { Integrations, Owner } from './handler.js';
import type { Query } from './postgres.js';
import { requireId } from './rules.js';
import { EVICTED } from './sync-store.js';
import type { Connection } from './vault.js';

/** One person, or everyone of a tenant where `ownerId` is left out. */
export type Whose = { tenantId: string; ownerId?: string };
/** One thing the library has of them. `data` is the row as the database has it, apart from sealed secrets, which are left out. */
export type HeldItem = { kind: 'connection'; data: Connection } | { kind: 'sync' | 'record' | 'problem' | 'audit' | 'event'; data: Record<string, unknown> };
/** How many of each were erased. */
export type Erased = { connections: number; syncs: number; records: number; problems: number; audit: number; events: number };

const PAGE = 500, ROUNDS = 5;
// An event waiting to be sent has whose it is in its body.
const EVENT_OF = (name: string) => `o.body::jsonb -> 'data' ->> '${name}'`;
// $1 the tenant, $2 the person or null, $3 their connections as a JSON list: records and some events name only the connection.
const OWNED = 'o.tenant_id = $1 and ($2::text is null or o.owner_id = $2)', CONNECTED = 'in (select jsonb_array_elements_text($3::text::jsonb))';
// In the order they are erased, streams last: where the connection is gone already, they say whose a record or an event is. `keys` are what each is listed by.
const HELD = {
  records: { table: 'records', kind: 'record', keys: ['connection_id', 'stream', 'id'], theirs: `o.tenant_id = $1 and ($2::text is null or o.connection_id ${CONNECTED})` },
  problems: { table: 'problems', kind: 'problem', keys: ['id'], theirs: OWNED },
  // What they did with a colleague's connection too.
  audit: { table: 'audit', kind: 'audit', keys: ['id'], theirs: 'o.tenant_id = $1 and ($2::text is null or o.owner_id = $2 or o.actor = $2)' },
  events: { table: 'outbox', kind: 'event', keys: ['id', 'receiver'], theirs: `(${EVENT_OF('tenantId')} = $1 and ($2::text is null or ${EVENT_OF('ownerId')} = $2) or ${EVENT_OF('connectionId')} ${CONNECTED})` },
  syncs: { table: 'syncs', kind: 'sync', keys: ['connection_id', 'stream'], theirs: OWNED },
} as const;
type Held = keyof typeof HELD;

/** Answers what the library has of a person or a customer, and erases it, for the requests that privacy law gives them. */
export function personalData({ app, query, worker }: { app: Pick<Integrations, 'allConnections' | 'disconnect'>; query: Query;
  /** The sync worker, if you have one: it takes back the webhooks it made at the providers. */
  worker?: { remove(connectionId: string, owner: Owner): Promise<void> } }) {
  // Left out by mistake, a person's id must not read as everyone's.
  const checked = (whose: Whose) => {
    requireId(whose.tenantId, 'tenant_invalid');
    if ('ownerId' in whose) requireId(whose.ownerId, 'owner_invalid');
    return { tenantId: whose.tenantId, ownerId: whose.ownerId ?? null };
  };
  const connectionsOf = async ({ tenantId, ownerId }: ReturnType<typeof checked>): Promise<Connection[]> => {
    const found: Connection[] = [];
    for await (const connection of app.allConnections({ tenantId, ...ownerId !== null && { ownerId } })) found.push(connection);
    return found;
  };
  // With those whose connection is gone and whose streams are not, as after an erase that was cut off.
  const idsOf = async ({ tenantId, ownerId }: ReturnType<typeof checked>, connections: readonly Connection[], names: readonly string[]): Promise<string> => {
    const rows = names.includes('syncs') ? await query(`select distinct connection_id from integrations.syncs o where ${HELD.syncs.theirs}`, [tenantId, ownerId]) : [];
    return JSON.stringify([...new Set([...connections.map(({ id }) => id), ...rows.map(row => String(row.connection_id))])]);
  };
  // An app has the tables of what it uses.
  const tables = async () => {
    const [row] = await query(`select ${Object.entries(HELD).map(([name, { table }]) => `to_regclass('integrations.${table}') is not null as ${name}`).join()}`, []);
    return (Object.keys(HELD) as Held[]).filter(name => row?.[name] === true);
  };

  return {
    /** All the library has of them, one thing after the other, to write to a file as it comes. */
    async *export(whose: Whose): AsyncGenerator<HeldItem, void, undefined> {
      const given = checked(whose), connections = await connectionsOf(given), names = await tables(), ids = await idsOf(given, connections, names);
      for (const data of connections) yield { kind: 'connection', data };
      for (const name of names) {
        const { table, kind, keys, theirs } = HELD[name], columns = keys.map(key => `o.${key}`).join();
        for (let after: Record<string, unknown> | undefined; ;) {
          const last: string | null = after ? JSON.stringify(after) : null;
          const rows = await query(`select o.* from integrations.${table} o where ${theirs} and $3::text is not null and ($4::text is null or (${columns}) > (select ${keys.map(key => `k.${key}`).join()}
            from jsonb_populate_record(null::integrations.${table}, $4::text::jsonb) k)) order by ${columns} limit ${String(PAGE)}`, [given.tenantId, given.ownerId, ids, last]);
          for (const data of rows) yield { kind, data };
          const end = rows.at(-1);
          if (!end || rows.length < PAGE) break;
          after = Object.fromEntries(keys.map(key => [key, String(end[key])]));
        }
      }
    },
    /**
     * Erases it: gives the sign-ins back to the providers, and deletes the connections, every synced record, and what is kept about them. It can be called again, and after
     * an error has to be: what was erased stays so, and what is left is still known as theirs. `keepAudit` leaves the audit trail, where the law has you keep it.
     */
    async erase(whose: Whose, { keepAudit = false }: { keepAudit?: boolean } = {}): Promise<Erased> {
      const given = checked(whose), names = (await tables()).filter(name => name !== 'audit' || !keepAudit), erased: Erased = { connections: 0, syncs: 0, records: 0, problems: 0, audit: 0, events: 0 };
      for (let round = 1; ; round++) {
        const connections = await connectionsOf(given), params = [given.tenantId, given.ownerId, await idsOf(given, connections, names)];
        // While the sign-in still works, or the webhook at the provider would stay.
        for (const { id, tenantId, ownerId } of connections) await worker?.remove(id, { tenantId, ownerId });
        const clear = async (name: Held) => {
          const [row] = await query(`with gone as (delete from integrations.${HELD[name].table} o where ${HELD[name].theirs} and $3::text is not null returning 1) select count(*)::integer as count from gone`, params);
          erased[name] += Number(row?.count ?? 0);
        };
        // Before the connections, which say whose all this is.
        for (const name of names) if (name !== 'syncs') await clear(name);
        for (const { id, tenantId, ownerId } of connections) {
          // One that was renewed meanwhile is there again in the next round.
          try { if (await app.disconnect(id, { tenantId, ownerId })) erased.connections++; } catch (error) { if (!(error instanceof ConnectionChanged)) throw error; }
        }
        // Only now can no stream be switched on any more. A turn that is under way is waited for and stopped, and what it wrote goes before its stream, which says whose that is.
        if (names.includes('syncs')) await query(`update integrations.syncs o set state = 'disabled', ${EVICTED} where ${HELD.syncs.theirs} and $3::text is not null`, params);
        for (const name of names) await clear(name);
        // Once more, until there is none at the start of a round and none at its end: one may have been made meanwhile.
        if (connections.length === 0 && (await connectionsOf(given)).length === 0) return erased;
        if (round === ROUNDS) throw new Error('erase_unfinished');
      }
    },
  };
}
