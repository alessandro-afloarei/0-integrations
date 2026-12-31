import { z } from 'zod';
import { salesforce } from '../catalogue/salesforce.js';
import { salesforcesandbox } from '../catalogue/salesforcesandbox.js';
import { address, atMost, day, filled, flag, number, percent, put, putEach, putNew, text, texts, time, type CrmField, type CrmFieldList, type CrmForming, type CrmObjectList, type CrmRaw, type CrmReader, type CrmShape, type CrmStream, type CrmValues, type CrmWriting } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import { responseJson } from '../http-response.js';
import { instant } from '../paging.js';
import { parseAnswer } from '../parse.js';
import { passStart, type CustomSource, type Source } from '../sync-source.js';

// A deal names its stage by `ApiName`, so that is the id a stage is stored under. The stages are few and their reference states no time of change, so every pass
// reads them all: https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_opportunitystage.htm, read 2026-12-28.
// A call or an email that was logged is a `Task` too, told apart by `TaskSubtype`, which cannot be changed. A to-do is every other one, also one with no subtype:
// https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_task.htm, read 2026-12-28.
const LOGGED = "'Call', 'Email', 'ListEmail'";
// The activities are two objects read one after the other: the events, without the copies an event has for each person invited, and the logged calls and emails:
// https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_event.htm, read 2026-12-28.
type Part = { object: string; only?: string };
type Read = Part & { id?: 'Id' | 'ApiName'; then?: Part };
const STREAMS: Record<CrmStream, Read> = { contacts: { object: 'Contact' }, companies: { object: 'Account' },
  deals: { object: 'Opportunity' }, owners: { object: 'User' }, stages: { object: 'OpportunityStage', id: 'ApiName' }, notes: { object: 'Note' },
  tasks: { object: 'Task', only: `(TaskSubtype NOT IN (${LOGGED}) OR TaskSubtype = null)` },
  activities: { object: 'Event', only: 'IsChild = false', then: { object: 'Task', only: `TaskSubtype IN (${LOGGED})` } } };
const QUERY = salesforce.operations.query.path;
// `FIELDS(ALL)` is answered only with a limit of at most 200 rows, and a query of named fields with up to 2,000 a request:
// https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_fields.htm and
// https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/resources_query.htm, read 2026-12-28.
const ALL_LIMIT = 200, NAMED_LIMIT = 2000;
// Both go into the text of a query.
const ID = /^[a-zA-Z0-9]{18}$/u, FIELD = /^[a-zA-Z]\w*$/u;
// The name of an object the org made, or that a package brought: https://developer.salesforce.com/docs/platform/object-reference/guide/sforce-api-objects-custom-objects.html,
// read 2026-12-31. It has the same `SystemModstamp`.
const OWN_OBJECT = /^[a-zA-Z]\w*__c$/u;
const answerSchema = z.object({ done: z.boolean(), nextRecordsUrl: z.string().optional(), records: z.array(z.object({ Id: z.string().regex(ID) }).loose()) });
// Where the rest of an answer is, as a path under the entry's base. Anything else is not followed.
const REST = new RegExp(`^/services(${QUERY}/[\\w-]+)$`, 'u');
// `attributes` names the API version, and a field the org adds is empty at first: neither may make every record a changed one.
const stored = (id: 'Id' | 'ApiName') => (row: { Id: string } & CrmRaw) =>
  ({ id: row[id], ...Object.fromEntries(Object.entries(row).filter(([name, value]) => name !== 'attributes' && value !== null)) });

const describedSchema = z.object({ fields: z.array(z.object({ name: z.string(), label: z.string(), type: z.string(), custom: z.boolean(),
  picklistValues: z.array(z.object({ value: z.string(), label: z.string().nullish(), active: z.boolean() })).nullish() })) });
// An option that is no longer offered is left out.
const fieldOf = ({ name, label, type, custom, picklistValues }: z.infer<typeof describedSchema>['fields'][number]): CrmField => {
  const options = (picklistValues ?? []).filter(({ active }) => active).map(({ value, label: named }) => ({ value, label: named ?? value }));
  return { path: name, label, type, custom, ...options.length > 0 && { options } };
};
const described = (client: CrmReader, object: string) => client.json(salesforce.operations['objects.describe'].path.replace('{object}', object));
const fieldsOf = async (client: CrmReader, object: string): Promise<CrmField[]> => parseAnswer(describedSchema, await described(client, object)).fields.map(fieldOf);
/** @internal Read through `crmFields`. */
export const salesforceCrmFields: CrmFieldList = (client, stream) => fieldsOf(client, STREAMS[stream].object);
const objectsSchema = z.object({ sobjects: z.array(z.object({ name: z.string(), labelPlural: z.string(), customSetting: z.boolean(), queryable: z.boolean() })) });
/**
 * @internal Read through `crmObjects` and `crmFields`. A custom setting is an object by its name, and holds the settings of a package:
 * https://developer.salesforce.com/docs/platform/api-rest/guide/dome-describeglobal.html, read 2026-12-31.
 */
export const salesforceCrmObjects: CrmObjectList = { is: object => OWN_OBJECT.test(object), fields: fieldsOf, list: async client =>
  parseAnswer(objectsSchema, await client.json(salesforce.operations['objects.list'].path)).sobjects
    .filter(({ name, customSetting, queryable }) => queryable && !customSetting && OWN_OBJECT.test(name)).map(({ name, labelPlural }) => ({ stream: `custom:${name}`, label: labelPlural })) };

/**
 * Contacts, accounts, opportunities, users, opportunity stages, notes, tasks and activities (events and logged calls and emails) for `syncWorker`, under the
 * stream names `crmRecord` reads: `contacts`, `companies`, `deals`, `owners`, `stages`, `notes`, `tasks` and `activities`.
 * A stream `custom:<API name>`, such as `custom:Invoice__c`, is an object the org made, as `crmObjects` lists them.
 * Every field of the org, 200 records a request, or only the ones named here, up to 2,000 a request. `sandbox: true` is the source for the sandbox entry.
 */
export function salesforceCrm({ fields = {}, sandbox = false }: { fields?: Partial<Record<CrmStream, readonly string[]>>; sandbox?: boolean } = {}):
CustomSource<typeof salesforce | typeof salesforcesandbox, CrmStream> {
  const stream = (name: string, { id = 'Id', then, ...first }: Read, named?: readonly string[]): Source<typeof salesforce>['streams'][string] => {
    // Only a stream stored under `Id` reads changes: the stages are read in full.
    const parts = then ? [first, then] : [first], changes = id === 'Id', always = [...new Set(['Id', id])];
    // Two objects do not have the same fields.
    if (named?.some(field => !FIELD.test(field)) === true || (named !== undefined && then !== undefined)) throw new TypeError(`fields_invalid: ${name}`);
    // Salesforce refuses a field named twice, in any case, and the id is always read.
    const select = named === undefined ? 'FIELDS(ALL)' : [...always, ...named.filter(field => !always.some(read => read.toLowerCase() === field.toLowerCase()))].join(', ');
    const limit = named === undefined ? ALL_LIMIT : NAMED_LIMIT;
    // Not stated stable until a real org has shown that a record is never missing from a pass in the order of the ids.
    return { changes, stable: false, async *pages(client, { args, from, lookbackMs, signal }) {
      // Ignored, a filter would copy the records it was meant to keep out.
      if (Object.keys(args).length > 0) throw new TypeError(`args_unsupported: ${name}`);
      const pass = passStart(from, changes), { since } = pass, changedFrom = since === undefined ? null : Date.parse(since) - lookbackMs;
      // A bookmark is the last id read, and for a stream of two objects the object before it: `Task:` is the start of the tasks.
      const [, at, last = null] = then === undefined ? [null, first.object, from?.page] : /^(\w+):(\w*)$/u.exec(from?.page ?? `${first.object}:`) ?? [];
      // Only the bookmark of two objects may have no id, at the start of an object.
      const resumed = then !== undefined && last === '' ? null : last;
      let part = parts.findIndex(({ object }) => object === at);
      if (part < 0 || (resumed !== null && !ID.test(resumed)) || Number.isNaN(changedFrom)) throw new TypeError('from_invalid');

      for (let after = resumed; part < parts.length; part += 1, after = null) {
        const { object, only } = parts[part] ?? first, following = parts[part + 1]?.object;
        // Each query reads on from the last id, so a pass can go on from any answer, however long ago. One that filled its limit may have left more.
        for (let read = limit; read === limit;) {
          const asked: string | null = after, where = [...(only === undefined ? [] : [only]), ...(changedFrom === null ? [] : [`SystemModstamp >= ${instant(changedFrom)}`]),
            ...(asked === null ? [] : [`Id > '${asked}'`])];
          const q = `SELECT ${select} FROM ${object}${where.length > 0 ? ` WHERE ${where.join(' AND ')}` : ''} ORDER BY Id LIMIT ${String(limit)}`;
          read = 0;
          // Salesforce may split one answer: the rest is at `nextRecordsUrl`.
          for (let path: string | undefined = QUERY; path !== undefined;) {
            const sent: string = path, response = await pass.timed(() => client.request(sent, { ...(sent === QUERY && { query: { q } }), signal }));
            const { done, nextRecordsUrl, records } = parseAnswer(answerSchema, responseJson(salesforce, response));
            path = done ? undefined : REST.exec(nextRecordsUrl ?? '')?.[1];
            const reached = records.at(-1)?.Id;
            // More to come from nowhere or after no record, or an answer that does not move on: going on would delete the records not read, or never end.
            if ((!done && (path === undefined || reached === undefined)) || reached === asked) throw new ProviderHttpError('invalid_response', response.status);
            read += records.length;
            after = reached ?? after;
            const ended = done && read < limit, here = then === undefined ? after : `${object}:${after ?? ''}`;
            yield { raw: records.map(stored(id)), done: ended && following === undefined, next: pass.next(ended ? following === undefined ? null : `${following}:` : here) };
          }
        }
      }
    } };
  };
  const ready = (name: CrmStream) => stream(name, STREAMS[name], fields[name]);
  return { entry: sandbox ? salesforcesandbox : salesforce, custom: object => (OWN_OBJECT.test(object) ? stream(`custom:${object}`, { object }) : undefined),
    streams: { contacts: ready('contacts'), companies: ready('companies'), deals: ready('deals'), owners: ready('owners'), stages: ready('stages'), notes: ready('notes'), tasks: ready('tasks'), activities: ready('activities') } };
}

const postal = (kind: 'Mailing' | 'Other' | 'Billing' | 'Shipping') => (raw: CrmRaw) => address({ street: raw[`${kind}Street`], city: raw[`${kind}City`],
  region: raw[`${kind}State`], postalCode: raw[`${kind}PostalCode`], country: raw[`${kind}Country`] });
// A note or a task may be on a record of several kinds, and the first three characters of an id name its object: 001 an account, 003 a contact,
// 006 an opportunity, 00U an event.
const of = (value: unknown, prefix: string) => {
  const id = text(value);
  return id?.startsWith(prefix) === true ? id : null;
};
// An opportunity and a stage say it the same way.
const status = (raw: CrmRaw) => (raw.IsWon === true ? 'won' : raw.IsClosed === true ? 'lost' : raw.IsClosed === false ? 'open' : null);
const dated = { createdAt: (raw: CrmRaw) => time(raw.CreatedDate), updatedAt: (raw: CrmRaw) => time(raw.LastModifiedDate) };
const shared = { ownerId: (raw: CrmRaw) => text(raw.OwnerId), ...dated };
// `WhoId` is a contact or a lead, `WhatId` an opportunity among others, and Salesforce works out the account of either.
const about = { contactId: (raw: CrmRaw) => of(raw.WhoId, '003'), companyId: (raw: CrmRaw) => text(raw.AccountId), dealId: (raw: CrmRaw) => of(raw.WhatId, '006') };
// An event is a meeting. Its id is the one `salesforceCrm` stored it under.
const meeting = (stored: CrmRaw) => of(stored.id, '00U') !== null;

/** @internal Read through `crmRecord`. The fields are those of Salesforce's object reference, read 2026-12-28: no real org has answered yet. */
export const salesforceCrmShape: CrmShape = { streams: {
  contacts: { firstName: raw => text(raw.FirstName), lastName: raw => text(raw.LastName), emails: raw => texts([raw.Email]), phones: raw => texts([raw.Phone, raw.MobilePhone]),
    jobTitle: raw => text(raw.Title), companyId: raw => text(raw.AccountId), addresses: raw => [...postal('Mailing')(raw), ...postal('Other')(raw)], ...shared },
  companies: { name: raw => text(raw.Name), website: raw => text(raw.Website), employees: raw => number(raw.NumberOfEmployees), industry: raw => text(raw.Industry),
    addresses: raw => [...postal('Billing')(raw), ...postal('Shipping')(raw)], ...shared },
  // An opportunity has a stage by name and no pipeline, and its contacts are roles in a list of their own. Only an org with several currencies has
  // `CurrencyIsoCode`. Read with a field list that leaves out `IsClosed` and `IsWon`, the status is not known.
  deals: { name: raw => text(raw.Name), amount: raw => number(raw.Amount), currency: raw => text(raw.CurrencyIsoCode), status, stageId: raw => text(raw.StageName),
    pipelineId: 'unsupported', closeDate: raw => day(raw.CloseDate), companyId: raw => text(raw.AccountId), contactId: 'unmapped', ...shared },
  // Every user of the org, also one of a portal or of Chatter only. A user is never deleted, only made inactive.
  owners: { name: raw => text(raw.Name), email: raw => text(raw.Email), active: raw => flag(raw.IsActive), ...dated },
  // The stages are one list for the org, with no pipeline.
  stages: { name: raw => text(raw.MasterLabel), pipelineId: 'unsupported', order: raw => number(raw.SortOrder), probability: raw => percent(raw.DefaultProbability), status,
    active: raw => flag(raw.IsActive), ...dated },
  // The classic notes, `Note`. The ones written in Lightning are `ContentNote`, and are not read.
  notes: { body: raw => text(raw.Body), contactId: raw => of(raw.ParentId, '003'), companyId: raw => of(raw.ParentId, '001'), dealId: raw => of(raw.ParentId, '006'), ...shared },
  tasks: { subject: raw => text(raw.Subject), body: raw => text(raw.Description), status: raw => (raw.IsClosed === true ? 'done' : raw.IsClosed === false ? 'open' : null),
    dueDate: raw => day(raw.ActivityDate), completedAt: raw => time(raw.CompletedDateTime), priority: raw => text(raw.Priority), type: raw => text(raw.TaskSubtype),
    ...about, ...shared },
  // An event is a meeting, from its start to its end, with no direction. A logged call or email is a `Task`: it has no time of its own, so it starts when it
  // was saved as done, or else on its day, and has no end. A call's direction is its `CallType`.
  activities: {
    type: (raw, stored) => (meeting(stored) ? 'meeting' : raw.TaskSubtype === 'Call' ? 'call' : raw.TaskSubtype === 'Email' || raw.TaskSubtype === 'ListEmail' ? 'email' : null),
    subject: raw => text(raw.Subject), body: raw => text(raw.Description),
    startAt: (raw, stored) => (meeting(stored) ? time(raw.StartDateTime) : time(raw.CompletedDateTime) ?? time(raw.ActivityDate)),
    endAt: (raw, stored) => (meeting(stored) ? time(raw.EndDateTime) : undefined),
    direction: (raw, stored) => (meeting(stored) ? undefined : raw.CallType === 'Inbound' ? 'inbound' : raw.CallType === 'Outbound' ? 'outbound' : null), ...about, ...shared },
}, custom: shared };

const postalPut = (kinds: readonly string[]) => (given: CrmValues['contacts']['addresses'], creating: boolean): CrmRaw => {
  const addresses = atMost('addresses', kinds.length, given);
  return filled(kinds.flatMap((kind, index) => {
    const { street, city, region, postalCode, country } = addresses[index] ?? {};
    return [[`${kind}Street`, street], [`${kind}City`, city], [`${kind}State`, region], [`${kind}PostalCode`, postalCode], [`${kind}Country`, country]] as const;
  }), creating ? undefined : null);
};
/**
 * @internal Written through `crmCreate` and `crmUpdate`. `null` empties a field: https://developer.salesforce.com/docs/platform/api-rest/guide/dome-update-fields.html.
 * A deal is won or lost by its stage, and takes a contact only when it is made:
 * https://developer.salesforce.com/docs/atlas.en-us.object_reference.meta/object_reference/sforce_api_objects_opportunity.htm, both read 2026-12-31.
 */
export const salesforceCrmWriting: CrmWriting = { entry: salesforce, fields: {
  contacts: { firstName: put('FirstName', null), lastName: put('LastName', null), emails: putEach('emails', ['Email'], null), phones: putEach('phones', ['Phone', 'MobilePhone'], null),
    jobTitle: put('Title', null), companyId: put('AccountId', null), addresses: postalPut(['Mailing', 'Other']), ownerId: put('OwnerId', null) },
  companies: { name: put('Name', null), website: put('Website', null), employees: put('NumberOfEmployees', null), industry: put('Industry', null),
    addresses: postalPut(['Billing', 'Shipping']), ownerId: put('OwnerId', null) },
  deals: { name: put('Name', null), amount: put('Amount', null), currency: put('CurrencyIsoCode', null), status: 'unsupported', stageId: put('StageName', null), pipelineId: 'unsupported',
    closeDate: put('CloseDate', null), companyId: put('AccountId', null), contactId: putNew('ContactId'), ownerId: put('OwnerId', null) },
}, // Several values of one field are joined with a semicolon.
own: (path, value) => (FIELD.test(path) ? { [path]: Array.isArray(value) ? value.join(';') : value } : undefined),
request: (stream, fields, id) => [`${salesforce.operations['objects.list'].path}/${STREAMS[stream].object}${id === undefined ? '' : `/${id}`}`, { method: id === undefined ? 'POST' : 'PATCH', json: fields }],
id: 'id' };

const createSchema = z.object({ fields: z.array(describedSchema.shape.fields.element.extend({ nillable: z.boolean(), createable: z.boolean(), defaultedOnCreate: z.boolean() })) });
/**
 * @internal Read through `crmForm`. The list has "only the fields that the user can view", so one that is not in it is not on the form. A field needs a value when it cannot be empty and Salesforce
 * fills in none. The first address goes to the first group of its fields, so only that group makes `addresses`. A rule of a page layout or a validation rule is not in the list:
 * https://developer.salesforce.com/docs/atlas.en-us.api.meta/api/sforce_api_calls_describesobjects_describesobjectresult.htm, read 2026-12-31.
 */
export const salesforceCrmForming: CrmForming = { as: {
  contacts: { firstName: ['FirstName'], lastName: ['LastName'], emails: ['Email'], phones: ['Phone', 'MobilePhone'], jobTitle: ['Title'], companyId: ['AccountId'],
    addresses: ['MailingStreet', 'MailingCity', 'MailingState', 'MailingPostalCode', 'MailingCountry'], ownerId: ['OwnerId'] },
  companies: { name: ['Name'], website: ['Website'], employees: ['NumberOfEmployees'], industry: ['Industry'],
    addresses: ['BillingStreet', 'BillingCity', 'BillingState', 'BillingPostalCode', 'BillingCountry'], ownerId: ['OwnerId'] },
  deals: { name: ['Name'], amount: ['Amount'], currency: ['CurrencyIsoCode'], stageId: ['StageName'], closeDate: ['CloseDate'], companyId: ['AccountId'], contactId: ['ContactId'], ownerId: ['OwnerId'] },
}, needs: { contacts: ['lastName'], companies: ['name'], deals: ['name', 'stageId', 'closeDate'] },
defined: async (client, stream) => parseAnswer(createSchema, await described(client, STREAMS[stream].object)).fields
  .map(field => ({ ...fieldOf(field), key: field.name, writable: field.createable, required: !field.nillable && !field.defaultedOnCreate })) };
