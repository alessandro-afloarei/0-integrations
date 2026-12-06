import { apollo } from '../catalogue/apollo.js';
import type { Route } from '../testing.js';
import type { ApolloOrganization, ApolloPerson, ApolloProfile } from './apollo.js';

export type FakeApolloPerson = ApolloPerson & { email: string };
export type FakeApolloAccount = { profile: ApolloProfile; people: readonly FakeApolloPerson[]; organizations: readonly ApolloOrganization[] };
const BASE = apollo.http.baseUrl;

export function fakeApollo(data: { account: (apiKey: string) => FakeApolloAccount | null }): Route[] {
  const answer = async (request: Request, respond: (account: FakeApolloAccount, query: URLSearchParams) => Response) => {
    const account = data.account(request.headers.get('x-api-key') ?? '');
    if (!account) return new Response('Invalid API key. See https://docs.apollo.io/reference/authentication for how to authenticate.', { status: 401, headers: { 'content-type': 'text/plain' } });
    const query = new URL(request.url).searchParams;
    const body: unknown = request.method === 'POST' ? await request.json() : {};
    for (const [name, value] of Object.entries(typeof body === 'object' && body !== null ? body : {})) if (typeof value === 'string') query.set(name, value);
    return respond(account, query);
  };
  const same = (a: string | null | undefined, b: string | null) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
  return [
    { method: 'GET', url: `${BASE}/users/api_profile`, respond: request => answer(request, a => Response.json(a.profile)) },
    { method: 'POST', url: `${BASE}/people/match`, respond: request => answer(request, (a, q) => {
      const name = `${q.get('first_name') ?? ''} ${q.get('last_name') ?? ''}`;
      return Response.json({ person: a.people.find(c => same(c.email, q.get('email'))
        || (same(c.name, name) && (same(c.organization?.primary_domain, q.get('domain')) || same(c.organization?.name, q.get('organization_name'))))) ?? null });
    }) },
    { method: 'GET', url: `${BASE}/organizations/enrich`, respond: request => answer(request, (a, q) => {
      const org = a.organizations.find(c => same(c.primary_domain, q.get('domain')));
      return Response.json(org ? { organization: org } : {});
    }) },
  ];
}
