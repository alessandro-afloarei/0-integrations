import { z } from 'zod';
import { salesforce } from '../catalogue/salesforce.js';
import { salesforcesandbox } from '../catalogue/salesforcesandbox.js';
import { address, day, flag, number, percent, text, texts, time, type CrmRaw, type CrmShape, type CrmStream } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import type { HttpClient } from '../http.js';
import { responseJson } from '../http-response.js';
import { instant } from '../paging.js';
import { parseAnswer } from '../parse.js';
import { httpDate } from '../retry-after.js';
import type { Source } from '../sync-source.js';

// A deal names its stage by `ApiName`, so that is the id a stage is stored under. The stages are few and their reference states no time of change, so every pass
// reads them all: https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_opportunitystage.htm, read 2026-12-28.
const STREAMS: Record<CrmStream, { object: string; id?: 'ApiName' }> = { contacts: { object: 'Contact' }, companies: { object: 'Account' }, deals: { object: 'Opportunity' },
  owners: { object: 'User' }, stages: { object: 'OpportunityStage', id: 'ApiName' }, notes: { object: 'Note' } };
const QUERY = salesforce.operations.query.path;
// `FIELDS(ALL)` is answered only with a limit of at most 200 rows, and a query of named fields with up to 2,000 a request:
// https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_fields.htm and
// https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/resources_query.htm, read 2026-12-28.
const ALL_LIMIT = 200, NAMED_LIMIT = 2000;
// Both go into the text of a query.
const ID = /^[a-zA-Z0-9]{18}$/u, FIELD = /^[a-zA-Z]\w*$/u;
const answerSchema = z.object({ done: z.boolean(), nextRecordsUrl: z.string().optional(), records: z.array(z.object({ Id: z.string().regex(ID) }).loose()) });
// Where the rest of an answer is, as a path under the entry's base. Anything else is not followed.
const REST = new RegExp(`^/services(${QUERY}/[\\w-]+)$`, 'u');
// `attributes` names the API version, and a field the org adds is empty at first: neither may make every record a changed one.
const stored = (id: 'Id' | 'ApiName') => (row: { Id: string } & CrmRaw) =>
  ({ id: row[id], ...Object.fromEntries(Object.entries(row).filter(([name, value]) => name !== 'attributes' && value !== null)) });

/**
 * Contacts, accounts, opportunities, users, opportunity stages and notes for `syncWorker`, under the stream names `crmRecord` reads: `contacts`, `companies`,
 * `deals`, `owners`, `stages` and `notes`.
 * Every field of the org, 200 records a request, or only the ones named here, up to 2,000 a request. `sandbox: true` is the source for the sandbox entry.
 */
export function salesforceCrm({ fields = {}, sandbox = false }: { fields?: Partial<Record<CrmStream, readonly string[]>>; sandbox?: boolean } = {}):
Source<typeof salesforce | typeof salesforcesandbox> {
  const stream = (name: CrmStream): Source<typeof salesforce>['streams'][string] => {
    // Only a stream stored under `Id` reads changes: the stages are read in full.
    const named = fields[name], { object, id = 'Id' } = STREAMS[name], changes = id === 'Id', always = [...new Set(['Id', id])];
    if (named?.some(field => !FIELD.test(field))) throw new TypeError(`fields_invalid: ${name}`);
    // Salesforce refuses a field named twice, in any case, and the id is always read.
    const select = named === undefined ? 'FIELDS(ALL)' : [...always, ...named.filter(field => !always.some(read => read.toLowerCase() === field.toLowerCase()))].join(', ');
    const limit = named === undefined ? ALL_LIMIT : NAMED_LIMIT;
    // Not stated stable until a real org has shown that a record is never missing from a pass in the order of the ids.
    return { changes, stable: false, async *pages(client, { args, from, lookbackMs, signal }) {
      // Ignored, a filter would copy the records it was meant to keep out.
      if (Object.keys(args).length > 0) throw new TypeError(`args_unsupported: ${name}`);
      const since = changes ? from?.since : undefined, changedFrom = since === undefined ? null : Date.parse(since) - lookbackMs;
      let after = from?.page ?? null, started = from?.started ?? '';
      if ((after !== null && !ID.test(after)) || Number.isNaN(changedFrom)) throw new TypeError('from_invalid');
      // As in a walk of the catalogue, the first answer's own date bounds when the pass began: a clock that runs ahead would skip changes.
      const request: HttpClient['request'] = async (path, options) => {
        const before = Date.now(), sending = performance.now(), response = await client.request(path, options);
        const date = (httpDate(response.headers.get('date') ?? '', before) ?? Infinity) - (performance.now() - sending);
        started ||= instant(Math.min(before, date) - 1000);
        return response;
      };

      // Each query reads on from the last id, so a pass can go on from any answer, however long ago. One that filled its limit may have left more.
      for (let read = limit; read === limit;) {
        const asked = after, where = [...(changedFrom === null ? [] : [`SystemModstamp >= ${instant(changedFrom)}`]), ...(asked === null ? [] : [`Id > '${asked}'`])];
        const q = `SELECT ${select} FROM ${object}${where.length > 0 ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY Id LIMIT ${String(limit)}`;
        read = 0;
        // Salesforce may split one answer: the rest is at `nextRecordsUrl`.
        for (let path: string | undefined = QUERY; path !== undefined;) {
          const response = await request(path, { ...(path === QUERY && { query: { q } }), signal });
          const { done, nextRecordsUrl, records } = parseAnswer(answerSchema, responseJson(salesforce, response));
          path = done ? undefined : REST.exec(nextRecordsUrl ?? '')?.[1];
          const last = records.at(-1)?.Id;
          // More to come from nowhere or after no record, or an answer that does not move on: going on would delete the records not read, or never end.
          if ((!done && (path === undefined || last === undefined)) || last === asked) throw new ProviderHttpError('invalid_response', response.status);
          read += records.length;
          after = last ?? after;
          const ended = done && read < limit;
          yield { raw: records.map(stored(id)), done: ended, next: ended ? changes ? { page: null, since: started } : null : { page: after, started, ...(since === undefined ? {} : { since }) } };
        }
      }
    } };
  };
  return { entry: sandbox ? salesforcesandbox : salesforce, streams: { contacts: stream('contacts'), companies: stream('companies'), deals: stream('deals'), owners: stream('owners'), stages: stream('stages'), notes: stream('notes') } };
}

const postal = (raw: CrmRaw, kind: 'Mailing' | 'Other' | 'Billing' | 'Shipping') => address({ street: raw[`${kind}Street`], city: raw[`${kind}City`],
  region: raw[`${kind}State`], postalCode: raw[`${kind}PostalCode`], country: raw[`${kind}Country`] });
// A note is on one record, and the first three characters of an id name its object: 001 an account, 003 a contact, 006 an opportunity.
const parent = (raw: CrmRaw, prefix: string) => {
  const id = text(raw.ParentId);
  return id?.startsWith(prefix) === true ? id : null;
};
// An opportunity and a stage say it the same way.
const status = (raw: CrmRaw) => (raw.IsWon === true ? 'won' : raw.IsClosed === true ? 'lost' : raw.IsClosed === false ? 'open' : null);
const dated = (raw: CrmRaw) => ({ createdAt: time(raw.CreatedDate), updatedAt: time(raw.LastModifiedDate) });
const shared = (raw: CrmRaw) => ({ ownerId: text(raw.OwnerId), ...dated(raw) });

/** @internal Read through `crmRecord`. The fields are those of Salesforce's object reference, read 2026-12-28: no real org has answered yet. */
export const salesforceCrmShape: CrmShape = {
  contacts: raw => ({ firstName: text(raw.FirstName), lastName: text(raw.LastName), emails: texts([raw.Email]), phones: texts([raw.Phone, raw.MobilePhone]),
    jobTitle: text(raw.Title), companyId: text(raw.AccountId), addresses: [...postal(raw, 'Mailing'), ...postal(raw, 'Other')], ...shared(raw) }),
  companies: raw => ({ name: text(raw.Name), website: text(raw.Website), employees: number(raw.NumberOfEmployees), industry: text(raw.Industry),
    addresses: [...postal(raw, 'Billing'), ...postal(raw, 'Shipping')], ...shared(raw) }),
  // No pipeline and no contact: an opportunity has a stage by name, and its contacts are roles in a list of their own. Only an org with several currencies
  // has `CurrencyIsoCode`. Read with a field list that leaves out `IsClosed` and `IsWon`, the status is not known.
  deals: raw => ({ name: text(raw.Name), amount: number(raw.Amount), currency: text(raw.CurrencyIsoCode),
    status: status(raw), stageId: text(raw.StageName),
    closeDate: day(raw.CloseDate), companyId: text(raw.AccountId), ...shared(raw) }),
  // Every user of the org, also one of a portal or of Chatter only. A user is never deleted, only made inactive.
  owners: raw => ({ name: text(raw.Name), email: text(raw.Email), active: flag(raw.IsActive), ...dated(raw) }),
  // No pipeline: the stages are one list for the org.
  stages: raw => ({ name: text(raw.MasterLabel), order: number(raw.SortOrder), probability: percent(raw.DefaultProbability),
    status: status(raw), active: flag(raw.IsActive), ...dated(raw) }),
  // The classic notes, `Note`. The ones written in Lightning are `ContentNote`, and are not read.
  notes: raw => ({ body: text(raw.Body), contactId: parent(raw, '003'), companyId: parent(raw, '001'), dealId: parent(raw, '006'), ...shared(raw) }),
};
