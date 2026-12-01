import type { Keys } from './credentials.js';
import type { Connection, ConnectionStore, Sealed } from './vault.js';

/** The app's own Postgres client as one function: a statement with `$1`… parameters, answering its rows. With `pg`,
 * `(text, params) => pool.query(text, params).then(result => result.rows)`; with `postgres`,
 * `(text, params) => sql.unsafe(text, params)`. A parameter is only ever a string, a number or null. */
export type Query = (text: string, params: Param[]) => Promise<readonly Record<string, unknown>[]>;
type Param = string | number | null;
type Row = Record<string, unknown>;

// A JSON value goes in as its JSON.stringify text and is cast by the statement, so every client sends it alike (one
// writing a value for a jsonb parameter would encode a string twice); a bigint comes back as a number, whichever form the
// client reads it in.
const SHOWN = 'id, tenant_id, owner_id, provider, kind, account_id, account_name, "values"';

function shown(row: Row): Connection {
  const { id, tenant_id, owner_id, provider, kind, account_id, account_name, values } = row as {
    id: string; tenant_id: string; owner_id: string; provider: string; kind: Connection['kind'];
    account_id: string | null; account_name: string; values: Connection['values'];
  };
  return { id, tenantId: tenant_id, ownerId: owner_id, provider, kind,
    account: account_id === null ? null : { id: account_id, name: account_name }, values };
}

/** A `ConnectionStore` on the tables of `0-integrations/postgres.sql`, through the app's own client: each method one
 * statement, every write answered by its `returning` rows alone. */
export function postgresStore(query: Query): ConnectionStore {
  const first = async (text: string, params: Param[]): Promise<Row | undefined> => (await query(text, params))[0];
  // An insert that answers the row it kept or the one already there: no row back is a broken table, never a result.
  const kept = async (text: string, params: Param[]) => {
    const row = await first(text, params);
    if (!row) throw new Error('postgres_row_missing');
    return row;
  };
  return {
    connections: {
      async read(id) {
        const row = await first('select tenant_id, sealed, version from integrations.connections where id = $1', [id]);
        return row ? { tenantId: row.tenant_id as string, sealed: row.sealed as Sealed, version: Number(row.version) } : null;
      },
      async replace(id, sealed, expected) {
        return await first(`update integrations.connections set sealed = $2::text::jsonb, version = version + 1, updated_at = now()
          where id = $1 and version = $3::bigint returning id`, [id, JSON.stringify(sealed), expected]) !== undefined;
      },
      async insert(row) {
        // A row of the same account answers itself, changed in nothing; the update waits for one being inserted at once.
        // The account key is kept as its digest, so a key of any length fits the unique index.
        const { id, version } = await kept(`insert into integrations.connections
          (id, tenant_id, owner_id, provider, kind, account_id, account_name, "values", account_key, sealed)
          values ($1, $2, $3, $4, $5, $6, $7, $8::text::jsonb, encode(sha256(convert_to($9, 'UTF8')), 'hex'), $10::text::jsonb)
          on conflict (tenant_id, owner_id, provider, account_key) where account_key is not null
          do update set tenant_id = excluded.tenant_id returning id, version`,
        [row.id, row.tenantId, row.ownerId, row.provider, row.kind, row.account?.id ?? null, row.account?.name ?? null,
          JSON.stringify(row.values), row.accountKey, JSON.stringify(row.sealed)]);
        return { id: id as string, version: Number(version) };
      },
      async get(id) {
        const row = await first(`select ${SHOWN} from integrations.connections where id = $1`, [id]);
        return row ? shown(row) : null;
      },
      async list(tenantId, ownerId) {
        return (await query(`select ${SHOWN} from integrations.connections where tenant_id = $1 and owner_id = $2
          order by inserted`, [tenantId, ownerId])).map(shown);
      },
      async remove(id, tenantId, ownerId) {
        return await first(`delete from integrations.connections where id = $1 and tenant_id = $2 and owner_id = $3
          returning id`, [id, tenantId, ownerId]) !== undefined;
      },
    },
    tenantKeys: {
      async read(tenantId) {
        const row = await first('select wrapped, version from integrations.tenant_keys where tenant_id = $1', [tenantId]);
        return row ? { wrapped: row.wrapped as Sealed, version: Number(row.version) } : null;
      },
      async insert(tenantId, wrapped) {
        // `do nothing` and a read would miss a winner committed after the statement began; the update waits for it.
        const row = await kept(`insert into integrations.tenant_keys (tenant_id, wrapped) values ($1, $2::text::jsonb)
          on conflict (tenant_id) do update set tenant_id = excluded.tenant_id returning wrapped, version`, [tenantId, JSON.stringify(wrapped)]);
        return { wrapped: row.wrapped as Sealed, version: Number(row.version) };
      },
      async replace(tenantId, wrapped, expected) {
        return await first(`update integrations.tenant_keys set wrapped = $2::text::jsonb, version = version + 1, updated_at = now()
          where tenant_id = $1 and version = $3::bigint returning tenant_id`, [tenantId, JSON.stringify(wrapped), expected]) !== undefined;
      },
    },
  };
}

/** `Keys` on the `integrations.keys` table, through the app's own client, judged by the database's clock: a key past
 * its time reads as absent and is replaced by the next add. `lockFrom(postgresKeys(query))` is the refresh lock. */
export function postgresKeys(query: Query): Keys {
  // The clock is read as each row is taken (`clock_timestamp()`), never at the start of the statement or of a transaction
  // the app runs it in (`now()`): an add that waited on the row's lock grants its full time from when it got the row.
  return {
    async add(key, value, ttlSeconds) {
      return (await query(`insert into integrations.keys (key, value, expires_at)
        values ($1, $2, clock_timestamp() + $3::integer * interval '1 second')
        on conflict (key) do update set value = excluded.value, expires_at = clock_timestamp() + $3::integer * interval '1 second'
        where integrations.keys.expires_at <= clock_timestamp() returning key`, [key, value, ttlSeconds])).length > 0;
    },
    async take(key, value) {
      const [row] = await query(`delete from integrations.keys where key = $1 and expires_at > clock_timestamp()
        and ($2::text is null or value = $2) returning value`, [key, value ?? null]);
      return row ? row.value as string : null;
    },
  };
}
