import { attio } from '../catalogue/attio.js';
import { sameId, taskObjectMatches } from './identity.js';
import type { Route } from '../testing.js';
import type { AttioEmail, AttioMeeting, AttioMember, AttioNote, AttioRecord, AttioTask, AttioWorkspace } from './attio.js';

export type FakeAttioWorkspace = Omit<AttioWorkspace, 'scope'> & {
  records: Readonly<Record<string, readonly AttioRecord[]>>; notes: readonly AttioNote[]; members: readonly AttioMember[];
  tasks?: readonly AttioTask[]; emails?: readonly AttioEmail[]; meetings?: readonly AttioMeeting[];
};
const BASE = attio.http.baseUrl;
const QUERY = new RegExp(`^${BASE.replaceAll('.', '\\.')}/objects/([^/]+)/records/query$`, 'u');

export function fakeAttio(data: { workspace: (token: string) => FakeAttioWorkspace | null }): Route[] {
  const read = (request: Request) => data.workspace((request.headers.get('authorization') ?? '').replace(/^Bearer /u, ''));
  const refused = () => Response.json({ status_code: 401, type: 'auth_error', code: 'unauthorized', message: 'The API Key provided could not be found.' }, { status: 401 });
  const forbidden = () => Response.json({ status_code: 403, type: 'auth_error', code: 'insufficient_scopes' }, { status: 403 });
  const page = (items: readonly unknown[], offset: number, limit: number) => Response.json({ data: items.slice(offset, offset + limit) });
  return [
    { method: 'GET', url: `${BASE}/self`, respond: request => {
      const w = read(request);
      if (!w) return Response.json({ active: false });
      const scope = ['object_configuration:read record_permission:read note:read user_management:read',
        w.tasks && 'task:read', w.emails && 'email:read', w.meetings && 'meeting:read'].filter(Boolean).join(' ');
      return Response.json({ active: true, scope,
        token_type: 'Bearer', token_level: 'workspace', workspace_id: w.workspace_id, workspace_name: w.workspace_name, workspace_slug: w.workspace_slug });
    } },
    { method: 'POST', url: QUERY, async respond(request) {
      const w = read(request);
      if (!w) return refused();
      const records = w.records[decodeURIComponent(QUERY.exec(request.url)?.[1] ?? '')];
      if (!records) return Response.json({ status_code: 404, type: 'invalid_request_error', code: 'not_found', message: 'The referenced object was not found.' }, { status: 404 });
      const body = await request.json() as { filter?: { created_at?: { $gt?: string } }; limit?: number; offset?: number };
      const after = body.filter?.created_at?.$gt;
      return page(records.filter(r => after === undefined || Date.parse(r.created_at) > Date.parse(after))
        .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)), body.offset ?? 0, body.limit ?? 500);
    } },
    { method: 'GET', url: `${BASE}/notes`, respond: request => {
      const w = read(request);
      if (!w) return refused();
      const q = new URL(request.url).searchParams;
      return page(w.notes, Number(q.get('offset') ?? '0'), Number(q.get('limit') ?? '10'));
    } },
    { method: 'GET', url: `${BASE}/tasks`, respond: request => {
      const w = read(request);
      if (!w) return refused();
      const q = new URL(request.url).searchParams;
      if (!w.tasks) return forbidden();
      const object = q.get('linked_object'), id = q.get('linked_record_id');
      const tasks = w.tasks.filter(task => task.linked_records.some(link =>
        object !== null && sameId(link.target_record_id, id) && taskObjectMatches(link.target_object_id, object)));
      return page(tasks, Number(q.get('offset')), Number(q.get('limit') ?? 500));
    } },
    ...(['emails', 'meetings'] as const).map((kind): Route => ({ method: 'GET', url: `${BASE}/${kind}`, respond: request => {
      const w = read(request);
      if (!w) return refused();
      const q = new URL(request.url).searchParams;
      const object = q.get('linked_object'), id = q.get(kind === 'emails' ? 'linked_record_ids' : 'linked_record_id');
      if (!w[kind]) return forbidden();
      const items = w[kind].filter(row => row.linked_records.some(link =>
        (link.object_slug === object || sameId(link.object_id, object)) && sameId(link.record_id, id)));
      const offset = Number(q.get('cursor')), end = offset + Number(q.get('limit') ?? (kind === 'emails' ? 25 : 50));
      return Response.json({ data: items.slice(offset, end), pagination: { next_cursor: end < items.length ? String(end) : null } });
    } })),
    { method: 'GET', url: `${BASE}/workspace_members`, respond: request => { const w = read(request); return w ? Response.json({ data: w.members }) : refused(); } },
  ];
}
