import { lusha } from '../catalogue/lusha.js';
import type { Route } from '../testing.js';
import type { LushaCompany, LushaPerson, LushaUsage } from './lusha.js';

export type FakeLushaContact = LushaPerson & { email: string };
export type FakeLushaAccount = { credits: LushaUsage['credits']; contacts: readonly FakeLushaContact[]; companies: readonly LushaCompany[] };
type Wanted = { email?: string; linkedinUrl?: string; firstName?: string; lastName?: string; companyDomain?: string; domain?: string };

const BASE = lusha.http.baseUrl;
const bare = (domain: string | null | undefined) => domain?.toLowerCase().replace(/^www\./u, '');

export function fakeLusha(data: { account: (apiKey: string) => FakeLushaAccount | 'v3_not_enabled' | null }): Route[] {
  const answer = async (request: Request, respond: (account: FakeLushaAccount, wanted: Wanted[]) => Response) => {
    const account = data.account(request.headers.get('api_key') ?? '');
    if (account === null) return Response.json({ statusCode: 401, message: 'Invalid API key' }, { status: 401 });
    if (account === 'v3_not_enabled') return Response.json({ statusCode: 403, message: 'V3 API access is not enabled for your account' }, { status: 403 });
    const body = request.method === 'POST' ? await request.json() as { contacts?: Wanted[]; companies?: Wanted[] } : {};
    return respond(account, body.contacts ?? body.companies ?? []);
  };
  const batch = (found: readonly (object | undefined)[], miss: string) => {
    const matches = found.filter(Boolean).length;
    return Response.json({ results: found.map(m => m ?? { error: { code: 'NOT_FOUND', message: miss } }), billing: { creditsCharged: matches, resultsReturned: matches } });
  };
  return [
    { method: 'GET', url: `${BASE}/v3/account/usage`, respond: request => answer(request, a => Response.json({ credits: a.credits })) },
    { method: 'POST', url: `${BASE}/v3/contacts/search`, respond: request => answer(request, (a, wanted) => batch(wanted.map(item => {
      const c = a.contacts.find(x => (item.email !== undefined && x.email === item.email) || (item.linkedinUrl !== undefined && x.socialLinks?.linkedin === item.linkedinUrl)
        || (x.firstName === item.firstName && x.lastName === item.lastName && item.companyDomain !== undefined && bare(x.company?.domain) === bare(item.companyDomain)));
      return c && { ...c, email: undefined };
    }), 'Contact not found')) },
    { method: 'POST', url: `${BASE}/v3/companies/search-and-enrich`, respond: request => answer(request, (a, wanted) =>
      batch(wanted.map(item => a.companies.find(c => item.domain !== undefined && bare(c.domain) === bare(item.domain))), 'Company not found')) },
  ];
}
