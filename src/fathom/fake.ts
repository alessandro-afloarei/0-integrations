import { fathom } from '../catalogue/fathom.js';
import type { Route } from '../testing.js';
import type { FathomMeeting, FathomTranscriptItem } from './fathom.js';

export type FakeFathomMeeting = FathomMeeting & { transcript: FathomTranscriptItem[] };
const BASE = fathom.http.baseUrl, PAGE = 10;

export function fakeFathom(data: { meetings: (apiKey: string) => readonly FakeFathomMeeting[] | null }): Route[] {
  const read = (request: Request) => data.meetings(request.headers.get('x-api-key') ?? '');
  const refused = () => Response.json({ message: 'Unauthorized' }, { status: 401 });
  return [
    { method: 'GET', url: `${BASE}/meetings`, respond: request => {
      const meetings = read(request);
      if (meetings === null) return refused();
      const q = new URL(request.url).searchParams, after = q.get('created_after'), recorder = q.get('recorded_by[]')?.toLowerCase();
      const listed = meetings.filter(m => (after === null || Date.parse(m.created_at) > Date.parse(after)) && (recorder === undefined || m.recorded_by.email.toLowerCase() === recorder))
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
      const offset = Number(q.get('cursor') ?? '0');
      return Response.json({ limit: PAGE, next_cursor: offset + PAGE < listed.length ? String(offset + PAGE) : null,
        items: listed.slice(offset, offset + PAGE).map(m => ({ ...m, transcript: undefined })) });
    } },
    { method: 'GET', url: /\/recordings\/\d+\/transcript$/u, respond: request => {
      const meetings = read(request);
      if (meetings === null) return refused();
      const meeting = meetings.find(m => m.recording_id === Number(new URL(request.url).pathname.split('/').at(-2)));
      return meeting ? Response.json({ transcript: meeting.transcript }) : Response.json({ message: 'Not found' }, { status: 404 });
    } },
  ];
}
