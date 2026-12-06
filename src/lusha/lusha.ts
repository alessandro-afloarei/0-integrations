import { z } from 'zod';
import { ProviderHttpError } from '../errors.js';
import { createClient } from '../http.js';
import { parseAnswer } from '../parse.js';
import { lusha } from '../catalogue/lusha.js';
import { count, orNull, text } from '../shapes.js';

export type LushaUsage = { credits: { total: number; used: number; remaining: number } };
export type LushaLocation = { country: string | null; state: string | null; city: string | null };
export type LushaPerson = {
  id: string; firstName: string | null; lastName: string | null;
  jobTitle: { title: string | null; seniority: string | null } | null;
  company: { id: string | null; name: string | null; domain: string | null; industry: string | null } | null;
  location: LushaLocation | null; socialLinks: { linkedin: string | null } | null;
};
export type LushaCompany = {
  id: string; name: string; domain: string | null; description: string | null; companyType: string | null; yearFounded: number | null;
  employeeCount: { exact: number | null; min: number | null; max: number | null } | null;
  industry: string | null; subIndustry: string | null; location: LushaLocation | null;
  socialLinks: { linkedin: string | null } | null; revenueRange: { min: number | null; max: number | null } | null;
};
export type LushaLookup<T> = { match: T | null; creditsCharged: number | null };
export type LushaPersonQuery = { email: string } | { linkedinUrl: string } | { firstName: string; lastName: string; companyDomain: string };
export type LushaClient = {
  usage(): Promise<LushaUsage>;
  person(query: LushaPersonQuery): Promise<LushaLookup<LushaPerson>>;
  company(domain: string): Promise<LushaLookup<LushaCompany>>;
};

const location = orNull(z.object({ country: text, state: text, city: text }));
const socialLinks = orNull(z.object({ linkedin: text }));
const personSchema = z.object({ id: z.string().min(1), firstName: text, lastName: text,
  jobTitle: orNull(z.object({ title: text, seniority: text })),
  company: orNull(z.object({ id: text, name: text, domain: text, industry: text })), location, socialLinks });
const companySchema = z.object({ id: z.string().min(1), name: z.string(), domain: text, description: text, companyType: text,
  yearFounded: count, employeeCount: orNull(z.object({ exact: count, min: count, max: count })), industry: text,
  subIndustry: text, location, socialLinks, revenueRange: orNull(z.object({ min: count, max: count })) });
const usageSchema = z.object({ credits: z.object({ total: z.number(), used: z.number(), remaining: z.number() }) });
const batchSchema = z.object({ results: z.array(z.looseObject({ error: z.object({ code: z.string() }).optional() })),
  billing: z.object({ creditsCharged: z.number().optional() }).nullish() });
const NO_MATCH = new Set(['NOT_FOUND', 'COMPLIANCE_RESTRICTED']);

export function lushaClient(input: { apiKey: string; fetch: typeof fetch; minIntervalMs?: number }): LushaClient {
  const http = createClient(lusha, { token: input.apiKey, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  async function lookup<T>(path: string, json: unknown, schema: z.ZodType<T>): Promise<LushaLookup<T>> {
    const { results: [result], billing } = parseAnswer(batchSchema, await http.json(path, { method: 'POST', json, idempotent: true }));
    if (result?.error && !NO_MATCH.has(result.error.code)) throw new ProviderHttpError('unavailable', null, 'enrich_failed');
    return { match: result && !result.error ? parseAnswer(schema, result) : null, creditsCharged: billing?.creditsCharged ?? null };
  }
  return {
    usage: async () => parseAnswer(usageSchema, await http.json('/v3/account/usage')),
    person: query => lookup('/v3/contacts/search', { contacts: [query] }, personSchema),
    company: domain => lookup('/v3/companies/search-and-enrich', { companies: [{ domain }] }, companySchema),
  };
}
