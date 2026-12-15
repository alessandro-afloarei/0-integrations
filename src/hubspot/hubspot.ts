import { z } from "zod";
import { createClient } from "../http.js";
import { responseJson } from "../http-response.js";
import { signInWith } from "../catalogue.js";
import { hubspot } from "../catalogue/hubspot.js";
import { ProviderHttpError } from "../errors.js";
import { parseAnswer, parseEntries } from "../parse.js";
import { paginate, type Page } from "../paginate.js";
import { walk } from "../paging.js";
import { isRecord, parseJson } from "../rules.js";
import { datetime } from "../shapes.js";

export type HubSpotObject = "companies" | "contacts" | "deals";
export type HubSpotRecord = { id: string; properties: Record<string, string | null>; updatedAt: string };
const ACTIVITY_TYPES = ["emails", "communications", "meetings", "calls", "tasks"] as const;
export type HubSpotActivityType = typeof ACTIVITY_TYPES[number];
export type HubSpotActivity = HubSpotRecord & { createdAt: string };
export type HubSpotEmailHeaders = {
  from: string | null; sender: string | null; to: (string | null)[] | null; cc: (string | null)[] | null;
  bccCount: number | null; complete: boolean;
};
export type HubSpotStageRevision = { value: string; timestamp: string; sourceType?: string };
export type HubSpotOwner = { id: string; email: string; name: string };
export type HubSpotClient = ReturnType<typeof hubspotClient>;

const DATE_PROPERTY: Record<HubSpotObject, string> = { companies: "hs_lastmodifieddate", contacts: "lastmodifieddate", deals: "hs_lastmodifieddate" };
type BatchInput = { id: string; after?: string };
const PAGE_SIZE = 200, ASSOCIATION_BATCH = 1_000, READ_BATCH = 100, HISTORY_BATCH = 50, PRIMARY_COMPANY_TYPE = 5;

const hubspotRecordSchema = z.object({ id: z.string(), properties: z.record(z.string(), z.string().nullable()), updatedAt: z.string() });
const searchSchema = z.object({ total: z.number(), results: z.array(hubspotRecordSchema), paging: z.object({ next: z.object({ after: z.string() }).optional() }).optional() });
const batchReadSchema = z.object({ results: z.array(hubspotRecordSchema) });
const stageHistorySchema = z.object({ results: z.array(z.object({ id: z.string(),
  propertiesWithHistory: z.object({ dealstage: z.array(z.object({ value: z.string(), timestamp: datetime, sourceType: z.string().optional() })).nullish() }).nullish() })) });
const completeBatch = z.object({ status: z.literal("COMPLETE"), errors: z.array(z.unknown()).max(0).optional(), numErrors: z.literal(0).optional() });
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

function emailAddress(person: unknown): string | null {
  if (!isRecord(person) || typeof person.email !== "string" || /\p{Cc}/u.test(person.email)) return null;
  const raw = person.email.trim();
  const email = /^(?:"[^"@<>]*" *|[^"@,;:<>]*)<([^<>]+)>$/u.exec(raw)?.[1] ?? raw;
  return email.length <= 254 && email.indexOf("@") <= 64 && z.regexes.email.test(email) && z.regexes.html5Email.test(email)
    ? email.toLowerCase() : null;
}

// JSON.parse keeps the last value for a repeated field, which could conceal an earlier recipient list.
function repeatedField(json: string): boolean {
  const objects: Set<string>[] = [];
  for (const [token, literal, colon] of json.matchAll(/[{}]|("(?:[^"\\]|\\.)*")(\s*:)?/gu)) {
    if (token === "{") objects.push(new Set());
    else if (token === "}") objects.pop();
    else if (literal && colon) {
      const fields = objects.at(-1), key = parseJson(literal);
      if (!fields || typeof key !== "string" || fields.has(key)) return true;
      fields.add(key);
    }
  }
  return false;
}

/** Read hs_email_headers without collapsing unknown lists or dropping malformed recipients. */
export function parseEmailHeaders(value: string | null | undefined): HubSpotEmailHeaders {
  const raw = typeof value === "string" ? value : "";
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

export function hubspotClient(input: { token: (rejected?: string) => Promise<string>; fetch: typeof fetch; minIntervalMs?: number }) {
  const http = createClient(signInWith(hubspot, "oauth2"), { token: input.token, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  const call = async <T>(path: string, schema: z.ZodType<T>, body?: unknown, query: Record<string, string> = {}): Promise<T> => {
    const response = await http.request(path, { query, ...(body === undefined ? {} : { method: "POST", json: body, idempotent: true }) });
    if (response.status === 207) throw new ProviderHttpError("invalid_response", response.status);
    return parseAnswer(schema, responseJson(hubspot, response));
  };

  const search = (object: HubSpotObject, since: string | null, properties: readonly string[], limit: number, afterId?: string) => {
    const filters = [
      ...(since === null ? [] : [{ propertyName: DATE_PROPERTY[object], operator: "GTE", value: String(Date.parse(since)) }]),
      ...(afterId === undefined ? [] : [{ propertyName: "hs_object_id", operator: "GT", value: afterId }]),
    ];
    return call(`/crm/objects/2026-09/${object}/search`, searchSchema, {
      ...(filters.length ? { filterGroups: [{ filters }] } : {}),
      sorts: [{ propertyName: "hs_object_id", direction: "ASCENDING" }], properties: [...properties], limit });
  };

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
        if (!expected.delete(id)) throw new ProviderHttpError("invalid_response", null);
        const linked = links.get(id) ?? [];
        linked.push(...targets);
        links.set(id, linked);
        if (!paging) continue;
        const after = paging.next.after, key = JSON.stringify([id, after]);
        if (seen.has(key)) throw new ProviderHttpError("invalid_response", null, "cursor_repeated");
        seen.add(key);
        pending.push({ id, after });
      }
      // Absent initial links count as empty only after the batch passed all status and error checks.
      for (const id of expected) if (links.has(id)) throw new ProviderHttpError("invalid_response", null);
      if (pending.length) batches.push(pending);
    }
    return { sources, links };
  }

  async function activityLinks(object: HubSpotObject, activity: HubSpotActivityType, ids: readonly string[], direction: "forward" | "reverse") {
    if (typeof object !== "string" || !Object.hasOwn(DATE_PROPERTY, object) || !ACTIVITY_TYPES.includes(activity)) throw new TypeError("object_invalid");
    const { sources, links } = await (direction === "forward" ? associations(object, activity, ids) : associations(activity, object, ids));
    return new Map(sources.map(id => [id, [...new Set(links.get(id)?.map(item => String(item.toObjectId)))]]));
  }

  return {
    async search(object: HubSpotObject, { since, properties, afterId }: { since: string | null; properties: readonly string[]; afterId?: string }) {
      const page = await search(object, since, properties, PAGE_SIZE, afterId);
      return { total: page.total, records: page.results, more: page.paging?.next !== undefined };
    },
    total: async (object: HubSpotObject): Promise<number> => (await search(object, null, [], 1)).total,
    async closedDeals(sinceMs: number, properties: readonly string[]): Promise<HubSpotRecord[]> {
      return (await call("/crm/objects/2026-09/deals/search", searchSchema, {
        filterGroups: [{ filters: [{ propertyName: "hs_is_closed", operator: "EQ", value: "true" }, { propertyName: "closedate", operator: "GTE", value: String(sinceMs) }] }],
        sorts: [{ propertyName: "closedate", direction: "DESCENDING" }], properties: [...properties], limit: PAGE_SIZE })).results;
    },
    records,
    activityAssociations(activity: HubSpotActivityType, object: HubSpotObject, ids: readonly string[]): Promise<Map<string, string[]>> {
      return activityLinks(object, activity, ids, "reverse");
    },
    async recordActivities(object: HubSpotObject, activity: HubSpotActivityType, ids: readonly string[], properties: readonly string[]): Promise<Map<string, HubSpotActivity[]>> {
      const linked = await activityLinks(object, activity, ids, "forward");
      const wanted = new Set([...linked.values()].flat());
      const rows = await batched([...wanted], READ_BATCH, `/crm/objects/2026-09/${activity}/batch/read`, activitiesSchema, { properties, propertiesWithHistory: [] });
      const byId = new Map(rows.map(row => [row.id, { ...row,
        properties: Object.fromEntries(Object.entries(row.properties).filter(([name]) => properties.includes(name))),
      }]));
      if (rows.length !== wanted.size) throw new ProviderHttpError("invalid_response", null);
      return new Map([...linked].map(([id, group]) => [id, group.map(activityId => {
        const row = byId.get(activityId);
        if (!row) throw new ProviderHttpError("invalid_response", null);
        return row;
      })]));
    },
    async dealStageHistory(ids: readonly string[]): Promise<Map<string, HubSpotStageRevision[]>> {
      const rows = await batched(ids, HISTORY_BATCH, "/crm/objects/2026-09/deals/batch/read", stageHistorySchema, { properties: [], propertiesWithHistory: ["dealstage"] });
      return new Map(rows.map(record => [record.id, (record.propertiesWithHistory?.dealstage ?? [])
        .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
        .map(({ value, timestamp, sourceType }) => ({ value, timestamp, ...(sourceType === undefined ? {} : { sourceType }) }))]));
    },
    async dealContacts(dealIds: readonly string[]): Promise<Map<string, string[]>> {
      const { links } = await associations("deals", "contacts", dealIds);
      return new Map([...links].map(([deal, to]) => [deal, to.map(item => String(item.toObjectId))]));
    },
    async dealCompanies(dealIds: readonly string[]): Promise<Map<string, string>> {
      const { links } = await associations("deals", "companies", dealIds);
      return new Map([...links].flatMap(([deal, to]) => {
        const primary = to.filter(item => item.associationTypes?.some(t => t.category === "HUBSPOT_DEFINED" && t.typeId === PRIMARY_COMPANY_TYPE));
        const [company] = (primary.length ? primary : to).map(item => String(item.toObjectId)).sort((a, b) => Number(a) - Number(b));
        return company === undefined ? [] : [[deal, company] as const];
      }));
    },
    async companyNames(ids: readonly string[]): Promise<Map<string, string>> {
      return new Map([...await records("companies", ids, ["name"])].flatMap(([id, props]) => (props.name ? [[id, props.name] as const] : [])));
    },
    portalId: async (): Promise<string> => String((await call("/account-info/2026-09/details", accountSchema)).portalId),
    async stageLabels(): Promise<Map<string, string>> {
      return new Map((await call("/crm/pipelines/2026-09/deals", pipelinesSchema)).results.flatMap(p => p.stages.map(s => [s.id, s.label] as const)));
    },
    async owners(): Promise<{ items: HubSpotOwner[]; skipped: (string | null)[] }> {
      const items: HubSpotOwner[] = [], skipped: (string | null)[] = [];
      for await (const body of walk(http, hubspot.paging.after, "/crm/owners/2026-09", { query: { limit: "100" } })) {
        const page = parseEntries(ownerSchema, parseAnswer(ownersSchema, body).results);
        skipped.push(...page.skipped);
        for (const owner of page.items) {
          if (!owner.email) continue;
          const email = owner.email.toLowerCase();
          items.push({ id: owner.id, email, name: [owner.firstName, owner.lastName].filter(Boolean).join(" ") || email });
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
