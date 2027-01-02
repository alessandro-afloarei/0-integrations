import { paceError, type Keys } from './credentials.js';
import type { Connection, ConnectionStatus, ConnectionStore, Sealed, TenantKey } from './vault.js';

export type Query = (text: string, params: Param[]) => Promise<readonly Record<string, unknown>[]>;
type Param = string | number | null;
type Row = Record<string, unknown>;

/** @internal */
export const SHOWN = 'id, tenant_id, owner_id, provider, kind, account_id, account_name, "values", status, last_error, last_refreshed_at, unverified';
const iso = (value: unknown): string | null => value instanceof Date ? value.toISOString() : typeof value === 'string' ? value : null;

/** @internal */
export function shown(row: Row): Connection {
  const { id, tenant_id, owner_id, provider, kind, account_id, account_name, values, status, last_error, last_refreshed_at } = row as {
    id: string; tenant_id: string; owner_id: string; provider: string; kind: Connection['kind'];
    account_id: string | null; account_name: string; values: Connection['values'];
    status?: ConnectionStatus; last_error?: string | null; last_refreshed_at?: unknown;
  };
  return { id, tenantId: tenant_id, ownerId: owner_id, provider, kind,
    account: account_id === null ? null : { id: account_id, name: account_name }, values,
    ...kind === 'key' && row.unverified !== false && { unverified: true },
    status: status ?? 'active', lastError: last_error ?? null, lastRefreshedAt: iso(last_refreshed_at) };
}

export function postgresStore(query: Query): ConnectionStore {
  const first = async (text: string, params: Param[]): Promise<Row | undefined> => (await query(text, params))[0];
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
      async replace(id, sealed, expected, reconnect) {
        return await first(`update integrations.connections
          set sealed = $2::text::jsonb, status = 'active', last_error = null, last_refreshed_at = now(), version = version + 1, updated_at = now(),
            authorized_at = case when $4::text is null then coalesce(authorized_at, updated_at) else clock_timestamp() end,
            unverified = coalesce($4::text::boolean, unverified)
          where id = $1 and version = $3::bigint returning id`, [id, JSON.stringify(sealed), expected, reconnect ? String(reconnect.unverified) : null]) !== undefined;
      },
      async insert(row) {
        const { id, version } = await kept(`insert into integrations.connections
          (id, tenant_id, owner_id, provider, kind, account_id, account_name, "values", account_key, sealed, unverified)
          values ($1, $2, $3, $4, $5, $6, $7, $8::text::jsonb, encode(sha256(convert_to($9, 'UTF8')), 'hex'), $10::text::jsonb, $11::text::boolean)
          on conflict (tenant_id, owner_id, provider, account_key) where account_key is not null
          do update set tenant_id = excluded.tenant_id returning id, version`,
        [row.id, row.tenantId, row.ownerId, row.provider, row.kind, row.account?.id ?? null, row.account?.name ?? null,
          JSON.stringify(row.values), row.accountKey, JSON.stringify(row.sealed), String(row.unverified === true)]);
        return { id: id as string, version: Number(version) };
      },
      async get(id) { const row = await first(`select ${SHOWN} from integrations.connections where id = $1`, [id]); return row ? shown(row) : null; },
      async list(tenantId, ownerId) {
        return (await query(`select ${SHOWN} from integrations.connections where tenant_id = $1 and owner_id = $2 order by inserted`, [tenantId, ownerId])).map(shown);
      },
      async withAccount(provider, accountId) {
        return (await query(`select ${SHOWN} from integrations.connections where provider = $1 and account_id = $2 order by inserted`, [provider, accountId])).map(shown);
      },
      webhook: {
        async read(id) { return ((await first('select webhook from integrations.connections where id = $1', [id]))?.webhook ?? null) as Sealed | null; },
        async write(id, sealed, replace) {
          return await first(`update integrations.connections set webhook = $2::text::jsonb where id = $1 and ($3::text::boolean or webhook is null) returning id`, [id, JSON.stringify(sealed), String(replace)]) !== undefined;
        },
      },
      async reseal(id, from, to) {
        return await first(`update integrations.connections set sealed = case when sealed = $2::text::jsonb then $3::text::jsonb else sealed end, webhook = case when webhook = $2::text::jsonb then $3::text::jsonb else webhook end
          where id = $1 and (sealed = $2::text::jsonb or webhook = $2::text::jsonb) returning id`, [id, JSON.stringify(from), JSON.stringify(to)]) !== undefined;
      },
      async all(after, limit, tenantId) {
        return (await query(`select ${SHOWN} from integrations.connections where ($1::text is null or id > $1) and ($3::text is null or tenant_id = $3) order by id limit $2::integer`, [after, limit, tenantId ?? null])).map(shown);
      },
      async remove(id, tenantId, ownerId, { expectedVersion, authorizedBy } = {}) {
        if (authorizedBy !== undefined && !Number.isFinite(authorizedBy)) return false;
        return await first(`delete from integrations.connections where id = $1 and tenant_id = $2 and owner_id = $3
          and ($4::bigint is null or version = $4)
          and ($5::numeric is null or extract(epoch from coalesce(authorized_at, updated_at)) * 1000 <= $5) returning id`,
        [id, tenantId, ownerId, expectedVersion ?? null, authorizedBy ?? null]) !== undefined;
      },
      async setStatus(id, status, error, expected) {
        return await first(`update integrations.connections set status = $2, last_error = $3,
          authorized_at = coalesce(authorized_at, updated_at), updated_at = now()
          where id = $1 and ($4::bigint is null or version = $4::bigint) returning id`, [id, status, error, expected ?? null]) !== undefined;
      },
    },
    tenantKeys: {
      async read(tenantId) {
        const row = await first('select wrapped, version from integrations.tenant_keys where tenant_id = $1', [tenantId]);
        return row ? { wrapped: row.wrapped as TenantKey, version: Number(row.version) } : null;
      },
      async insert(tenantId, wrapped) {
        const row = await kept(`insert into integrations.tenant_keys (tenant_id, wrapped) values ($1, $2::text::jsonb)
          on conflict (tenant_id) do update set tenant_id = excluded.tenant_id returning wrapped, version`, [tenantId, JSON.stringify(wrapped)]);
        return { wrapped: row.wrapped as TenantKey, version: Number(row.version) };
      },
      async replace(tenantId, wrapped, expected) {
        return await first(`update integrations.tenant_keys set wrapped = $2::text::jsonb, version = version + 1, updated_at = now()
          where tenant_id = $1 and version = $3::bigint returning tenant_id`, [tenantId, JSON.stringify(wrapped), expected]) !== undefined;
      },
      async list() {
        return (await query('select tenant_id from integrations.tenant_keys order by tenant_id', [])).map(row => row.tenant_id as string);
      },
    },
  };
}

export function postgresKeys(query: Query): Required<Keys> {
  return {
    async add(key, value, ttlSeconds) {
      if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds < 1 || ttlSeconds > 2_147_483_647) throw new TypeError('ttl_invalid');
      return (await query(`insert into integrations.keys (key, value, expires_at)
        values ($1, $2, clock_timestamp() + $3::integer * interval '1 second')
        on conflict (key) do update set value = excluded.value, expires_at = clock_timestamp() + $3::integer * interval '1 second'
        where integrations.keys.expires_at <= clock_timestamp() returning key`, [key, value, ttlSeconds])).length > 0;
    },
    async get(key) {
      const [row] = await query('select value from integrations.keys where key = $1 and expires_at > clock_timestamp()', [key]);
      return row ? row.value as string : null;
    },
    async take(key, value) {
      const [row] = await query(`delete from integrations.keys where key = $1 and expires_at > clock_timestamp()
        and ($2::text is null or value = $2) returning value`, [key, value ?? null]);
      return row ? row.value as string : null;
    },
    async prune() {
      const [row] = await query(`with deleted as (delete from integrations.keys where expires_at <= statement_timestamp() returning 1),
        passed as (delete from integrations.paces where next_at <= statement_timestamp() returning 1)
        select (select count(*) from deleted)::int + (select count(*) from passed)::int as deleted`, []);
      return Number(row?.deleted ?? 0);
    },
    async pace(key, intervalMs, ask) {
      const invalid = paceError(intervalMs, ask);
      if (invalid) throw invalid;
      if (ask && 'holdMs' in ask) {
        await query(`insert into integrations.paces as p (key, next_at)
          values ($1, clock_timestamp() + $2::integer * interval '1 millisecond')
          on conflict (key) do update set next_at = greatest(p.next_at, excluded.next_at)`, [key, ask.holdMs]);
        return 0;
      }
      const [row] = await query(`insert into integrations.paces as p (key, next_at)
        values ($1, clock_timestamp() + $2::integer * interval '1 millisecond')
        on conflict (key) do update set
          prev_at = p.next_at,
          next_at = case when $3::integer is not null and p.next_at > clock_timestamp() + $3::integer * interval '1 millisecond'
            then p.next_at
            else greatest(p.next_at, clock_timestamp()) + $2::integer * interval '1 millisecond' end
        returning greatest(0, ceil(extract(epoch from (coalesce(prev_at, clock_timestamp()) - clock_timestamp())) * 1000))::bigint as wait,
          (next_at = prev_at) as refused`, [key, intervalMs, ask?.maxWaitMs ?? null]);
      const wait = Number(row?.wait ?? 0);
      // The clock moves on between the refusal and the answer, so the wait can read a hair under the longest one allowed.
      return row?.refused === true ? Math.max(wait, (ask?.maxWaitMs ?? 0) + 1) : wait;
    },
  };
}
