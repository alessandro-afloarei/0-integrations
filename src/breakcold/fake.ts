import { breakcold } from '../catalogue/breakcold.js';
import type { Route } from '../testing.js';
import type { BreakcoldField, BreakcoldFieldOption, BreakcoldMeeting, BreakcoldNote, BreakcoldObject, BreakcoldRecord, BreakcoldSegment, BreakcoldView, BreakcoldWorkspace } from './breakcold.js';

const API = new URL(breakcold.http.baseUrl);

export function fakeBreakcold(data: { workspaces: readonly BreakcoldWorkspace[]; objects: readonly BreakcoldObject[];
  fields: readonly BreakcoldField[]; views: (objectTypeId: string) => readonly BreakcoldView[];
  options: (fieldId: string) => readonly BreakcoldFieldOption[]; records: readonly BreakcoldRecord[];
  notes: readonly BreakcoldNote[]; meetings: readonly BreakcoldMeeting[]; segments: readonly BreakcoldSegment[];
  readable?: { notes?: readonly BreakcoldNote[]; meetings?: readonly BreakcoldMeeting[] } }): Route[] {
  const page = (items: readonly unknown[]) => Response.json({ data: items, pagination: { cursor: null, hasMore: false } });
  const found = (key: string, item: unknown) => item === undefined
    ? Response.json({ error: { code: 'not_found', message: 'Not found', requestId: 'fake' } }, { status: 404 }) : Response.json({ [key]: item });
  const get = (route: string, respond: (id: string, query: URLSearchParams) => Response): Route => {
    const pattern = new RegExp(`^${API.pathname}${route.replace('{id}', '([^/]+)')}$`, 'u');
    return { method: 'GET', url: (url: URL) => url.origin === API.origin && pattern.test(url.pathname), respond: request => {
      const url = new URL(request.url);
      return respond(decodeURIComponent(pattern.exec(url.pathname)?.[1] ?? ''), url.searchParams);
    } };
  };
  return [
    get('/workspaces', () => page(data.workspaces)),
    get('/crm/objects', (_id, q) => Response.json({ objects: data.objects.filter(o => o.workspaceId === q.get('workspaceId')) })),
    get('/crm/objects/{id}/fields', id => Response.json({ fields: data.fields.filter(f => f.objectTypeId === id) })),
    get('/crm/objects/{id}/views', id => Response.json({ views: data.views(id) })),
    get('/crm/fields/{id}/options', id => Response.json({ options: data.options(id) })),
    get('/records', (_id, q) => page(data.records.filter(r => r.workspaceId === q.get('workspaceId') && r.objectTypeSlug === q.get('objectTypeSlug') && String(r.isArchived) === q.get('archived')))),
    get('/records/{id}', id => found('record', data.records.find(r => r.id === id))),
    get('/records/{id}/notes', id => page(data.notes.filter(n => n.recordId === id))),
    get('/notes/{id}', id => found('note', data.notes.find(n => n.id === id) ?? data.readable?.notes?.find(n => n.id === id))),
    get('/meetings', (_id, q) => page(data.meetings.filter(m => m.workspaceId === q.get('workspaceId') && m.hasTranscript))),
    get('/meetings/{id}', id => found('meeting', data.meetings.find(m => m.id === id) ?? data.readable?.meetings?.find(m => m.id === id))),
    get('/meetings/{id}/transcript', id => page(data.segments.filter(s => s.meetingId === id))),
  ];
}
