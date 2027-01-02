import type { AuditEntry, auditTrail } from './audit.js';
import type { Entry } from './catalogue.js';
import type { Owner } from './handler.js';
import { answer, decoded, readCappedBody } from './http-response.js';
import { SHOWN, shown, type Query } from './postgres.js';
import type { Problem, ProblemCause, problemList } from './problems.js';
import { isRecord, parseJson } from './rules.js';
import type { SyncStatus } from './sync.js';
import type { Connection } from './vault.js';

/** Who is looking, as your app names them, and with `tenantId` the one customer whose things they may see. Without it they see every customer's. */
export type Operator = { name: string; tenantId?: string };
export type WatchedConnection = Omit<Connection, 'values'> & { providerName: string };
export type WatchedProblem = Problem & { providerName: string; account: string | null };
/** One page of a list, and what to ask the next one with. */
export type Page<T> = { items: T[]; next: string | null };
export type ConnectionDetail = { connection: WatchedConnection; streams: SyncStatus[]; problems: WatchedProblem[] };

const PAGE = 50, MAX_BODY_BYTES = 4096;
const refuse = (status: number, error: string) => answer(status, { error });
const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

/**
 * What the screens of `0-integrations/react-operations` ask, for the people of your own team who look after the connections: the problems, every connection with its synced
 * streams, and the log. Every request is asked of `operator` first, and what they do is kept in the audit trail.
 */
export function operationsHandler(config: {
  /** Where the handler is mounted, such as `https://app.example.com/api/operations`. */
  baseUrl: string;
  query: Query;
  /** Who is asking, from your own session, or null for someone who may not. */
  operator: (request: Request) => Promise<Operator | null>;
  problems: Pick<ReturnType<typeof problemList>, 'listAll' | 'close'>;
  /** Your sync worker, for the state of the streams and to act on them. */
  worker?: { status(connectionId: string, owner: Owner): Promise<SyncStatus[]>; syncNow(connectionId: string, owner: Owner): Promise<number>;
    confirmDeletions(connectionId: string, owner: Owner, stream: never, count: number): Promise<boolean> };
  /** The audit trail, which is the log and keeps what an operator does. */
  audit: Pick<ReturnType<typeof auditTrail>, 'list' | 'listAll' | 'add'>;
  /** Your entries, for the names of the providers. */
  entries?: readonly Pick<Entry, 'id' | 'name'>[] }): (request: Request) => Promise<Response> {
  const { baseUrl, query, operator, problems, worker, audit, entries = [] } = config;
  const { origin, pathname: root } = new URL(baseUrl), names = new Map(entries.map(({ id, name }) => [id, name]));
  const nameOf = (provider: string) => names.get(provider) ?? provider;
  // The plain values of a connection can be a customer's own address or user name, which nobody here needs.
  const watched = (row: Record<string, unknown>): WatchedConnection => {
    const connection: Partial<Connection> & Omit<Connection, 'values'> = shown(row);
    delete connection.values;
    return { ...connection, providerName: nameOf(connection.provider) };
  };

  const one = async (id: string, { tenantId }: Operator) => {
    const [row] = await query(`select ${SHOWN} from integrations.connections where id = $1 and ($2::text is null or tenant_id = $2)`, [id, tenantId ?? null]);
    return row ? watched(row) : null;
  };
  const page = async (asked: URLSearchParams, { tenantId }: Operator): Promise<Page<WatchedConnection>> => {
    const text = asked.get('search')?.trim() ?? '', status = asked.get('status');
    const rows = await query(`select ${SHOWN} from integrations.connections where ($1::text is null or tenant_id = $1) and ($2::text is null or status = $2) and ($3::text is null or id > $3)
      and ($4::text = '' or position(lower($4::text) in lower(concat_ws(' ', id, tenant_id, owner_id, provider, account_name))) > 0) order by id limit ${String(PAGE + 1)}`,
    [tenantId ?? null, status === 'active' || status === 'needs_reauth' ? status : null, asked.get('after'), text]);
    const items = rows.slice(0, PAGE).map(watched);
    return { items, next: rows.length > PAGE ? items.at(-1)?.id ?? null : null };
  };
  const allProblems = async ({ tenantId }: Operator): Promise<WatchedProblem[]> => {
    const found = await problems.listAll({ ...tenantId !== undefined && { tenantId } });
    if (found.length === 0) return [];
    const accounts = new Map((await query('select id, account_name from integrations.connections where id in (select jsonb_array_elements_text($1::text::jsonb))', [JSON.stringify(found.map(problem => problem.connectionId))]))
      .map(row => [row.id, row.account_name as string | null]));
    return found.map(problem => ({ ...problem, providerName: nameOf(problem.provider), account: accounts.get(problem.connectionId) ?? null }));
  };
  const log = async (asked: URLSearchParams, { tenantId }: Operator): Promise<Page<AuditEntry>> => {
    const connectionId = asked.get('connection'), before = asked.get('before'), filter = { limit: PAGE, ...connectionId !== null && { connectionId }, ...before !== null && { before } };
    const items = await (tenantId === undefined ? audit.listAll(filter) : audit.list(tenantId, filter));
    return { items, next: items.length === PAGE ? items.at(-1)?.id ?? null : null };
  };

  async function act(what: string, { id, tenantId, ownerId, provider }: WatchedConnection, by: Operator, request: Request): Promise<Response> {
    const owner = { tenantId, ownerId }, raw = await readCappedBody(request, MAX_BODY_BYTES), given = raw && parseJson(raw.toString('utf8') || '{}');
    if (!isRecord(given)) return refuse(400, 'invalid_json');
    // Before the act, so that nothing is ever done without it. One that is refused has a second entry, which says why.
    const keep = (action: string, operation?: string, error?: string) => audit.add({ tenantId, ownerId, actor: by.name, action, provider, connectionId: id, ...operation !== undefined && { operation }, ...error !== undefined && { error } });
    if (what === 'sync' && worker) {
      await keep('sync.asked');
      return answer(200, { moved: await worker.syncNow(id, owner) });
    }
    if (what === 'deletions' && worker && isText(given.stream) && Number.isSafeInteger(given.count)) {
      await keep('sync.deletions_confirmed', given.stream);
      if (await worker.confirmDeletions(id, owner, given.stream as never, given.count as number)) return answer(204);
      await keep('sync.deletions_confirmed', given.stream, 'deletions_changed');
      return refuse(409, 'deletions_changed');
    }
    if (what === 'problems' && isText(given.cause)) {
      await keep('problem.closed', given.cause);
      if (await problems.close(id, owner, given.cause as ProblemCause)) return answer(204);
      await keep('problem.closed', given.cause, 'problem_unknown');
      return refuse(404, 'problem_unknown');
    }
    return refuse(404, 'route_unknown');
  }

  return async request => {
    const { pathname, searchParams } = new URL(request.url), start = `${root.replace(/\/$/u, '')}/`;
    const [area, id, what, ...rest] = pathname.startsWith(start) ? pathname.slice(start.length).split('/') : [], { method } = request;
    if (area === undefined || rest.length > 0 || (method !== 'GET' && method !== 'POST')) return refuse(404, 'route_unknown');
    // A page elsewhere must not act with the session of whoever opens it.
    if (method === 'POST' && request.headers.get('origin') !== origin) return refuse(403, 'origin_refused');
    const by = await operator(request);
    // An operator of one customer whose id got lost on the way must not see all of them.
    if (!by || !isText(by.name) || ('tenantId' in by && !isText(by.tenantId))) return refuse(403, 'operator_refused');
    if (method === 'GET' && id === undefined) {
      if (area === 'connections') return answer(200, await page(searchParams, by));
      if (area === 'problems') return answer(200, await allProblems(by));
      if (area === 'log') {
        try { return answer(200, await log(searchParams, by)); } catch (error) { if (error instanceof TypeError && error.message === 'before_invalid') return refuse(400, error.message); throw error; }
      }
    }
    const connectionId = decoded(id ?? '');
    if (area !== 'connections' || !connectionId || (method === 'GET') !== (what === undefined)) return refuse(404, 'route_unknown');
    const connection = await one(connectionId, by);
    if (!connection) return refuse(404, 'connection_unknown');
    if (what !== undefined) return act(what, connection, by, request);
    const { providerName, account } = connection, [streams = [], found] = await Promise.all([worker?.status(connectionId, connection), problems.listAll({ connectionId })]);
    return answer(200, { connection, streams, problems: found.map(problem => ({ ...problem, providerName, account: account?.name ?? null })) } satisfies ConnectionDetail);
  };
}
