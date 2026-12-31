import { z } from 'zod';
import { createClient, type HttpClient } from '../http.js';
import { responseJson } from '../http-response.js';
import { hubspot } from '../catalogue/hubspot.js';
import { address, atMost, day, filled, lines, not, number, put, putEach, putNew, text, texts, time, type CrmField, type CrmFieldList, type CrmFielded, type CrmForming, type CrmObjectList, type CrmRaw, type CrmReader, type CrmShape, type CrmStream, type CrmValues, type CrmWriting } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { paginate, type Page } from '../paginate.js';
import { instant, walk } from '../paging.js';
import { isRecord, parseJson } from '../rules.js';
import { datetime } from '../shapes.js';
import { passStart, type CustomSource, type CustomStream, type Source } from '../sync-source.js';

export type HubSpotObject = 'companies' | 'contacts' | 'deals';
export type HubSpotRecord = { id: string; properties: Record<string, string | null>; updatedAt: string };
const ACTIVITY_TYPES = ['emails', 'communications', 'meetings', 'calls', 'tasks'] as const;
export type HubSpotActivityType = typeof ACTIVITY_TYPES[number];
export type HubSpotActivity = HubSpotRecord & { createdAt: string };
export type HubSpotEmailHeaders = {
  from: string | null; sender: string | null; to: (string | null)[] | null; cc: (string | null)[] | null;
  bccCount: number | null; complete: boolean;
};
export type HubSpotStageRevision = { value: string; timestamp: string; sourceType?: string };
export type HubSpotOwner = { id: string; email: string; name: string };
export type HubSpotClient = ReturnType<typeof hubspotClient>;

const DATE_PROPERTY: Record<HubSpotObject, string> = { companies: 'hs_lastmodifieddate', contacts: 'lastmodifieddate', deals: 'hs_lastmodifieddate' };
// What `hubspotCrm` reads by search. A note, a task, a call and a meeting are objects like the three, under the same paths:
// https://developers.hubspot.com/docs/api-reference/latest/crm/objects/notes/get-notes and .../tasks, .../calls and .../meetings, read 2026-12-28.
type Searched = HubSpotObject | 'notes' | 'tasks' | 'calls' | 'meetings';
const CHANGED: Record<Searched, string> = { ...DATE_PROPERTY, notes: 'hs_lastmodifieddate', tasks: 'hs_lastmodifieddate', calls: 'hs_lastmodifieddate',
  meetings: 'hs_lastmodifieddate' };
// The type id of an object the account made, as `2-3465404`. Those of HubSpot's own objects begin with 0. One is searched and read as the others are:
// https://developers.hubspot.com/docs/api-reference/latest/crm/objects/custom-objects/guide, read 2026-12-31.
type OwnType = `${number}-${number}`;
const isOwnType = (object: string): object is OwnType => /^[1-9]\d*-\d+$/u.test(object);
type BatchInput = { id: string; after?: string };
const PAGE_SIZE = 200, ASSOCIATION_BATCH = 1_000, READ_BATCH = 100, HISTORY_BATCH = 50, PRIMARY_COMPANY_TYPE = 5;

const hubspotRecordSchema = z.object({ id: z.string(), properties: z.record(z.string(), z.string().nullable()), updatedAt: z.string() });
const searchSchema = z.object({ total: z.number(), results: z.array(hubspotRecordSchema), paging: z.object({ next: z.object({ after: z.string() }).optional() }).optional() });
const propertiesSchema = z.object({ results: z.array(z.object({ name: z.string() })) });
const batchReadSchema = z.object({ results: z.array(hubspotRecordSchema) });
// A sync keeps what HubSpot sent, so here a record's other keys stay. The only error it accepts is that of ids that are gone. The reference states a 207 whose
// errors have a category and lists of strings as context: https://developers.hubspot.com/docs/api-reference/latest/crm/objects/contacts/batch/get-contacts.
// It does not name this category or `ids`. Answers posted on HubSpot's forum have both: https://community.hubspot.com/t/method-for-batch-retrieval-of-deals-is-vague/35446.
// So did a real account, on 2026-12-27 (e2e/sync-live.e2e.ts).
// Both read 2026-12-25.
const syncReadSchema = z.object({ results: z.array(hubspotRecordSchema.loose()),
  errors: z.array(z.object({ category: z.literal('OBJECT_NOT_FOUND'), context: z.object({ ids: z.array(z.string()) }) })).default([]) });
const stageHistorySchema = z.object({ results: z.array(z.object({ id: z.string(),
  propertiesWithHistory: z.object({ dealstage: z.array(z.object({ value: z.string(), timestamp: datetime, sourceType: z.string().optional() })).nullish() }).nullish() })) });
const completeBatch = z.object({ status: z.literal('COMPLETE'), errors: z.array(z.unknown()).max(0).optional(), numErrors: z.literal(0).optional() });
const activitySchema = hubspotRecordSchema.extend({ id: z.string().min(1), createdAt: datetime, updatedAt: datetime });
const activitiesSchema = completeBatch.extend({ results: z.array(activitySchema) });
const associationSchema = z.object({ toObjectId: z.union([z.number().int().positive(), z.string().regex(/^\S+$/u)]),
  associationTypes: z.array(z.object({ category: z.unknown().optional(), typeId: z.unknown().optional() })).nullish() });
const associationsSchema = completeBatch.extend({ results: z.array(z.object({
  from: z.object({ id: z.string().min(1) }), to: z.array(associationSchema),
  paging: z.object({ next: z.object({ after: z.string().regex(/\S/u) }) }).optional(),
})) });
const accountSchema = z.object({ portalId: z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/u)]) });
const pipelinesSchema = z.object({ results: z.array(z.object({ stages: z.array(z.object({ id: z.string(), label: z.string() })) })) });
const ownersSchema = z.object({ results: z.array(z.unknown()) });
const ownerSchema = z.object({ id: z.string(), email: z.string().nullish(), firstName: z.string().optional(), lastName: z.string().optional() });
const stagePipelinesSchema = z.object({ results: z.array(z.object({ id: z.string().min(1), stages: z.array(z.object({ id: z.string().min(1) }).loose()) }).loose()) });
const ownerPageSchema = z.object({ results: z.array(z.object({ id: z.string().min(1) }).loose()), paging: z.object({ next: z.object({ after: z.string().min(1) }).optional() }).optional() });

function emailAddress(person: unknown): string | null {
  if (!isRecord(person) || typeof person.email !== 'string' || /\p{Cc}/u.test(person.email)) return null;
  const raw = person.email.trim();
  const email = /^(?:"[^"@<>]*" *|[^"@,;:<>]*)<([^<>]+)>$/u.exec(raw)?.[1] ?? raw;
  return email.length <= 254 && email.indexOf('@') <= 64 && z.regexes.email.test(email) && z.regexes.html5Email.test(email)
    ? email.toLowerCase() : null;
}

// JSON.parse keeps the last value for duplicate keys, which could hide an earlier recipient list.
function repeatedField(json: string): boolean {
  const objects: Set<string>[] = [];
  for (const [token, literal, colon] of json.matchAll(/[{}]|("(?:[^"\\]|\\.)*")(\s*:)?/gu)) {
    if (token === '{') objects.push(new Set());
    else if (token === '}') objects.pop();
    else if (literal && colon) {
      const fields = objects.at(-1), key = parseJson(literal);
      if (!fields || typeof key !== 'string' || fields.has(key)) return true;
      fields.add(key);
    }
  }
  return false;
}

export function parseEmailHeaders(value: string | null | undefined): HubSpotEmailHeaders {
  const raw = typeof value === 'string' ? value : '';
  const parsed = parseJson(raw);
  const headers = isRecord(parsed) && !repeatedField(raw) ? parsed : {};
  const from = emailAddress(headers.from), sender = emailAddress(headers.sender);
  const to = Array.isArray(headers.to) ? headers.to.map(emailAddress) : null;
  const cc = Array.isArray(headers.cc) ? headers.cc.map(emailAddress) : null;
  const bcc = Array.isArray(headers.bcc) ? headers.bcc : null;
  const complete = from !== null && (headers.sender === undefined || sender === from)
    && to !== null && !to.includes(null) && cc !== null && !cc.includes(null)
    && bcc !== null && bcc.every(person => emailAddress(person) !== null);
  return { from, sender, to, cc, bccCount: bcc?.length ?? null, complete };
}

const caller = (http: Pick<HttpClient, 'request'>, signal?: AbortSignal) =>
  async <T>(path: string, schema: z.ZodType<T>, body?: unknown, query: Record<string, string> = {}): Promise<T> => {
    const response = await http.request(path, { query, ...(body === undefined ? {} : { method: 'POST', json: body, idempotent: true }), ...(signal ? { signal } : {}) });
    if (response.status === 207) throw new ProviderHttpError('invalid_response', response.status);
    return parseAnswer(schema, responseJson(hubspot, response));
  };

function searchBody(object: Searched | OwnType, since: string | null, properties: readonly string[], limit: number, afterId?: string) {
  const filters = [
    ...(since === null ? [] : [{ propertyName: isOwnType(object) ? 'hs_lastmodifieddate' : CHANGED[object], operator: 'GTE', value: String(Date.parse(since)) }]),
    ...(afterId === undefined ? [] : [{ propertyName: 'hs_object_id', operator: 'GT', value: afterId }]),
  ];
  return { ...(filters.length ? { filterGroups: [{ filters }] } : {}),
    sorts: [{ propertyName: 'hs_object_id', direction: 'ASCENDING' }], properties: [...properties], limit };
}

export function hubspotClient(input: { token: (rejected?: string) => Promise<string>; fetch: typeof fetch; minIntervalMs?: number }) {
  const http = createClient(hubspot, { token: input.token, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  const call = caller(http);
  const search = (object: HubSpotObject, ...asked: [since: string | null, properties: readonly string[], limit: number, afterId?: string]) =>
    call(`/crm/objects/2026-09/${object}/search`, searchSchema, searchBody(object, ...asked));

  async function batched<T>(ids: readonly string[], size: number, path: string, schema: z.ZodType<{ results: T[] }>, extra: Record<string, unknown>): Promise<T[]> {
    const out: T[] = [];
    for (let start = 0; start < ids.length; start += size) {
      const inputs = ids.slice(start, start + size).map(id => ({ id }));
      out.push(...(await call(path, schema, { inputs, ...extra })).results);
    }
    return out;
  }

  const records = async (object: HubSpotObject, ids: readonly string[], properties: readonly string[]) =>
    new Map((await batched(ids, READ_BATCH, `/crm/objects/2026-09/${object}/batch/read`, batchReadSchema, { properties: [...properties] })).map(r => [r.id, r.properties]));

  async function associations(from: HubSpotObject | HubSpotActivityType, to: HubSpotObject | HubSpotActivityType, ids: readonly string[]) {
    const path = `/crm/associations/2026-09/${from}/${to}/batch/read`;
    const links = new Map<string, z.infer<typeof associationSchema>[]>();
    const seen = new Set<string>();
    const sources = [...new Set(ids)];
    const batches: BatchInput[][] = [];
    for (let start = 0; start < sources.length; start += ASSOCIATION_BATCH) {
      batches.push(sources.slice(start, start + ASSOCIATION_BATCH).map(id => ({ id })));
    }
    for (const inputs of batches) {
      const { results: rows } = await call(path, associationsSchema, { inputs });
      const expected = new Set(inputs.map(input => input.id));
      const pending: BatchInput[] = [];
      for (const { from: { id }, to: targets, paging } of rows) {
        if (!expected.delete(id)) throw new ProviderHttpError('invalid_response', null);
        const linked = links.get(id) ?? [];
        linked.push(...targets);
        links.set(id, linked);
        if (!paging) continue;
        const after = paging.next.after, key = JSON.stringify([id, after]);
        if (seen.has(key)) throw new ProviderHttpError('invalid_response', null, 'cursor_repeated');
        seen.add(key);
        pending.push({ id, after });
      }
      // Absent initial links count as empty only after the batch passed all status and error checks.
      for (const id of expected) if (links.has(id)) throw new ProviderHttpError('invalid_response', null);
      if (pending.length) batches.push(pending);
    }
    return { sources, links };
  }

  async function activityLinks(object: HubSpotObject, activity: HubSpotActivityType, ids: readonly string[], direction: 'forward' | 'reverse') {
    if (typeof object !== 'string' || !Object.hasOwn(DATE_PROPERTY, object) || !ACTIVITY_TYPES.includes(activity)) throw new TypeError('object_invalid');
    const { sources, links } = await (direction === 'forward' ? associations(object, activity, ids) : associations(activity, object, ids));
    return new Map(sources.map(id => [id, [...new Set(links.get(id)?.map(item => String(item.toObjectId)))]]));
  }

  return {
    async search(object: HubSpotObject, { since, properties, afterId }: { since: string | null; properties: readonly string[]; afterId?: string }) {
      const page = await search(object, since, properties, PAGE_SIZE, afterId);
      return { total: page.total, records: page.results, more: page.paging?.next !== undefined };
    },
    total: async (object: HubSpotObject): Promise<number> => (await search(object, null, [], 1)).total,
    async closedDeals(sinceMs: number, properties: readonly string[]): Promise<HubSpotRecord[]> {
      return (await call('/crm/objects/2026-09/deals/search', searchSchema, {
        filterGroups: [{ filters: [{ propertyName: 'hs_is_closed', operator: 'EQ', value: 'true' }, { propertyName: 'closedate', operator: 'GTE', value: String(sinceMs) }] }],
        sorts: [{ propertyName: 'closedate', direction: 'DESCENDING' }], properties: [...properties], limit: PAGE_SIZE })).results;
    },
    records,
    activityAssociations(activity: HubSpotActivityType, object: HubSpotObject, ids: readonly string[]): Promise<Map<string, string[]>> {
      return activityLinks(object, activity, ids, 'reverse');
    },
    async recordActivities(object: HubSpotObject, activity: HubSpotActivityType, ids: readonly string[], properties: readonly string[]): Promise<Map<string, HubSpotActivity[]>> {
      const linked = await activityLinks(object, activity, ids, 'forward');
      const wanted = new Set([...linked.values()].flat());
      const rows = await batched([...wanted], READ_BATCH, `/crm/objects/2026-09/${activity}/batch/read`, activitiesSchema, { properties, propertiesWithHistory: [] });
      const byId = new Map(rows.map(row => [row.id, { ...row,
        properties: Object.fromEntries(Object.entries(row.properties).filter(([name]) => properties.includes(name))),
      }]));
      if (rows.length !== wanted.size) throw new ProviderHttpError('invalid_response', null);
      return new Map([...linked].map(([id, group]) => [id, group.map(activityId => {
        const row = byId.get(activityId);
        if (!row) throw new ProviderHttpError('invalid_response', null);
        return row;
      })]));
    },
    async dealStageHistory(ids: readonly string[]): Promise<Map<string, HubSpotStageRevision[]>> {
      const rows = await batched(ids, HISTORY_BATCH, '/crm/objects/2026-09/deals/batch/read', stageHistorySchema, { properties: [], propertiesWithHistory: ['dealstage'] });
      return new Map(rows.map(record => [record.id, (record.propertiesWithHistory?.dealstage ?? [])
        .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
        .map(({ value, timestamp, sourceType }) => ({ value, timestamp, ...(sourceType === undefined ? {} : { sourceType }) }))]));
    },
    async dealContacts(dealIds: readonly string[]): Promise<Map<string, string[]>> {
      const { links } = await associations('deals', 'contacts', dealIds);
      return new Map([...links].map(([deal, to]) => [deal, to.map(item => String(item.toObjectId))]));
    },
    async dealCompanies(dealIds: readonly string[]): Promise<Map<string, string>> {
      const { links } = await associations('deals', 'companies', dealIds);
      return new Map([...links].flatMap(([deal, to]) => {
        const primary = to.filter(item => item.associationTypes?.some(t => t.category === 'HUBSPOT_DEFINED' && t.typeId === PRIMARY_COMPANY_TYPE));
        const [company] = (primary.length ? primary : to).map(item => String(item.toObjectId)).sort((a, b) => Number(a) - Number(b));
        return company === undefined ? [] : [[deal, company] as const];
      }));
    },
    async companyNames(ids: readonly string[]): Promise<Map<string, string>> {
      return new Map([...await records('companies', ids, ['name'])].flatMap(([id, props]) => (props.name ? [[id, props.name] as const] : [])));
    },
    portalId: async (): Promise<string> => String((await call('/account-info/2026-09/details', accountSchema)).portalId),
    async stageLabels(): Promise<Map<string, string>> {
      return new Map((await call('/crm/pipelines/2026-09/deals', pipelinesSchema)).results.flatMap(p => p.stages.map(s => [s.id, s.label] as const)));
    },
    async owners(): Promise<{ items: HubSpotOwner[]; skipped: (string | null)[] }> {
      const items: HubSpotOwner[] = [], skipped: (string | null)[] = [];
      for await (const body of walk(http, hubspot.paging.after, '/crm/owners/2026-09', { query: { limit: '100' } })) {
        const page = parseEntries(ownerSchema, parseAnswer(ownersSchema, body).results);
        skipped.push(...page.skipped);
        for (const owner of page.items) {
          if (!owner.email) continue;
          const email = owner.email.toLowerCase();
          items.push({ id: owner.id, email, name: [owner.firstName, owner.lastName].filter(Boolean).join(' ') || email });
        }
      }
      return { items, skipped };
    },
  };
}

export function changedRecords(client: HubSpotClient, query: { object: HubSpotObject; since: string | null;
  properties: readonly string[]; afterId?: string }): AsyncGenerator<Page<HubSpotRecord>> {
  return paginate(async cursor => {
    const afterId = cursor ?? query.afterId;
    const page = await client.search(query.object, { since: query.since, properties: query.properties, ...(afterId === undefined ? {} : { afterId }) });
    return { items: page.records, skipped: [], cursor: page.more ? page.records.at(-1)?.id ?? null : null };
  });
}

// The search endpoints answer five requests a second per account: https://developers.hubspot.com/docs/api-reference/latest/crm/search-the-crm#limits, read 2026-12-25.
const SEARCH_INTERVAL_MS = 200;
// Described as the time spent in the stage so far, which would make every record a changed one on every read. `hs_v2_date_entered_current_stage`, its formula, stays:
// https://developers.hubspot.com/docs/api-reference/latest/crm/objects/deals/object-definition, read 2026-12-25.
const MOVING_PROPERTY = 'hs_v2_time_in_current_stage';
// The streams a webhook's event wakes. A subscription to one kind of object names it before the dot, as in `contact.creation`, and a generic one, `object.creation`,
// has the object's type id: https://developers.hubspot.com/docs/api-reference/latest/crm/understanding-the-crm#object-type-ids, read 2026-12-30.
// A generic change of an association has the type ids of its two sides instead, and both are woken.
const WOKEN = new Map(Object.entries<CrmStream>({ contact: 'contacts', company: 'companies', deal: 'deals',
  '0-1': 'contacts', '0-2': 'companies', '0-3': 'deals', '0-46': 'notes', '0-27': 'tasks', '0-48': 'activities', '0-47': 'activities' }));

const definedSchema = z.object({ results: z.array(z.object({ name: z.string(), label: z.string(), type: z.string(), hidden: z.boolean().optional(), hubspotDefined: z.boolean().optional(),
  calculated: z.boolean().optional(), modificationMetadata: z.object({ readOnlyValue: z.boolean() }).optional(),
  options: z.array(z.object({ value: z.string(), label: z.string() })) })) });
// A property hidden from HubSpot's own screens is left out, and so is the one the sync does not read:
// https://developers.hubspot.com/docs/api-reference/latest/crm/properties/get-properties, read 2026-12-31.
const definedOf = async (client: CrmReader, object: string) => parseAnswer(definedSchema, await client.json(`/crm/properties/2026-09/${object}`)).results
  .filter(({ name, hidden }) => hidden !== true && name !== MOVING_PROPERTY);
const fieldOf = ({ name, label, type, hubspotDefined, options }: Awaited<ReturnType<typeof definedOf>>[number]): CrmField =>
  ({ path: name, label, type, custom: hubspotDefined !== true, ...options.length > 0 && { options } });
const fieldsOf = async (client: CrmReader, object: string): Promise<CrmField[]> => (await definedOf(client, object)).map(fieldOf);
/** @internal Read through `crmFields`. */
export const hubspotCrmFields: CrmFieldList = fieldsOf;
const typesSchema = z.object({ results: z.array(z.object({ objectTypeId: z.string(), name: z.string(), labels: z.object({ singular: z.string().nullish(), plural: z.string().nullish() }) })) });
/** @internal Read through `crmObjects` and `crmFields`: https://developers.hubspot.com/docs/api-reference/latest/crm/objects/schemas/get-schemas, read 2026-12-31. */
export const hubspotCrmObjects: CrmObjectList = { is: isOwnType, fields: fieldsOf, list: async client => parseAnswer(typesSchema,
  await client.json('/crm-object-schemas/2026-09/schemas', { query: { includePropertyDefinitions: 'false', includeAssociationDefinitions: 'false', includeAuditMetadata: 'false' } })).results
  .filter(({ objectTypeId }) => isOwnType(objectTypeId)).map(({ objectTypeId, name, labels }) => ({ stream: `custom:${objectTypeId}`, label: labels.plural ?? labels.singular ?? name })) };

/**
 * Contacts, companies, deals, notes, tasks and activities (calls and meetings) for `syncWorker`, with every property of the account, or only the ones named here,
 * and the account's owners and deal stages. A stream `custom:<type id>` is a kind of record the account made, as `crmObjects` lists them, with every property.
 */
export function hubspotCrm({ properties = {} }: { properties?: Partial<Record<Searched, readonly string[]>> } = {}): CustomSource<typeof hubspot, CrmStream> {
  // Not stable: the ids keep their order, but a live record may be missing from the search for a few moments: SEARCH_INTERVAL_MS has the page.
  // A stream of several objects reads them one after the other, and stores each record with the object it is.
  const stream = (name: string, first: Searched | OwnType, ...others: readonly Searched[]): Source<typeof hubspot>['streams'][string] => ({ changes: true, stable: false,
    async *pages(client, { args, from, lookbackMs, signal }) {
      // Ignored, a filter would copy the records it was meant to keep out.
      if (Object.keys(args).length > 0) throw new TypeError(`args_unsupported: ${name}`);
      const pass = passStart(from), { since } = pass, objects = [first, ...others], several = others.length > 0;
      const request: HttpClient['request'] = (path, options) => pass.timed(() => client.request(path, options));
      const call = caller({ request }, signal);
      const changedFrom = since === undefined ? null : instant(Date.parse(since) - lookbackMs);
      // A bookmark is the last id read, and for a stream of several objects the object before it: `meetings:` is the start of the meetings.
      const [, at, last] = several ? /^(\w+):(\d*)$/u.exec(from?.page ?? `${first}:`) ?? [] : [null, first, from?.page ?? undefined];
      let part = objects.findIndex(object => object === at);
      if (part < 0) throw new TypeError('from_invalid');

      // Only the bookmark of several objects may have no id, at the start of an object.
      for (let start = several && last === '' ? undefined : last; part < objects.length; part += 1, start = undefined) {
        const object = objects[part] ?? first, following = objects[part + 1];
        // Asked for by the first page that has records, so an idle changes pass is one request an object.
        let names = isOwnType(object) ? undefined : properties[object];

        // At most 100 ids. A limit on the properties or the length of the body is not stated, on the page of the batch read or on
        // https://developers.hubspot.com/docs/api-reference/latest/crm/using-object-apis#limits, read 2026-12-25.
        const read = async (ids: readonly string[]) => {
          // Any one of the read scopes the entry asks for is enough: https://developers.hubspot.com/docs/api-reference/latest/crm/properties/get-properties, read 2026-12-25.
          names ??= (await call(`/crm/properties/2026-09/${object}`, propertiesSchema)).results.map(({ name: property }) => property).filter(property => property !== MOVING_PROPERTY);
          const response = await request(`/crm/objects/2026-09/${object}/batch/read`, { method: 'POST', json: { inputs: ids.map(id => ({ id })), properties: names }, idempotent: true, signal });
          const { results, errors } = parseAnswer(syncReadSchema, responseJson(hubspot, response));
          const found = new Map(results.map(record => [record.id, record])), gone = new Set(errors.flatMap(({ context }) => context.ids));
          // Left out in silence, a live record would be deleted. A merged one is answered under the id of the record that remains, which counts as left out.
          if (ids.some(id => !found.has(id) && !gone.has(id))) throw new ProviderHttpError('invalid_response', response.status);
          return ids.flatMap(id => found.get(id) ?? []);
        };

        // A search body of more than 3,000 characters is refused (the page of SEARCH_INTERVAL_MS), and the names of an account's properties can be more than that:
        // so a search finds the ids, and a batch read has the records.
        const load = async (afterId?: string) => {
          const { total, results, paging } = await call(`/crm/objects/2026-09/${object}/search`, searchSchema, searchBody(object, changedFrom, [], PAGE_SIZE, afterId));
          const ids = results.map(({ id }) => id), cursor = paging?.next ? ids.at(-1) : null;
          // More to come after no record, an end with records still to come, or ids that do not rise: going on would delete the records not read.
          if (cursor === undefined || (cursor === null && total > ids.length) || ids.some((id, index) => index > 0 && !(Number(id) > Number(ids[index - 1])))) {
            throw new ProviderHttpError('invalid_response', null);
          }
          const items = [];
          for (let from100 = 0; from100 < ids.length; from100 += READ_BATCH) items.push(...await read(ids.slice(from100, from100 + READ_BATCH)));
          return { items, skipped: [], cursor };
        };

        for await (const { items, cursor } of paginate(load, start)) {
          // A property the account adds is empty at first, and must not make every record a changed one.
          const raw = items.map(record => ({ ...record, properties: Object.fromEntries(Object.entries(record.properties).filter(([, value]) => value !== null && value !== '')),
            ...(several && { object }) }));
          const here = !several ? cursor : cursor !== null ? `${object}:${cursor}` : following === undefined ? null : `${following}:`;
          yield { raw, done: here === null, next: pass.next(here) };
        }
      }
    } });
  // Owners have no filter for what changed, so every pass reads them all: the live ones, then the archived ones, whom a record may still name.
  // `archived` answers only the archived ones: https://developers.hubspot.com/docs/api-reference/latest/crm/owners/get-owners, read 2026-12-28.
  const owners: Source<typeof hubspot>['streams'][string] = { changes: false, stable: false, async *pages(client, { args, from, signal }) {
    if (Object.keys(args).length > 0) throw new TypeError('args_unsupported: owners');
    const call = caller(client, signal);
    // A bookmark is the list and the cursor in it.
    const load = async (at = 'false:') => {
      const [, archived, after] = /^(false|true):(.*)$/u.exec(at) ?? [];
      if (archived === undefined) throw new TypeError('from_invalid');
      const { results, paging } = await call('/crm/owners/2026-09', ownerPageSchema, undefined, { limit: '100', archived, ...(after ? { after } : {}) });
      const next = paging?.next?.after;
      return { items: results, skipped: [], cursor: next === undefined ? archived === 'false' ? 'true:' : null : `${archived}:${next}` };
    };
    for await (const { items, cursor } of paginate(load, from?.page ?? undefined)) yield { raw: items, done: cursor === null, next: cursor === null ? null : { page: cursor } };
  } };
  // One answer has every deal pipeline with its stages inside, and no filter for what changed, so one pass is enough to know that a stage is gone:
  // https://developers.hubspot.com/docs/api-reference/latest/crm/pipelines/get-pipelines, read 2026-12-28.
  const stages: Source<typeof hubspot>['streams'][string] = { changes: false, stable: true, async *pages(client, { args, signal }) {
    if (Object.keys(args).length > 0) throw new TypeError('args_unsupported: stages');
    const { results } = await caller(client, signal)('/crm/pipelines/2026-09/deals', stagePipelinesSchema);
    const raw = results.flatMap(({ stages: inside, ...pipeline }) => inside.map(stage => ({ ...stage, pipeline })));
    // A deal names its stage with one property, so an id is taken to be one of the whole account. Two stages with one id would be stored as one.
    if (new Set(raw.map(({ id }) => id)).size < raw.length) throw new ProviderHttpError('invalid_response', null);
    yield { raw, next: null, done: true };
  } };
  return { entry: hubspot, minIntervalMs: SEARCH_INTERVAL_MS, fieldAt: path => [`properties.${path}`, path], custom: object => (isOwnType(object) ? stream(`custom:${object}`, object) : undefined),
    // A delivery is a list of events, each with its account in `portalId`. HubSpot's own pages name an event's kind `subscriptionType` in the field table
    // and `eventType` in an example, so either is read.
    wakes: body => {
      const woken = new Map<string, Set<CrmStream | CustomStream>>();
      for (const event of Array.isArray(body) ? body : []) {
        if (!isRecord(event)) continue;
        const account = text(event.portalId), kind = text(event.subscriptionType) ?? text(event.eventType) ?? '';
        for (const object of kind.startsWith('object.') ? [event.objectTypeId, event.fromObjectTypeId, event.toObjectTypeId] : [kind.split('.')[0]]) {
          const type = text(object) ?? '', stream = isOwnType(type) ? `custom:${type}` as const : WOKEN.get(type);
          if (account !== null && stream !== undefined) woken.set(account, (woken.get(account) ?? new Set()).add(stream));
        }
      }
      return [...woken].map(([account, streams]) => ({ account, streams: [...streams] }));
    },
    streams: { contacts: stream('contacts', 'contacts'), companies: stream('companies', 'companies'),
    deals: stream('deals', 'deals'), owners, stages, notes: stream('notes', 'notes'), tasks: stream('tasks', 'tasks'),
    // The emails need a scope the entry does not ask for, and are not read. A call and a meeting are both engagements, whose ids are of one sequence.
    activities: stream('activities', 'calls', 'meetings') } };
}

// A contact and a company have one address, under the same property names. A company's has a second line.
const postal = (p: CrmRaw) => address({ street: texts([p.address, p.address2]).join('\n'), city: p.city, region: p.state, postalCode: p.zip, country: p.country });
// The times are on the record itself, beside `properties`.
const stamped = { createdAt: (_p: CrmRaw, raw: CrmRaw) => time(raw.createdAt), updatedAt: (_p: CrmRaw, raw: CrmRaw) => time(raw.updatedAt) };
const owned = { ownerId: (p: CrmRaw) => text(p.hubspot_owner_id), ...stamped };
// What a note, a task or an activity is about are associations, not properties.
const associated = { contactId: 'unmapped', companyId: 'unmapped', dealId: 'unmapped' } as const;
const call = (raw: CrmRaw) => raw.object === 'calls';
const likely = (raw: CrmRaw) => number(isRecord(raw.metadata) ? raw.metadata.probability : null);

/**
 * @internal Read through `crmRecord`. The properties are those a real account listed on 2026-12-27.
 * A record has its fields under `properties`, and `hubspotCrm` leaves the empty ones out, so a missing one is empty.
 */
export const hubspotCrmShape: CrmShape = { at: raw => (isRecord(raw.properties) ? raw.properties : {}), streams: {
  contacts: { firstName: p => text(p.firstname), lastName: p => text(p.lastname), emails: p => texts([p.email, ...(text(p.hs_additional_emails) ?? '').split(';')]),
    phones: p => texts([p.phone, p.mobilephone]), jobTitle: p => text(p.jobtitle), companyId: p => text(p.associatedcompanyid), addresses: postal, ...owned },
  companies: { name: p => text(p.name), website: p => text(p.website) ?? text(p.domain), employees: p => number(p.numberofemployees), industry: p => text(p.industry),
    addresses: postal, ...owned },
  // A deal's contacts are associations, not a property. Read with a property list that leaves out the two `hs_is_closed` ones, the status is not known.
  deals: { name: p => text(p.dealname), amount: p => number(p.amount), currency: p => text(p.deal_currency_code),
    status: p => (p.hs_is_closed_won === 'true' ? 'won' : p.hs_is_closed === 'true' ? 'lost' : p.hs_is_closed === 'false' ? 'open' : null),
    stageId: p => text(p.dealstage), pipelineId: p => text(p.pipeline), closeDate: p => day(p.closedate), companyId: p => text(p.hs_primary_associated_company),
    contactId: 'unmapped', ...owned },
  notes: { body: p => text(p.hs_note_body), ...associated, ...owned },
  // No time of completion: the guide of the tasks names no property for it. Any status but `COMPLETED` is open:
  // https://developers.hubspot.com/docs/api-reference/latest/crm/objects/tasks/guide, read 2026-12-28.
  tasks: { subject: p => text(p.hs_task_subject), body: p => text(p.hs_task_body),
    status: p => (p.hs_task_status === 'COMPLETED' ? 'done' : text(p.hs_task_status) === null ? null : 'open'), dueDate: p => day(p.hs_timestamp),
    completedAt: 'unsupported', priority: p => text(p.hs_task_priority), type: p => text(p.hs_task_type), ...associated, ...owned },
  // A call or a meeting, stored with the object it is. A call has a direction and no stated end, a meeting an end and no direction.
  activities: { type: (_p, raw) => (call(raw) ? 'call' : raw.object === 'meetings' ? 'meeting' : null),
    subject: (p, raw) => text(call(raw) ? p.hs_call_title : p.hs_meeting_title), body: (p, raw) => text(call(raw) ? p.hs_call_body : p.hs_meeting_body),
    startAt: (p, raw) => time(call(raw) ? p.hs_timestamp : p.hs_meeting_start_time ?? p.hs_timestamp), endAt: (p, raw) => (call(raw) ? undefined : time(p.hs_meeting_end_time)),
    direction: (p, raw) => (!call(raw) ? undefined : p.hs_call_direction === 'INBOUND' ? 'inbound' : p.hs_call_direction === 'OUTBOUND' ? 'outbound' : null),
    ...associated, ...owned },
  // An owner's fields are on the record itself. A queue has no name.
  owners: { name: (_p, raw) => text(texts([raw.firstName, raw.lastName]).join(' ')), email: (_p, raw) => text(raw.email), active: (_p, raw) => not(raw.archived), ...stamped },
  // A stage is stored with its pipeline beside it, and its fields are on the record itself. Its probability is 0 for closed lost and 1 for closed won:
  // https://developers.hubspot.com/docs/api-reference/latest/crm/pipelines/guide, read 2026-12-28.
  stages: { name: (_p, raw) => text(raw.label), pipelineId: (_p, raw) => text(isRecord(raw.pipeline) ? raw.pipeline.id : null), order: (_p, raw) => number(raw.displayOrder),
    probability: (_p, raw) => likely(raw), active: (_p, raw) => not(raw.archived), ...stamped,
    status: (_p, raw) => { const probability = likely(raw); return probability === null ? null : probability === 1 ? 'won' : probability === 0 ? 'lost' : 'open'; } },
}, custom: owned };

// A link is an association, made with the record: `link:` and its type, which no property is named. 1 is a contact's primary company and 5 a deal's, which are the ones that are read, and 3 a deal's contact:
// https://developers.hubspot.com/docs/api-reference/latest/crm/associations/associate-records/guide, read 2026-12-31.
const LINK = 'link:';
const putLink = (type: number) => (id: string | null, creating: boolean) =>
  putNew(`${LINK}${String(type)}`)({ to: { id }, types: [{ associationCategory: 'HUBSPOT_DEFINED', associationTypeId: type }] }, creating);
const postalPut = (names: readonly string[]) => (given: CrmValues['contacts']['addresses'], creating: boolean): CrmRaw => {
  const { street, city, region, postalCode, country } = atMost('addresses', 1, given)[0] ?? {}, streets = lines(street, names.length);
  return filled([...names.map((name, index) => [name, streets[index]] as const), ['city', city], ['state', region], ['zip', postalCode], ['country', country]], creating ? undefined : '');
};
// A property's value as text, or none for what is no single value.
const asText = (value: unknown) => (value === null ? '' : typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : undefined);
/**
 * @internal Written through `crmCreate` and `crmUpdate`. Every property goes as text, and empty text empties one. A deal is won or lost by its stage:
 * https://developers.hubspot.com/docs/api-reference/latest/crm/objects/contacts/create-contact and
 * https://developers.hubspot.com/docs/api-reference/latest/crm/objects/deals/guide, read 2026-12-31.
 */
export const hubspotCrmWriting: CrmWriting = { entry: hubspot, fields: {
  contacts: { firstName: put('firstname', ''), lastName: put('lastname', ''), emails: putEach('emails', ['email'], ''), phones: putEach('phones', ['phone', 'mobilephone'], ''),
    jobTitle: put('jobtitle', ''), companyId: putLink(1), addresses: postalPut(['address']), ownerId: put('hubspot_owner_id', '') },
  // Without its website a company is read with its domain, which HubSpot tells companies apart by, so the website cannot be emptied.
  companies: { name: put('name', ''), website: put('website'), employees: put('numberofemployees', ''), industry: put('industry', ''), addresses: postalPut(['address', 'address2']),
    ownerId: put('hubspot_owner_id', '') },
  // The day is a time in HubSpot: its start in UTC, as `closeDate` is read.
  deals: { name: put('dealname', ''), amount: put('amount', ''), currency: put('deal_currency_code', ''), status: 'unsupported', stageId: put('dealstage', ''), pipelineId: put('pipeline', ''),
    closeDate: value => ({ closedate: value === null ? '' : `${value}T00:00:00.000Z` }), companyId: putLink(5), contactId: putLink(3), ownerId: put('hubspot_owner_id', '') },
}, // Several options of one property are joined with a semicolon: https://developers.hubspot.com/docs/api-reference/latest/crm/properties/guide, read 2026-12-31.
own: (path, value) => {
  const sent = asText(Array.isArray(value) ? value.join(';') : value);
  return /^\w+$/u.test(path) && sent !== undefined ? { [path]: sent } : undefined;
},
request: (stream, fields, id) => {
  const all = Object.entries(fields), properties = Object.fromEntries(all.filter(([name]) => !name.startsWith(LINK)).map(([name, value]) => [name, asText(value)]));
  const associations = all.filter(([name]) => name.startsWith(LINK)).map(([, link]) => link);
  return [`/crm/objects/2026-09/${stream}${id === undefined ? '' : `/${id}`}`, id === undefined ? { method: 'POST', json: { properties, associations } } : { method: 'PATCH', json: { properties } }];
}, id: 'id' };

const TYPE_IDS = { contacts: '0-1', companies: '0-2', deals: '0-3' } as const;
const requiredSchema = z.object({ effectiveRequiredProperties: z.array(z.string()).nullish(), requiredProperties: z.array(z.string()).nullish() });
// Whether a new record needs a property, with those an admin of the account marked, or `undefined` where HubSpot does not say. It may give only the ones that any account needs: "The field is omitted when the account's record creator requirements can't be
// loaded", and an account or a grant may have no access to the schemas. Only this version says that it answers so for these objects; 2026-09 documents no such field for one of them:
// https://developers.hubspot.com/docs/api-reference/2027-03-beta/crm/schemas/objects/guide, read 2026-12-31.
const requiredOf = async (client: CrmReader, stream: CrmFielded) => {
  try {
    const { effectiveRequiredProperties: all, requiredProperties: some } = parseAnswer(requiredSchema, await client.json(`/crm-object-schemas/2027-03-beta/schemas/${TYPE_IDS[stream]}`));
    return (name: string) => (all ? all.includes(name) : some?.includes(name) === true ? true : undefined);
  } catch (error) {
    if (error instanceof ProviderHttpError && (error.status === 403 || error.status === 404)) return () => undefined;
    throw error;
  }
};
/** @internal Read through `crmForm`. A currency is a property only of an account with several. */
export const hubspotCrmForming: CrmForming = { as: {
  contacts: { firstName: ['firstname'], lastName: ['lastname'], emails: ['email'], phones: ['phone', 'mobilephone'], jobTitle: ['jobtitle'], addresses: ['address', 'city', 'state', 'zip', 'country'], ownerId: ['hubspot_owner_id'] },
  companies: { name: ['name'], website: ['website'], employees: ['numberofemployees'], industry: ['industry'], addresses: ['address', 'city', 'state', 'zip', 'country', 'address2'], ownerId: ['hubspot_owner_id'] },
  deals: { name: ['dealname'], amount: ['amount'], currency: ['deal_currency_code'], stageId: ['dealstage'], pipelineId: ['pipeline'], closeDate: ['closedate'], ownerId: ['hubspot_owner_id'] },
}, needs: { contacts: [], companies: [], deals: ['name', 'stageId'] }, defined: async (client, stream) => {
  const [found, required] = await Promise.all([definedOf(client, stream), requiredOf(client, stream)]);
  return found.map(field => {
    const needed = required(field.name);
    return { ...fieldOf(field), key: field.name, writable: field.calculated !== true && field.modificationMetadata?.readOnlyValue !== true, ...needed !== undefined && { required: needed } };
  });
} };
