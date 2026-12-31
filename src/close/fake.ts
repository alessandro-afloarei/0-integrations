import { close } from '../catalogue/close.js';
import type { Route } from '../testing.js';

type Item = Readonly<Record<string, unknown>> & { id: string };
export type FakeCloseOrganization = { apiKey: string; leads?: readonly Item[]; contacts?: readonly Item[]; opportunities?: readonly Item[]; tasks?: readonly Item[];
  notes?: readonly Item[]; calls?: readonly Item[]; meetings?: readonly Item[]; emails?: readonly Item[]; users?: readonly Item[]; statuses?: readonly Item[];
  /** The ids of the custom fields of leads and of contacts, such as `cf_tier`. */
  customFields?: { lead?: readonly string[]; contact?: readonly string[] } };
type Search = { query?: { queries?: { type?: string; object_type?: string; field?: { field_name?: string }; condition?: { on_or_after?: { value?: string } } }[] };
  sort?: { direction?: string; field?: { field_name?: string } }[]; _fields?: Record<string, string[]>; _limit?: number; cursor?: string };

const BASE = close.http.baseUrl;
const LISTS = { '/opportunity/': 'opportunities', '/task/': 'tasks', '/activity/note/': 'notes', '/activity/call/': 'calls', '/activity/meeting/': 'meetings', '/activity/email/': 'emails' } as const;
const moment = (item: Item, field: string) => Date.parse(String(item[field])) || 0;
// By a date, up or down, and by id among the records of one time.
const sorted = (items: readonly Item[], field: string, down: boolean) => [...items].sort((a, b) => (moment(a, field) - moment(b, field) || (a.id < b.id ? -1 : 1)) * (down ? -1 : 1));

/**
 * An organisation reached with an API key: the sign-in check, the lists `closeCrm` reads with `_limit`, `_skip`, `_order_by` and the filters by date, the search
 * of leads and contacts by a date, with a cursor, and the custom fields, users and opportunity statuses.
 * Pass a function to change what the organisation holds between requests.
 */
export function fakeClose(input: FakeCloseOrganization | (() => FakeCloseOrganization)): Route[] {
  const held = () => (typeof input === 'function' ? input() : input);
  const signedIn = (request: Request, answer: () => Response | Promise<Response>) => (request.headers.get('authorization') === `Basic ${btoa(`${held().apiKey}:`)}` ? answer()
    : Response.json({ error: 'The server could not verify that you are authorized to access the URL requested.' }, { status: 401 }));
  const paged = (items: readonly Item[], query: URLSearchParams, limit = 100) => {
    const skip = Number(query.get('_skip') ?? 0), data = items.slice(skip, skip + Number(query.get('_limit') ?? limit));
    return Response.json({ data, has_more: skip + data.length < items.length });
  };
  const list = ([path, name]: [string, typeof LISTS[keyof typeof LISTS]]): Route => ({ method: 'GET', url: `${BASE}${path}`, respond: request => signedIn(request, () => {
    const query = new URL(request.url).searchParams, order = query.get('_order_by') ?? '-date_created', field = order.replace(/^-/u, '');
    const from = Date.parse(query.get(`${field}__gte`) ?? '') || -Infinity, to = Date.parse(query.get(`${field}__lte`) ?? '') || Infinity;
    return paged(sorted(held()[name] ?? [], field, order.startsWith('-')).filter(item => moment(item, field) >= from && moment(item, field) <= to), query);
  }) });
  return [{ method: 'GET', url: `${BASE}/me/`, respond: request => signedIn(request, () => Response.json({ id: 'user_fake', email: 'fake@close.test' })) },
    ...Object.entries(LISTS).map(list),
    { method: 'GET', url: `${BASE}/user/`, respond: request => signedIn(request, () => paged(held().users ?? [], new URL(request.url).searchParams)) },
    { method: 'GET', url: `${BASE}/status/opportunity/`, respond: request => signedIn(request, () => Response.json({ data: held().statuses ?? [], has_more: false })) },
    ...(['lead', 'contact'] as const).map((object): Route => ({ method: 'GET', url: `${BASE}/custom_field_schema/${object}/`,
      respond: request => signedIn(request, () => Response.json({ object_type: object, fields: (held().customFields?.[object] ?? []).map(id => ({ id, name: id, type: 'text' })) })) })),
    // Leads or contacts from a time on, in the order of one date, with the fields that are named and a cursor that is the position.
    { method: 'POST', url: `${BASE}/data/search/`, respond: request => signedIn(request, async () => {
      const { query, sort = [], _fields: fields = {}, _limit: limit = 10, cursor } = await request.json() as Search, queries = query?.queries ?? [];
      const object = queries.find(({ type }) => type === 'object_type')?.object_type === 'contact' ? 'contact' : 'lead';
      const since = queries.find(({ type }) => type === 'field_condition'), field = sort[0]?.field?.field_name ?? 'date_created';
      const from = Date.parse(since?.condition?.on_or_after?.value ?? '') || -Infinity;
      const found = sorted(held()[object === 'lead' ? 'leads' : 'contacts'] ?? [], field, sort[0]?.direction === 'desc').filter(item => moment(item, since?.field?.field_name ?? field) >= from);
      const start = Number(cursor ?? 0), data = found.slice(start, start + limit);
      // Only the fields that were asked for, and a contact's lead whether asked for or not.
      const named = new Set([...fields[object] ?? ['id'], ...(object === 'contact' ? ['lead_id'] : [])]);
      return Response.json({ data: data.map(item => ({ __object_type: object, ...Object.fromEntries(Object.entries(item).filter(([key]) => named.has(key))) })),
        cursor: start + data.length < found.length ? String(start + data.length) : null });
    }) }];
}
