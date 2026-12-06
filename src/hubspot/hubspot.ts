import { z } from "zod";
import { createClient } from "../http.js";
import { signInWith } from "../catalogue.js";
import { hubspot } from "../catalogue/hubspot.js";
import { parseAnswer, parseEntries } from "../parse.js";
import { paginate, type Page } from "../paginate.js";
import { walk } from "../paging.js";
import { datetime } from "../shapes.js";

export type HubSpotObject = "companies" | "contacts" | "deals";
export type HubSpotRecord = { id: string; properties: Record<string, string | null>; updatedAt: string };
export type HubSpotStageRevision = { value: string; timestamp: string; sourceType?: string };
export type HubSpotOwner = { id: string; email: string; name: string };
export type HubSpotClient = ReturnType<typeof hubspotClient>;

const DATE_PROPERTY: Record<HubSpotObject, string> = { companies: "hs_lastmodifieddate", contacts: "lastmodifieddate", deals: "hs_lastmodifieddate" };
const PAGE_SIZE = 200, ASSOCIATION_BATCH = 1_000, READ_BATCH = 100, HISTORY_BATCH = 50, PRIMARY_COMPANY_TYPE = 5;

const hubspotRecordSchema = z.object({ id: z.string(), properties: z.record(z.string(), z.string().nullable()), updatedAt: z.string() });
const searchSchema = z.object({ total: z.number(), results: z.array(hubspotRecordSchema), paging: z.object({ next: z.object({ after: z.string() }).optional() }).optional() });
const batchReadSchema = z.object({ results: z.array(hubspotRecordSchema) });
const stageHistorySchema = z.object({ results: z.array(z.object({ id: z.string(),
  propertiesWithHistory: z.object({ dealstage: z.array(z.object({ value: z.string(), timestamp: datetime, sourceType: z.string().optional() })).nullish() }).nullish() })) });
const associationSchema = z.object({ toObjectId: z.union([z.number(), z.string()]),
  associationTypes: z.array(z.object({ category: z.unknown().optional(), typeId: z.unknown().optional() })).nullish() });
const associationsSchema = z.object({ results: z.array(z.object({ from: z.object({ id: z.string() }), to: z.array(associationSchema) })) });
const accountSchema = z.object({ portalId: z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/u)]) });
const pipelinesSchema = z.object({ results: z.array(z.object({ stages: z.array(z.object({ id: z.string(), label: z.string() })) })) });
const ownersSchema = z.object({ results: z.array(z.unknown()) });
const ownerSchema = z.object({ id: z.string(), email: z.string().nullish(), firstName: z.string().optional(), lastName: z.string().optional() });

export function hubspotClient(input: { token: (rejected?: string) => Promise<string>; fetch: typeof fetch; minIntervalMs?: number }) {
  const http = createClient(signInWith(hubspot, "oauth2"), { token: input.token, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  const call = async <T>(path: string, schema: z.ZodType<T>, body?: unknown, query: Record<string, string> = {}): Promise<T> =>
    parseAnswer(schema, await http.json(path, { query, ...(body === undefined ? {} : { method: "POST", json: body, idempotent: true }) }));

  const search = (object: HubSpotObject, since: string | null, properties: readonly string[], limit: number, afterId?: string) => {
    const filters = [
      ...(since === null ? [] : [{ propertyName: DATE_PROPERTY[object], operator: "GTE", value: String(Date.parse(since)) }]),
      ...(afterId === undefined ? [] : [{ propertyName: "hs_object_id", operator: "GT", value: afterId }]),
    ];
    return call(`/crm/objects/2026-09/${object}/search`, searchSchema, {
      ...(filters.length ? { filterGroups: [{ filters }] } : {}),
      sorts: [{ propertyName: "hs_object_id", direction: "ASCENDING" }], properties: [...properties], limit });
  };

  async function batched<T>(ids: readonly string[], size: number, path: string, schema: z.ZodType<{ results: T[] }>, extra: Record<string, unknown> = {}): Promise<T[]> {
    const out: T[] = [];
    for (let start = 0; start < ids.length; start += size) {
      out.push(...(await call(path, schema, { inputs: ids.slice(start, start + size).map(id => ({ id })), ...extra })).results);
    }
    return out;
  }

  const records = async (object: HubSpotObject, ids: readonly string[], properties: readonly string[]) =>
    new Map((await batched(ids, READ_BATCH, `/crm/objects/2026-09/${object}/batch/read`, batchReadSchema, { properties: [...properties] })).map(r => [r.id, r.properties]));

  const dealAssociations = async (to: "companies" | "contacts", dealIds: readonly string[]) =>
    new Map((await batched(dealIds, ASSOCIATION_BATCH, `/crm/associations/2026-09/deals/${to}/batch/read`, associationsSchema)).map(r => [r.from.id, r.to]));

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
    async dealStageHistory(ids: readonly string[]): Promise<Map<string, HubSpotStageRevision[]>> {
      const rows = await batched(ids, HISTORY_BATCH, "/crm/objects/2026-09/deals/batch/read", stageHistorySchema, { properties: [], propertiesWithHistory: ["dealstage"] });
      return new Map(rows.map(record => [record.id, (record.propertiesWithHistory?.dealstage ?? [])
        .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
        .map(({ value, timestamp, sourceType }) => ({ value, timestamp, ...(sourceType === undefined ? {} : { sourceType }) }))]));
    },
    async dealContacts(dealIds: readonly string[]): Promise<Map<string, string[]>> {
      return new Map([...await dealAssociations("contacts", dealIds)].map(([deal, to]) => [deal, to.map(item => String(item.toObjectId))]));
    },
    async dealCompanies(dealIds: readonly string[]): Promise<Map<string, string>> {
      return new Map([...await dealAssociations("companies", dealIds)].flatMap(([deal, to]) => {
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
