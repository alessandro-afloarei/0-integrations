import { z } from 'zod';
import { close } from '../catalogue/close.js';
import type { Client } from '../client.js';
import { address, day, filled, lines, number, put, putAs, putNew, refused, text, texts, time, wholeName, type CrmFieldList, type CrmForming, type CrmRaw, type CrmShape, type CrmStream, type CrmValues, type CrmWriting } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import type { RequestOptions } from '../http.js';
import { responseJson } from '../http-response.js';
import { instant } from '../paging.js';
import { parseAnswer } from '../parse.js';
import { isRecord } from '../rules.js';
import { passStart, type Source, type Stream } from '../sync-source.js';

// Close publishes no number for its limits, and answers a request over them with a 429 and the seconds to wait, which the client waits for:
// https://developer.close.com/api/overview/rate-limits, read 2026-12-28. Its one example is 20 requests a second for a key.
const INTERVAL_MS = 100;
// A search stops after 10,000 results, with nothing that tells it from the end: https://developer.close.com/api/resources/advanced-filtering/search, read 2026-12-28.
// So a list is never followed that far: half of it, at one time, is refused.
const TIES_LIMIT = 5000;
// The fields of a lead and a contact that Close's reference has in every answer. A search returns only the ones it is asked for.
const LEAD_FIELDS = ['id', 'name', 'display_name', 'description', 'url', 'status_id', 'status_label', 'addresses', 'html_url', 'organization_id', 'created_by', 'updated_by',
  'date_created', 'date_updated'];
const CONTACT_FIELDS = ['id', 'lead_id', 'name', 'display_name', 'title', 'emails', 'phones', 'urls', 'organization_id', 'created_by', 'updated_by', 'date_created', 'date_updated'];

type Close = Client<typeof close>;
type Dated = 'date_created' | 'date_updated';
type Ask = (path: string, options: RequestOptions) => Promise<unknown>;
/**
 * One list, opened for a pass: the records sorted by `field` from the time `from`, which is included, and from the first with none. `deeper` is what the
 * request before answered as `next`, for more of the same request. `next` is null at the end of the list.
 */
type List = (ask: Ask) => (field: Dated, from: string | undefined, deeper: string | undefined) => Promise<{ records: unknown[]; next: string | null }>;
const listSchema = z.object({ data: z.array(z.unknown()), has_more: z.boolean() });
const searchSchema = z.object({ data: z.array(z.unknown()), cursor: z.string().min(1).nullable() });
const fieldsSchema = z.object({ fields: z.array(z.object({ id: z.string().min(1) })) });

// A list with filters and an order by date. `newest` is for the lists of activities, which have no other order: they are read from the newest down.
// A request goes deeper by position, which stays far under the most a list allows: 15,000 for the least of them.
const listed = (path: string, limit: number, newest = false): List => ask => async (field, from, deeper) => {
  const skip = Number(deeper ?? 0);
  const { data, has_more: more } = parseAnswer(listSchema, await ask(path, { query: { _limit: String(limit), _order_by: `${newest ? '-' : ''}${field}`,
    ...(from !== undefined && { [`${field}__${newest ? 'lte' : 'gte'}`]: from }), ...(skip > 0 && { _skip: String(skip) }) } }));
  return { records: data, next: more ? String(skip + data.length) : null };
};

// Leads and contacts have no filter by date on their lists, and a contact list stops at 15,000: https://developer.close.com/api/overview/pagination, read 2026-12-28.
// So they are searched, with the fields named: the ones above and the custom fields of the organisation, asked for once a pass. The schema of an object has the
// fields it shares with others too, which the list of its own ones leaves out: https://developer.close.com/api/resources/custom-fields, read 2026-12-31.
const searched = (object: 'lead' | 'contact', fields: readonly string[]): List => ask => {
  let names: string[] | undefined;
  const at = (name: string) => ({ type: 'regular_field', object_type: object, field_name: name });
  return async (field, from, deeper) => {
    names ??= [...fields, ...parseAnswer(fieldsSchema, await ask(`/custom_field_schema/${object}/`, {})).fields.map(({ id }) => `custom.${id}`)];
    const queries = [{ type: 'object_type', object_type: object },
      ...(from === undefined ? [] : [{ type: 'field_condition', field: at(field), condition: { type: 'moment_range', on_or_after: { type: 'fixed_utc', value: from } } }])];
    const { data, cursor } = parseAnswer(searchSchema, await ask('/data/search/', { method: 'POST', idempotent: true, json: { _limit: 200, _fields: { [object]: names },
      query: { type: 'and', queries }, sort: [{ direction: 'asc', field: at(field) }], ...(deeper !== undefined && { cursor: deeper }) } }));
    return { records: data, next: cursor };
  };
};

// Every page of a list that is short and has no order by date, in one go: the users, by position, and the statuses, which come in one answer.
const whole = (path: string, limit?: number): List => ask => async () => {
  const records: unknown[] = [];
  for (let more = true; more;) {
    const { data, has_more: next } = parseAnswer(listSchema, await ask(path, { query: limit === undefined ? {} : { _limit: String(limit), _skip: String(records.length) } }));
    // More to come after nothing: going on would ask for the same page with no end.
    if (next && data.length === 0) throw new ProviderHttpError('invalid_response', null);
    records.push(...data);
    more = next;
  }
  return { records, next: null };
};

/**
 * Each stream reads its lists one after the other. A list that can be long is read by the time of its records and not by position, which Close stops at a number
 * that differs by list: a request starts at the time of the last record read, and goes deeper by position or cursor only while a whole page has that one time.
 * The records of that one time are handed over together. A bookmark is the list's place among them and that time: `1:` is the start of the second list.
 */
const stream = (changes: boolean, stable: boolean, lists: readonly List[], newest = false): Stream<Close> => ({ changes, stable, async *pages(client, { args, from, lookbackMs, signal }) {
  if (Object.keys(args).length > 0) throw new TypeError('args_unsupported');
  const pass = passStart(from, changes), { since } = pass, [, index, start] = /^(\d):(.*)$/su.exec(from?.page ?? '0:') ?? [];
  const changedFrom = since === undefined ? undefined : Date.parse(since) - lookbackMs;
  if (index === undefined || Number(index) >= lists.length || (start !== '' && Number.isNaN(Date.parse(start ?? ''))) || Number.isNaN(changedFrom)) throw new TypeError('from_invalid');
  // Between full passes only what changed since the last one began, by the time of the change.
  const field = changedFrom === undefined ? 'date_created' : 'date_updated', floor = changedFrom === undefined ? undefined : instant(changedFrom);
  const ask: Ask = async (path, options) => responseJson(close, await pass.timed(() => client.request(path, { ...options, signal })));
  // The time a request for the records after this one starts from, in whole milliseconds: Close keeps finer ones, and one too few would leave records out.
  const edge = (record: unknown) => {
    const at = isRecord(record) && typeof record[field] === 'string' ? Date.parse(record[field]) : NaN;
    // More to come after no record, or after one with no time: there is no place to go on from.
    if (Number.isNaN(at)) throw new ProviderHttpError('invalid_response', null);
    return new Date(newest ? at + 1 : at).toISOString();
  };

  for (const [at, list] of lists.entries()) {
    if (at < Number(index)) continue;
    const read = list(ask), last = at === lists.length - 1;
    let boundary = at === Number(index) && start !== '' ? start : floor, deeper: string | undefined, held: unknown[] = [];
    for (let more = true; more;) {
      const { records, next } = await read(field, boundary, deeper);
      more = next !== null;
      held.push(...records);
      if (next !== null) {
        const reached = edge(records.at(-1));
        if (reached === boundary) {
          // A whole page at one time: the rest of that time is further down the same request. The same place again would be asked for with no end.
          if (held.length >= TIES_LIMIT || next === deeper) throw new ProviderHttpError('invalid_response', null);
          deeper = next;
          // Read on before handing anything over: the cursor of a search lasts 30 seconds, and what takes the records may take longer.
          continue;
        }
        [boundary, deeper] = [reached, undefined];
      }
      yield { raw: held, done: last && !more, next: pass.next(more ? `${String(at)}:${boundary ?? ''}` : last ? null : `${String(at + 1)}:`) };
      held = [];
    }
  }
} });

/**
 * Contacts, leads, opportunities, users, opportunity statuses, notes, tasks, and calls, meetings and emails for `syncWorker`, under the stream names `crmRecord`
 * reads: `contacts`, `companies`, `deals`, `owners`, `stages`, `notes`, `tasks` and `activities`.
 */
export function closeCrm(): Source<typeof close, CrmStream> {
  return { entry: close, minIntervalMs: INTERVAL_MS, streams: {
    contacts: stream(true, false, [searched('contact', CONTACT_FIELDS)]), companies: stream(true, false, [searched('lead', LEAD_FIELDS)]),
    // 250 is the most a request with an API key may ask for: https://developer.close.com/api/resources/opportunities/list, read 2026-12-28.
    deals: stream(true, false, [listed('/opportunity/', 250)]),
    owners: stream(false, false, [whole('/user/', 1000)]),
    // Every status of every pipeline, in one answer: https://developer.close.com/api/resources/opportunity-statuses/list, read 2026-12-28.
    stages: stream(false, true, [whole('/status/opportunity/')]),
    // The lists of activities filter by the time a record was created and not by the time it changed, so every pass reads them all.
    notes: stream(false, false, [listed('/activity/note/', 100, true)], true),
    // Only the tasks of leads, which is what the list answers with no type named: the rest are items of the inbox, such as a missed call.
    tasks: stream(true, false, [listed('/task/', 1000)]),
    activities: stream(false, false, ['call', 'meeting', 'email'].map(kind => listed(`/activity/${kind}/`, 100, true)), true),
  } };
}

const OBJECTS = { contacts: 'contact', companies: 'lead', deals: 'opportunity' } as const;
const namedSchema = z.object({ fields: z.array(z.object({ id: z.string().min(1), name: z.string(), type: z.string(), choices: z.array(z.string()).nullish() })) });
/** @internal Read through `crmFields`. Only the custom fields, the shared ones too: Close has no list of its own ones. */
export const closeCrmFields: CrmFieldList = async (client, stream) => parseAnswer(namedSchema, await client.json(`/custom_field_schema/${OBJECTS[stream]}/`)).fields
  .map(({ id, name: label, type, choices }) => ({ path: `custom.${id}`, label, type, custom: true, ...choices && { options: choices.map(value => ({ value, label: value })) } }));

const each = (values: unknown, field: string) => texts((Array.isArray(values) ? values.filter(isRecord) : []).map(value => value[field]));
const made = { createdAt: (raw: CrmRaw) => time(raw.date_created), updatedAt: (raw: CrmRaw) => time(raw.date_updated) };
// What a record is on is a lead, which is the company, and may be one of its contacts. Nothing but an opportunity status change names a deal.
const about = { contactId: (raw: CrmRaw) => text(raw.contact_id), companyId: (raw: CrmRaw) => text(raw.lead_id), dealId: 'unsupported' } as const;
const state = (type: unknown) => (type === 'active' ? 'open' : type === 'won' || type === 'lost' ? type : null);

/**
 * @internal Read through `crmRecord`. The fields are those of Close's reference, read 2026-12-28: no real organisation has been read through this yet, and the
 * reference shows a user only in an example.
 */
export const closeCrmShape: CrmShape = { streams: {
  // A contact has one name, not split in two, and no address or owner of its own.
  contacts: { firstName: 'unmapped', lastName: 'unmapped', emails: raw => each(raw.emails, 'email'), phones: raw => each(raw.phones, 'phone'), jobTitle: raw => text(raw.title),
    companyId: raw => text(raw.lead_id), addresses: 'unsupported', ownerId: 'unsupported', ...made },
  // A lead is the company. Its size and its industry are custom fields where an organisation keeps them.
  companies: { name: raw => text(raw.name), website: raw => text(raw.url), employees: 'unsupported', industry: 'unsupported',
    addresses: raw => (Array.isArray(raw.addresses) ? raw.addresses.filter(isRecord) : []).flatMap(({ address_1: line1, address_2: line2, city, state: region, zipcode: postalCode, country }) =>
      address({ street: texts([line1, line2]).join('\n'), city, region, postalCode, country })), ownerId: 'unsupported', ...made },
  // An opportunity has no name. Its value is in cents, and `date_won` is the day it was won, or the day it is expected to close while it is active.
  deals: { name: 'unsupported', amount: raw => { const cents = number(raw.value); return cents === null ? null : cents / 100; }, currency: raw => text(raw.value_currency),
    status: raw => state(raw.status_type), stageId: raw => text(raw.status_id), pipelineId: raw => text(raw.pipeline_id), closeDate: raw => day(raw.date_won),
    companyId: raw => text(raw.lead_id), contactId: raw => text(raw.contact_id), ownerId: raw => text(raw.user_id), ...made },
  // Whether a user is still a member is on the organisation, not on the user.
  owners: { name: raw => text(texts([raw.first_name, raw.last_name]).join(' ')), email: raw => text(raw.email), active: 'unmapped', ...made },
  // The order of the statuses is the one of the answer, which no field has.
  stages: { name: raw => text(raw.label), pipelineId: raw => text(raw.pipeline_id), order: 'unmapped', probability: 'unsupported', status: raw => state(raw.type), active: 'unsupported',
    createdAt: 'unsupported', updatedAt: 'unsupported' },
  // The body is HTML, or the plain text where a note has none.
  notes: { body: raw => text(raw.note_html) ?? text(raw.note), ...about, ownerId: raw => text(raw.user_id), ...made },
  // A task is one text, and one with no due day still has a `date`. When it was done is on another record, the activity that its completion logs.
  tasks: { subject: raw => text(raw.text), body: 'unsupported', status: raw => (raw.is_complete === true ? 'done' : raw.is_complete === false ? 'open' : null), dueDate: raw => (raw.is_dateless === true ? null : day(raw.date)),
    completedAt: 'unmapped', priority: raw => text(raw.priority), type: 'unsupported', ...about, ownerId: raw => text(raw.assigned_to), ...made },
  // A call, a meeting or an email, by `_type`. A call has no title, only a meeting has a stated end, and an email that was not sent has no start.
  activities: { type: raw => (raw._type === 'Call' ? 'call' : raw._type === 'Meeting' ? 'meeting' : raw._type === 'Email' ? 'email' : null),
    subject: raw => (raw._type === 'Call' ? undefined : text(raw._type === 'Email' ? raw.subject : raw.title)), body: raw => text(raw._type === 'Email' ? raw.body_text : raw.note),
    startAt: raw => time(raw._type === 'Meeting' ? raw.starts_at : raw._type === 'Email' ? raw.date_sent : raw.activity_at), endAt: raw => (raw._type === 'Meeting' ? time(raw.ends_at) : undefined),
    direction: raw => (raw._type === 'Meeting' ? undefined : raw.direction === 'inbound' || raw.direction === 'incoming' ? 'inbound'
      : raw.direction === 'outbound' || raw.direction === 'outgoing' ? 'outbound' : null),
    ...about, ownerId: raw => text(raw.user_id), ...made },
} };

// A whole number of cents, but for the last digits a sum of decimals may have.
const inCents = (amount: number) => {
  const cents = Math.round(amount * 100);
  return Number.isSafeInteger(cents) && Math.abs(cents / 100 - amount) <= Math.abs(amount) * 4 * Number.EPSILON ? cents : refused('amount');
};
const putWholeName = (_value: string | null, creating: boolean, all: CrmValues['contacts']) => ({ name: wholeName(all, creating).full });
/**
 * @internal Written through `crmCreate` and `crmUpdate`. A contact and an opportunity stay with the lead they were made for, and one made with none gets a new lead. `null` leaves
 * a contact's field as it is, and no page says how it is emptied. An amount is in cents, in the organisation's currency:
 * https://developer.close.com/api/resources/contacts/update and https://developer.close.com/api/resources/opportunities/update, read 2026-12-31.
 */
export const closeCrmWriting: CrmWriting = { entry: close, fields: {
  contacts: { firstName: putWholeName, lastName: putWholeName, emails: values => ({ emails: (values ?? []).map(email => ({ email })) }), // Close drops a phone such as `n/a`.
    phones: values => ({ phones: (values ?? []).map(phone => (/\d/u.test(phone) ? { phone } : refused('phones'))) }),
    jobTitle: put('title'), companyId: putNew('lead_id'), addresses: 'unsupported', ownerId: 'unsupported' },
  companies: { name: put('name'), website: put('url'), employees: 'unsupported', industry: 'unsupported',
    addresses: given => ({ addresses: (given ?? []).map(({ street, city, region, postalCode, country }) => {
      const [line1, line2] = lines(street, 2);
      return filled([['address_1', line1], ['address_2', line2], ['city', city], ['state', region], ['zipcode', postalCode], ['country', country]]);
    }) }), ownerId: 'unsupported' },
  deals: { name: 'unsupported', amount: putAs('value', inCents), currency: 'unsupported', status: 'unsupported', stageId: put('status_id'),
    pipelineId: putNew('pipeline_id'), closeDate: put('date_won'), companyId: putNew('lead_id'), contactId: put('contact_id'), ownerId: put('user_id') },
}, own: (path, value) => (/^custom\.\w+$/u.test(path) ? { [path]: value } : undefined),
request: (stream, json, id) => [`/${OBJECTS[stream]}/${id === undefined ? '' : `${id}/`}`, { method: id === undefined ? 'POST' : 'PUT', json }], id: 'id' };

/** @internal Read through `crmForm`. Close and its organisations require nothing of these records: https://developer.close.com/api/resources/custom-fields, read 2026-12-31. */
export const closeCrmForming: CrmForming = { as: { contacts: {}, companies: {}, deals: {} }, needs: { contacts: [], companies: [], deals: [] },
  defined: async (client, stream) => (await closeCrmFields(client, stream)).map(field => ({ ...field, key: field.path, writable: true, required: false })) };
