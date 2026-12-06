import { z } from 'zod';
import { createClient } from '../http.js';
import { parseAnswer } from '../parse.js';
import { apollo } from '../catalogue/apollo.js';
import { count, orNull, text } from '../shapes.js';

export type ApolloProfile = { id: string; team_id: string; first_name: string | null; last_name: string | null; email: string | null };
export type ApolloOrganization = {
  id: string; name: string; primary_domain: string | null; website_url: string | null; linkedin_url: string | null;
  industry: string | null; estimated_num_employees: number | null; founded_year: number | null;
  annual_revenue_printed: string | null; short_description: string | null; city: string | null; state: string | null; country: string | null;
};
export type ApolloPerson = {
  id: string; name: string; title: string | null; headline: string | null; linkedin_url: string | null;
  city: string | null; state: string | null; country: string | null; match_confidence: 'high' | 'medium' | 'low' | null;
  organization: ApolloOrganization | null;
};
export type ApolloPersonQuery = { email?: string | undefined; firstName?: string | undefined; lastName?: string | undefined; domain?: string | undefined; organizationName?: string | undefined };
export type ApolloClient = {
  profile(): Promise<ApolloProfile>;
  person(query: ApolloPersonQuery): Promise<ApolloPerson | null>;
  organization(domain: string): Promise<ApolloOrganization | null>;
};

const profileSchema = z.object({ id: z.string().min(1), team_id: z.string().min(1), first_name: text, last_name: text, email: text });
const organizationSchema = z.object({ id: z.string().min(1), name: z.string(), primary_domain: text, website_url: text, linkedin_url: text,
  industry: text, estimated_num_employees: count, founded_year: count, annual_revenue_printed: text, short_description: text, city: text, state: text, country: text });
const personSchema = z.object({ id: z.string().min(1), name: z.string(), title: text, headline: text, linkedin_url: text,
  city: text, state: text, country: text, match_confidence: orNull(z.enum(['high', 'medium', 'low'])), organization: orNull(organizationSchema) });
const candidate = z.looseObject({ id: z.string().nullish(), match_confidence: z.string().nullish() }).nullish();
const matchSchema = z.object({ person: candidate });
const enrichSchema = z.object({ organization: candidate });

export function apolloClient(input: { apiKey: string; fetch: typeof fetch; minIntervalMs?: number }): ApolloClient {
  const http = createClient(apollo, { token: input.apiKey, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  return {
    profile: async () => parseAnswer(profileSchema, await http.json('/users/api_profile')),
    async person({ email, firstName, lastName, domain, organizationName }) {
      const json = Object.fromEntries(Object.entries({ email, first_name: firstName, last_name: lastName, domain, organization_name: organizationName }).filter(e => e[1] !== undefined));
      const { person } = parseAnswer(matchSchema, await http.json('/people/match', { method: 'POST', json, idempotent: true }));
      return person?.id && person.match_confidence !== 'none' ? parseAnswer(personSchema, person) : null;
    },
    async organization(domain) {
      const { organization } = parseAnswer(enrichSchema, await http.json('/organizations/enrich', { query: { domain } }));
      return organization?.id ? parseAnswer(organizationSchema, organization) : null;
    },
  };
}
