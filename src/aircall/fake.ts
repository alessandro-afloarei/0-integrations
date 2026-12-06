import { aircall } from '../catalogue/aircall.js';
import type { Route } from '../testing.js';
import type { AircallCall, AircallUtterance } from './aircall.js';

export type FakeAircallCall = AircallCall & { transcript: AircallUtterance[] | 'none' | 'ai_assist_required' };
const BASE = aircall.http.baseUrl;

export function fakeAircall(data: { account: (credentials: string) => { name: string; calls: readonly FakeAircallCall[] } | null }): Route[] {
  const read = (request: Request) => data.account(Buffer.from((request.headers.get('authorization') ?? '').replace(/^Basic /u, ''), 'base64').toString('utf8'));
  const refused = () => Response.json({ error: 'Unauthorized', troubleshoot: 'Check your API key' }, { status: 401 });
  return [
    { method: 'GET', url: `${BASE}/company`, respond: request => {
      const account = read(request);
      return account ? Response.json({ company: { name: account.name, users_count: 1, numbers_count: 1 } }) : refused();
    } },
    { method: 'GET', url: `${BASE}/calls`, respond: request => {
      const account = read(request);
      if (!account) return refused();
      const q = new URL(request.url).searchParams;
      const [from, perPage, page] = [Number(q.get('from') ?? '0'), Number(q.get('per_page') ?? '20'), Number(q.get('page') ?? '1')];
      const listed = account.calls.filter(c => c.started_at >= from).sort((a, b) => a.started_at - b.started_at);
      const next = page * perPage < listed.length ? `${BASE}/calls?order=asc&page=${String(page + 1)}&per_page=${String(perPage)}` : null;
      return Response.json({ meta: { count: Math.min(perPage, listed.length), total: listed.length, current_page: page, per_page: perPage, next_page_link: next, previous_page_link: null },
        calls: listed.slice((page - 1) * perPage, page * perPage).map(c => ({ ...c, transcript: undefined })) });
    } },
    { method: 'GET', url: /\/calls\/\d+\/transcription$/u, respond: request => {
      const account = read(request);
      if (!account) return refused();
      const id = Number(new URL(request.url).pathname.split('/').at(-2));
      const call = account.calls.find(c => c.id === id);
      if (call?.transcript === 'ai_assist_required') return Response.json({ error: 'Forbidden', troubleshoot: 'company cannot access this feature' }, { status: 403 });
      if (!call || call.transcript === 'none') return Response.json({ error: 'Not found', troubleshoot: 'Transcription not found.' }, { status: 404 });
      return Response.json({ transcription: { id, call_id: id, type: 'call', content: { language: 'en', utterances: call.transcript } } });
    } },
  ];
}
