import type { Route } from '../testing.js';

type Item = Readonly<Record<string, unknown>> & { id: number };
export type FakePipedriveAccount = { companyDomain: string; apiToken: string; persons?: readonly Item[]; organizations?: readonly Item[]; deals?: readonly Item[]; stages?: readonly Item[]; activities?: readonly Item[]; notes?: readonly Item[]; users?: readonly Item[] };

/**
 * An account reached with a company domain and an API token: the sign-in check, the lists `pipedriveCrm` reads, with `limit`, `cursor` and `updated_since`,
 * its notes, by position, and its users, in one answer.
 * Pass a function to change what the account holds between requests.
 */
export function fakePipedrive(input: FakePipedriveAccount | (() => FakePipedriveAccount)): Route[] {
  const account = () => (typeof input === 'function' ? input() : input);
  const at = (path: string) => ({ origin, pathname }: URL) => origin === `https://${account().companyDomain}.pipedrive.com` && pathname === `/api${path}`;
  const signedIn = (request: Request, answer: () => Response) => (request.headers.get('x-api-token') === account().apiToken ? answer()
    : Response.json({ success: false, error: 'unauthorized access', errorCode: 401 }, { status: 401 }));
  const list = (name: 'persons' | 'organizations' | 'deals' | 'stages' | 'activities'): Route => ({ method: 'GET', url: at(`/v2/${name}`), respond: request => signedIn(request, () => {
    const query = new URL(request.url).searchParams, since = Date.parse(query.get('updated_since') ?? '') || 0;
    // In the order of the ids, each page after the last id of the one before.
    const left = [...account()[name] ?? []].sort((a, b) => a.id - b.id)
      .filter(item => item.id > Number(query.get('cursor') ?? 0) && (Date.parse(String(item.update_time)) || 0) >= since);
    const data = left.slice(0, Number(query.get('limit') ?? 100));
    return Response.json({ success: true, data, additional_data: { next_cursor: left.length > data.length ? String(data.at(-1)?.id) : null } });
  }) });
  return [{ method: 'GET', url: at('/v1/users/me'), respond: request => signedIn(request, () => Response.json({ success: true, data: { id: 1, company_id: 1, name: 'Fake user' } })) },
    list('persons'), list('organizations'), list('deals'), list('stages'), list('activities'),
    // The notes, by position in the order of their ids, with `start`, `limit` and `updated_since`. A page with no note has `null` for its list.
    { method: 'GET', url: at('/v1/notes'), respond: request => signedIn(request, () => {
      const query = new URL(request.url).searchParams, since = Date.parse(query.get('updated_since') ?? '') || 0, start = Number(query.get('start') ?? 0);
      const found = [...account().notes ?? []].sort((a, b) => a.id - b.id).filter(note => (Date.parse(`${String(note.update_time).replace(' ', 'T')}Z`) || 0) >= since);
      const data = found.slice(start, start + Number(query.get('limit') ?? 100)), more = start + data.length < found.length;
      return Response.json({ success: true, data: data.length > 0 ? data : null,
        additional_data: { pagination: { start, limit: Number(query.get('limit') ?? 100), more_items_in_collection: more, ...(more && { next_start: start + data.length }) } } });
    }) },
    { method: 'GET', url: at('/v1/users'), respond: request => signedIn(request, () => Response.json({ success: true, data: account().users ?? [] })) }];
}
