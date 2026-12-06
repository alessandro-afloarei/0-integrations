import { granola } from '../catalogue/granola.js';
import type { Route } from '../testing.js';
import type { GranolaNote } from './granola.js';

const NOTES = `${granola.http.baseUrl}/notes`;

export function fakeGranola(data: { notes: (apiKey: string) => readonly GranolaNote[] | null }): Route[] {
  const read = (request: Request) => data.notes((request.headers.get('authorization') ?? '').replace(/^Bearer /u, ''));
  const refused = () => Response.json({ message: 'Unauthorized' }, { status: 401 });
  return [
    { method: 'GET', url: NOTES, respond: request => {
      const notes = read(request);
      if (notes === null) return refused();
      const q = new URL(request.url).searchParams;
      const after = (value: string, field: string) => { const b = q.get(field); return b === null || Date.parse(value) > Date.parse(b); };
      return Response.json({ hasMore: false, cursor: null, notes: notes
        .filter(n => after(n.created_at, 'created_after') && after(n.updated_at, 'updated_after'))
        .map(({ id, title, owner, created_at, updated_at, deleted_at }) => ({ id, object: 'note', title, owner, created_at, updated_at, deleted_at })) });
    } },
    { method: 'GET', url: (url: URL) => url.origin + url.pathname.replace(/\/[^/]+$/u, '') === NOTES, respond: request => {
      const notes = read(request);
      if (notes === null) return refused();
      const id = decodeURIComponent(new URL(request.url).pathname.split('/').at(-1) ?? '');
      const note = notes.find(item => item.id === id);
      return note ? Response.json({ object: 'note', ...note }) : Response.json({ message: 'Not found' }, { status: 404 });
    } },
  ];
}
