import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { hubspot } from '../catalogue/hubspot.js';
import type { Route } from '../testing.js';
import type { HubSpotActivity, HubSpotActivityType, HubSpotObject, HubSpotRecord, HubSpotStageRevision } from './hubspot.js';

type DealCompanies = Readonly<Record<string, string | readonly { id: string; primary?: boolean }[]>>;
export type HubSpotFakeData = {
  client: { clientId: string; clientSecret: string }; redirectUri: string; hubId: number;
  grantedScopes?: readonly string[] | null;
  companies: readonly HubSpotRecord[]; contacts: readonly HubSpotRecord[]; deals: readonly HubSpotRecord[]; notes?: readonly HubSpotRecord[];
  dealCompanies: DealCompanies; dealContacts?: Readonly<Record<string, readonly string[]>>;
  dealStageHistory?: Readonly<Record<string, readonly HubSpotStageRevision[]>>;
  activities?: Partial<Record<HubSpotActivityType, {
    records: readonly HubSpotActivity[];
    associations: Partial<Record<HubSpotObject, Readonly<Record<string, readonly string[]>>>>;
  }>>;
  pipelines: readonly (Readonly<Record<string, unknown>> & { id: string; label: string; stages: readonly (Readonly<Record<string, unknown>> & { id: string; label: string })[] })[];
  owners: readonly { id: string; email: string; firstName: string; lastName: string; archived?: boolean }[];
  /** The names of the account's properties: those its records have, where an object is left out. */
  properties?: Partial<Record<HubSpotObject | 'notes' | 'tasks' | 'calls' | 'meetings', readonly string[]>>;
  /** The kinds of record the account made itself, by type id, such as `2-3465404`. `properties` are the names on the property list: by default those its records have. */
  customObjects?: Readonly<Record<string, { name: string; label: string; records: readonly HubSpotRecord[]; properties?: readonly string[] }>>;
  cohort?: { deals: readonly HubSpotRecord[]; companies: readonly HubSpotRecord[]; contacts: readonly HubSpotRecord[];
    dealCompanies: DealCompanies; dealContacts: Readonly<Record<string, readonly string[]>> };
};

const filterSchema = z.object({ propertyName: z.string(), operator: z.string(), value: z.string() });
const searchBodySchema = z.object({ filterGroups: z.array(z.object({ filters: z.array(filterSchema) })).optional(), limit: z.number(), after: z.string().optional() });
const batchSchema = z.object({ inputs: z.array(z.object({ id: z.string(), after: z.string().optional() })), propertiesWithHistory: z.array(z.string()).optional() });
const OBJECTS: readonly HubSpotObject[] = ['companies', 'contacts', 'deals'];
// What is searched and has a property list. The tasks, calls and meetings are the records of those activities, whose batch read is with the other activities'.
const SEARCHED = [...OBJECTS, 'notes', 'tasks', 'calls', 'meetings'] as const;
const READ = [...OBJECTS, 'notes'] as const;
const searched = (data: HubSpotFakeData, object: typeof SEARCHED[number]): readonly HubSpotRecord[] =>
  (object === 'tasks' || object === 'calls' || object === 'meetings' ? data.activities?.[object]?.records : data[object]) ?? [];
const ACTIVITIES: readonly HubSpotActivityType[] = ['emails', 'communications', 'meetings', 'calls', 'tasks'];

// The records a search finds, in the order of their ids: https://developers.hubspot.com/docs/api-reference/latest/crm/search-the-crm, read 2026-12-25.
function found(records: readonly HubSpotRecord[], { filterGroups, limit, after }: z.infer<typeof searchBodySchema>): Response {
  const matching = records.filter(r => (filterGroups?.[0]?.filters ?? []).every(f => f.propertyName === 'hs_object_id' ? Number(r.id) > Number(f.value) : Date.parse(r.updatedAt) >= Number(f.value)))
    .sort((a, b) => Number(a.id) - Number(b.id));
  const offset = Number(after ?? 0), end = offset + limit;
  if (end > 10_000) return Response.json({ status: 'error', category: 'VALIDATION_ERROR' }, { status: 400 });
  return Response.json({ total: matching.length, results: matching.slice(offset, end), ...(end < matching.length ? { paging: { next: { after: String(end) } } } : {}) });
}
const listed = (records: readonly HubSpotRecord[], names?: readonly string[]) =>
  (names ?? [...new Set(records.flatMap(record => Object.keys(record.properties)))]).map(name => ({ name, label: name, type: 'string', options: [] }));

export function fakeHubSpot(input: HubSpotFakeData | (() => HubSpotFakeData)): Route[] {
  const readData = () => typeof input === 'function' ? input() : input;
  const data = readData(), redirectUri = data.redirectUri;
  if (!URL.canParse(redirectUri)) throw new TypeError('fake_redirect_uri_invalid');
  const registered = new URL(redirectUri);
  if (!['https:', 'http:'].includes(registered.protocol) || registered.username || registered.password || redirectUri.includes('#')) throw new TypeError('fake_redirect_uri_invalid');
  const codes = new Set<string>();
  type FixtureGrant = { token: string; revoked: boolean };
  const refreshTokens = new Map<string, FixtureGrant>();
  const refreshBase = `fixture-refresh-${createHash('sha256').update(JSON.stringify([data.client.clientId, data.hubId])).digest('hex')}`;
  let portalGrant: FixtureGrant | undefined, nextCode = 0, issued = 0;
  const fixtureRefresh = (token: string) => token === 'fixture-refresh' || token === refreshBase
    || (token.startsWith(`${refreshBase}-`) && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u.test(token.slice(refreshBase.length + 1)));
  const validClient = (form: URLSearchParams) => form.get('client_id') === data.client.clientId && form.get('client_secret') === data.client.clientSecret;
  const invalidClient = () => Response.json({ error: 'invalid_client' }, { status: 401 });
  const namespace = randomUUID();
  const route = (method: string, path: string, respond: Route['respond']): Route => ({ method, url: `${hubspot.http.baseUrl}${path}`, respond });
  const results = (items: readonly unknown[]) => Response.json({ results: items });
  const batch = (items: readonly unknown[]) => Response.json({ status: 'COMPLETE', results: items });
  const idsIn = async (request: Request) => batchSchema.parse(await request.json()).inputs.map(i => i.id);
  const activityLinks = async (request: Request, byId: ReadonlyMap<string, readonly string[]>) => {
    const { inputs } = batchSchema.parse(await request.json());
    return batch(inputs.map(({ id, after }) => {
      const ids = byId.get(id) ?? [], offset = Number(after ?? 0), end = offset + 500;
      return { from: { id }, to: ids.slice(offset, end).map(toObjectId => ({ toObjectId })),
        ...(end < ids.length ? { paging: { next: { after: String(end) } } } : {}) };
    }));
  };
  return [
    { method: 'GET', url: 'https://app.hubspot.com/oauth/authorize', respond(request) {
      const params = new URL(request.url).searchParams;
      const [clientId, state] = [params.get('client_id'), params.get('state')];
      const scopes = new Set((params.get('scope') ?? '').split(/\s+/u));
      if (params.get('redirect_uri') !== redirectUri || clientId !== data.client.clientId || !state?.trim() || !hubspot.scopes.default.every(s => scopes.has(s))) return new Response(null, { status: 400 });
      const code = `fixture-code-${namespace}-${String(++nextCode)}`;
      codes.add(code);
      const back = new URL(redirectUri);
      back.searchParams.set('state', state);
      back.searchParams.set('code', code);
      return Response.redirect(back, 302);
    } },
    route('POST', '/oauth/2026-03/token', async request => {
      const form = new URLSearchParams(await request.text());
      if (!validClient(form)) return invalidClient();
      const grantType = form.get('grant_type');
      if (grantType !== 'authorization_code' && grantType !== 'refresh_token') return Response.json({ error: 'unsupported_grant_type' }, { status: 400 });
      const invalidGrant = () => Response.json({ error: 'invalid_grant', status: 'BAD_REFRESH_TOKEN' }, { status: 400 });
      const refreshToken = form.get('refresh_token');
      if (grantType === 'authorization_code') {
        const code = form.get('code') ?? '';
        if (!codes.has(code) || form.get('redirect_uri') !== redirectUri) return invalidGrant();
        codes.delete(code);
        if (!portalGrant || portalGrant.revoked) portalGrant = { token: portalGrant ? `${refreshBase}-${randomUUID()}` : refreshBase, revoked: false };
      } else {
        if (!refreshToken || !fixtureRefresh(refreshToken) || refreshTokens.get(refreshToken)?.revoked) return invalidGrant();
        if (!portalGrant || portalGrant.revoked) portalGrant = { token: refreshToken, revoked: false };
        refreshTokens.set(refreshToken, portalGrant);
      }
      issued += 1;
      refreshTokens.set(portalGrant.token, portalGrant);
      return Response.json({ token_type: 'bearer', access_token: `fixture-access-${namespace}-${String(issued)}`, expires_in: 1800,
        refresh_token: portalGrant.token, hub_id: data.hubId, scopes: readData().grantedScopes });
    }),
    route('POST', '/oauth/2026-03/token/revoke', async request => {
      const form = new URLSearchParams(await request.text());
      if (!validClient(form)) return invalidClient();
      const grant = refreshTokens.get(form.get('token') ?? '');
      if (!grant) return Response.json({ error: 'invalid_token' }, { status: 400 });
      grant.revoked = true;
      return new Response(null, { status: 200 });
    }),
    route('GET', '/account-info/2026-09/details', () => Response.json({ portalId: data.hubId })),
    ...SEARCHED.map(object => route('POST', `/crm/objects/2026-09/${object}/search`, async request => {
      const data = readData();
      const search = searchBodySchema.parse(await request.json());
      const filters = search.filterGroups?.[0]?.filters ?? [];
      if (object === 'deals' && filters.some(f => f.propertyName === 'hs_is_closed')) {
        const since = Number(filters.find(f => f.propertyName === 'closedate')?.value ?? 0);
        const closed = (data.cohort?.deals ?? []).filter(d => Date.parse(d.properties.closedate ?? '') >= since).sort((a, b) => Date.parse(b.properties.closedate ?? '') - Date.parse(a.properties.closedate ?? ''));
        return Response.json({ total: closed.length, results: closed.slice(0, search.limit) });
      }
      return found(searched(data, object), search);
    })),
    route('GET', '/crm-object-schemas/2026-09/schemas', () => results(Object.entries(readData().customObjects ?? {})
      .map(([objectTypeId, { name, label }]) => ({ id: objectTypeId, objectTypeId, name, fullyQualifiedName: `p${String(data.hubId)}_${name}`, labels: { singular: label, plural: label } })))),
    // A kind of record the account made, under its type id. One it does not have is not found.
    ...(['search', 'batch/read', 'properties'] as const).map((what): Route => ({ method: what === 'properties' ? 'GET' : 'POST',
      url: what === 'properties' ? /^https:\/\/api\.hubapi\.com\/crm\/properties\/2026-09\/[1-9]\d*-\d+$/u : new RegExp(`^https://api\\.hubapi\\.com/crm/objects/2026-09/[1-9]\\d*-\\d+/${what}$`, 'u'),
      async respond(request) {
        const own = readData().customObjects?.[/[1-9]\d*-\d+(?=\/|$)/u.exec(new URL(request.url).pathname.split('/2026-09/')[1] ?? '')?.[0] ?? ''];
        if (!own) return Response.json({ status: 'error', category: 'OBJECT_NOT_FOUND' }, { status: 404 });
        if (what === 'properties') return results(listed(own.records, own.properties));
        const body: unknown = await request.json();
        if (what === 'search') return found(own.records, searchBodySchema.parse(body));
        const ids = new Set(batchSchema.parse(body).inputs.map(({ id }) => id));
        return results(own.records.filter(({ id }) => ids.has(id)));
      } })),
    route('POST', '/crm/associations/2026-09/deals/companies/batch/read', async request => {
      const data = readData();
      return batch((await idsIn(request)).flatMap(id => {
        const companies = data.dealCompanies[id] ?? data.cohort?.dealCompanies[id] ?? [];
        if (typeof companies === 'string') return [{ from: { id }, to: [{ toObjectId: Number(companies) }] }];
        const unlabeled = { category: 'HUBSPOT_DEFINED', typeId: 341, label: null };
        return companies.length === 0 ? [] : [{ from: { id }, to: companies.map(c => ({ toObjectId: Number(c.id),
          associationTypes: c.primary ? [{ category: 'HUBSPOT_DEFINED', typeId: 5, label: 'Primary' }, unlabeled] : [unlabeled] })) }];
      }));
    }),
    route('POST', '/crm/associations/2026-09/deals/contacts/batch/read', async request => {
      const data = readData();
      return batch((await idsIn(request)).flatMap(id => {
        const contacts = data.dealContacts?.[id] ?? data.cohort?.dealContacts[id] ?? [];
        return contacts.length === 0 ? [] : [{ from: { id }, to: contacts.map(c => ({ toObjectId: Number(c) })) }];
      }));
    }),
    ...ACTIVITIES.flatMap(kind => OBJECTS.flatMap(object => {
      const links = () => Object.entries(readData().activities?.[kind]?.associations[object] ?? {});
      return [
        route('POST', `/crm/associations/2026-09/${object}/${kind}/batch/read`, request => activityLinks(request, new Map(links()))),
        route('POST', `/crm/associations/2026-09/${kind}/${object}/batch/read`, request => {
          const byActivity = new Map<string, string[]>();
          for (const [record, activities] of links()) for (const id of activities) {
            const records = byActivity.get(id) ?? [];
            records.push(record);
            byActivity.set(id, records);
          }
          return activityLinks(request, byActivity);
        }),
      ];
    })),
    ...ACTIVITIES.map(kind => route('POST', `/crm/objects/2026-09/${kind}/batch/read`, async request => {
      const ids = new Set(await idsIn(request));
      return batch(readData().activities?.[kind]?.records.filter(row => ids.has(row.id)) ?? []);
    })),
    ...READ.map(object => route('POST', `/crm/objects/2026-09/${object}/batch/read`, async request => {
      const data = readData(), body = batchSchema.parse(await request.json());
      if (body.propertiesWithHistory?.length && body.inputs.length > 50) {
        return Response.json({ status: 'error', category: 'VALIDATION_ERROR',
          message: 'The maximum number of inputs supported in a batch request for property histories is 50. Please reduce the number of items and try again.' }, { status: 400 });
      }
      const ids = new Set(body.inputs.map(i => i.id));
      const records = [...data[object] ?? [], ...(object === 'notes' ? [] : data.cohort?.[object] ?? [])].filter(r => ids.has(r.id));
      if (object !== 'deals' || !body.propertiesWithHistory?.includes('dealstage')) return results(records);
      return results(records.map(r => ({ ...r, propertiesWithHistory: { dealstage: data.dealStageHistory?.[r.id] ?? [] } })));
    })),
    ...SEARCHED.map(object => route('GET', `/crm/properties/2026-09/${object}`, () => {
      const data = readData();
      return results(listed(searched(data, object), data.properties?.[object]));
    })),
    route('GET', '/crm/pipelines/2026-09/deals', () => results(readData().pipelines)),
    // The live owners, or with `archived=true` only the archived ones, a page at a time: `after` is how many came before.
    route('GET', '/crm/owners/2026-09', request => {
      const query = new URL(request.url).searchParams, start = Number(query.get('after') ?? 0), end = start + Number(query.get('limit') ?? 100);
      const listed = readData().owners.filter(({ archived = false }) => archived === (query.get('archived') === 'true'));
      return Response.json({ results: listed.slice(start, end).map(owner => ({ archived: false, ...owner })), ...(end < listed.length && { paging: { next: { after: String(end) } } }) });
    }),
  ];
}
