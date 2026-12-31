import { z } from 'zod';
import { pipedrive } from '../catalogue/pipedrive.js';
import { address, atMost, day, filled, flag, not, number, percent, put, refused, text, texts, time, type CrmField, type CrmFieldList, type CrmFielded, type CrmForming, type CrmRaw, type CrmReader, type CrmShape, type CrmStream, type CrmValues, type CrmWriting } from '../crm-shape.js';
import type { RequestOptions } from '../client.js';
import { ProviderHttpError } from '../errors.js';
import { responseJson } from '../http-response.js';
import { instant } from '../paging.js';
import { parseAnswer } from '../parse.js';
import { isRecord } from '../rules.js';
import { catalogueSource, passStart, type Followed, type Source, type Stream } from '../sync-source.js';
import { webhookAccount } from '../webhooks.js';

// The least Pipedrive allows an API token is 20 requests in 2 seconds: https://pipedrive.readme.io/docs/core-api-concepts-rate-limiting, and a real account
// answered the 21st with a 429 on 2026-12-27.
const INTERVAL_MS = 150;

// An activity that is a call, a meeting or an email is of another kind than something to do. The reference names `call` and `meeting` as keys of types
// and does not list the others: https://developers.pipedrive.com/docs/api/v1/ActivityTypes, read 2026-12-28.
const HAPPENED = new Set<unknown>(['call', 'meeting', 'email']);
const toDo = (activity: unknown) => !(isRecord(activity) && HAPPENED.has(activity.type));
// A list read as it is, with only some of its records kept.
const only = <C>(list: Stream<C>, keep: (record: unknown) => boolean): Stream<C> => ({ ...list,
  async *pages(client, input) { for await (const page of list.pages(client, input)) yield { ...page, raw: page.raw.filter(keep) }; } });
const usersSchema = z.object({ data: z.array(z.object({ id: z.number().int() }).loose()) });
// The most a request may ask for: https://pipedrive.readme.io/docs/core-api-concepts-pagination, read 2026-12-28.
const NOTES_LIMIT = 500;
// The reference does not say what the list is when there is no note, so `null` is read as none.
const notesSchema = z.object({ data: z.array(z.object({ id: z.number().int() }).loose()).nullable(),
  additional_data: z.object({ pagination: z.object({ more_items_in_collection: z.boolean() }).optional() }).nullish() });
// What the list of an account's webhooks says of each, and what creating one answers: https://developers.pipedrive.com/docs/api/v1/Webhooks, read 2026-12-30.
// The reference does not say what the list is when there is none, so `null` is read as none.
const hook = z.object({ id: z.number().int() }).loose(), hooksSchema = z.object({ data: z.array(hook).nullable() }), madeSchema = z.object({ data: hook });
// Every event of every kind of record, which is one of the 40 webhooks a user may have.
const EVERY = { event_action: '*', event_object: '*', version: '2.0' };

type Api = { json(path: string, options?: RequestOptions): Promise<unknown> };
// The webhooks of this user that go to the app. Whatever else goes there is an older one or a second one: the address is the library's own.
const hooksTo = async (client: Api, { url, account, signal }: Omit<Followed, 'secret'>) => {
  const owner = account.slice(account.indexOf(':') + 1);
  return (parseAnswer(hooksSchema, await client.json('/v1/webhooks', { ...signal && { signal } })).data ?? [])
    .filter(found => found.subscription_url === url && text(found.owner_id) === owner && (found.remove_time ?? null) === null);
};
// One that another turn has deleted meanwhile is gone all the same.
const drop = (client: Api, id: number, signal?: AbortSignal) => client.json(`/v1/webhooks/${String(id)}`, { method: 'DELETE', ...signal && { signal } })
  .catch((error: unknown) => { if (!(error instanceof ProviderHttpError && error.code === 'not_found')) throw error; });

async function follow(client: Api, { secret, ...to }: Followed): Promise<void> {
  const { url, signal } = to, colon = secret.indexOf(':');
  // What the handler checks a delivery against is `user:password`.
  if (colon < 0 || colon === secret.length - 1) throw new TypeError('webhook_secret_invalid: pipedrive');
  const asked = { ...EVERY, http_auth_user: secret.slice(0, colon), http_auth_password: secret.slice(colon + 1) };
  // And authorized with its owner: one made for another user sends only what that user may see, "the webhook will only be sent if the user has access".
  const whole = (found: Readonly<Record<string, unknown>>) => Object.entries(asked).every(([name, value]) => found[name] === value) && found.user_id === found.owner_id;
  let ours = await hooksTo(client, to);
  if (!ours.some(whole)) {
    // First, what none of is whole: with the 40 a user may have all taken, there would be no place for the new one.
    for (const { id } of ours) await drop(client, id, signal);
    const made = parseAnswer(madeSchema, await client.json('/v1/webhooks', { method: 'POST', json: { name: '0-integrations', subscription_url: url, ...asked }, ...signal && { signal } })).data.id;
    ours = await hooksTo(client, to);
    // Listed in another form than it was asked for, it would be made again before every full pass, up to the 40 a user may have.
    if (!ours.some(whole)) {
      await drop(client, made, signal);
      throw new ProviderHttpError('invalid_response', null);
    }
  }
  // Two turns at once make two: both keep the one with the lowest id.
  const keep = Math.min(...ours.filter(whole).map(({ id }) => id));
  for (const { id } of ours) if (id !== keep) await drop(client, id, signal);
}

// The streams that read each kind of record a webhook of version 2.0 names in `meta.entity`: https://pipedrive.readme.io/docs/guide-for-webhooks-v2, read 2026-12-29.
const WOKEN: Readonly<Record<string, readonly CrmStream[]>> = { person: ['contacts'], organization: ['companies'], deal: ['deals'], stage: ['stages'], note: ['notes'],
  activity: ['tasks', 'activities'], user: ['owners'] };

/**
 * Persons, organizations, deals, users, stages, notes and activities for `syncWorker`, under the stream names `crmRecord` reads: `contacts`, `companies`, `deals`,
 * `owners`, `stages`, `notes`, `tasks` and `activities`. Its `wakes` reads a webhook of version 2.0, for the worker's `onDelivery`, and its `follow` has the account send them.
 */
export function pipedriveCrm(): Source<typeof pipedrive, CrmStream> {
  const source = catalogueSource(pipedrive, { contacts: { operation: 'persons.list' }, companies: { operation: 'organizations.list' }, deals: { operation: 'deals.list' },
    stages: { operation: 'stages.list' }, activities: { operation: 'activities.list' } },
    { minIntervalMs: INTERVAL_MS });
  // One answer has every user of the company, with no page and no filter for what changed, so one pass is enough to know that a user is gone:
  // https://developers.pipedrive.com/docs/api/v1/Users#getUsers, read 2026-12-28.
  const { activities, ...lists } = source.streams;
  return { ...source, follow,
    // A field the account added is left out whole: beside its `value` it may have a currency, or the parts of an address.
    fieldAt: path => [/^custom_fields\.[^.]+/u.exec(path)?.[0] ?? path],
    async unfollow(client, to) { for (const { id } of await hooksTo(client, to)) await drop(client, id, to.signal); },
    // A webhook is its owner's, who is the one whose key or grant made it unless it was made for another user. The entry says where a delivery names the two.
    wakes: body => {
      const account = webhookAccount(pipedrive.webhook, body), entity = isRecord(body) && isRecord(body.meta) ? body.meta.entity : undefined;
      const streams = typeof entity === 'string' && Object.hasOwn(WOKEN, entity) ? WOKEN[entity] : undefined;
      return account === null || !streams ? [] : [{ account, streams }];
    },
    streams: { ...lists, tasks: only(activities, toDo), activities: only(activities, activity => !toDo(activity)), owners: { changes: false, stable: true, async *pages(client, { args, signal }) {
    if (Object.keys(args).length > 0) throw new TypeError('args_unsupported: owners');
    yield { raw: parseAnswer(usersSchema, await client.json('/v1/users', { signal })).data, next: null, done: true };
  } },
  // Notes are listed by the older version only, by position, in the order of their ids, with `updated_since` for what changed:
  // https://developers.pipedrive.com/docs/api/v1/Notes#getNotes, read 2026-12-28. The entry's paging refuses a list that is `null`, so they are read here.
  notes: { changes: true, stable: false, async *pages(client, { args, from, lookbackMs, signal }) {
    if (Object.keys(args).length > 0) throw new TypeError('args_unsupported: notes');
    const pass = passStart(from), { since } = pass, changedFrom = since === undefined ? null : Date.parse(since) - lookbackMs;
    let start = Number(from?.page ?? 0);
    if (!Number.isSafeInteger(start) || start < 0 || Number.isNaN(changedFrom)) throw new TypeError('from_invalid');
    for (let more = true; more;) {
      const response = await pass.timed(() => client.request('/v1/notes', { signal, query: { start: String(start), limit: String(NOTES_LIMIT), sort: 'id ASC',
        ...(changedFrom === null ? {} : { updated_since: instant(changedFrom) }) } }));
      const { data, additional_data: paged } = parseAnswer(notesSchema, responseJson(pipedrive, response)), notes = data ?? [];
      more = paged?.pagination?.more_items_in_collection === true;
      // More to come after no note: going on would never end, and ending here would delete the notes not read.
      if (more && notes.length === 0) throw new ProviderHttpError('invalid_response', response.status);
      start += notes.length;
      yield { raw: notes, done: !more, next: pass.next(more ? String(start) : null) };
    }
  } } } };
}

const FIELDS = { contacts: 'personFields', companies: 'organizationFields', deals: 'dealFields' } as const;
const PATHS = { contacts: 'persons', companies: 'organizations', deals: 'deals' } as const;
const fieldsSchema = z.object({ data: z.array(z.object({ field_name: z.string(), field_code: z.string(), field_type: z.string(), is_custom_field: z.boolean(),
  options: z.array(z.object({ id: z.union([z.number(), z.string()]), label: z.string() })).nullish(),
  required_fields: z.object({ enabled: z.boolean(), stage_ids: z.array(z.unknown()).nullish(), statuses: z.record(z.string(), z.unknown()).nullish() }).nullish() })), additional_data: z.object({ next_cursor: z.string().nullish() }).nullish() });
// The types whose value has parts, with the main one in `value`: https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide, read 2026-12-31.
const PARTED = ['address', 'daterange', 'monetary', 'time', 'timerange'];
const definedOf = async (client: CrmReader, stream: CrmFielded, include: Record<string, string> = {}) => {
  const found: z.infer<typeof fieldsSchema>['data'] = [], seen = new Set<string>();
  for (let cursor: string | null | undefined = ''; typeof cursor === 'string';) {
    // The same place again would be asked for with no end.
    if (seen.has(cursor)) throw new ProviderHttpError('invalid_response', null, 'cursor_repeated');
    seen.add(cursor);
    const { data, additional_data: more }: z.infer<typeof fieldsSchema> = parseAnswer(fieldsSchema, await client.json(`/v2/${FIELDS[stream]}`, { query: { ...include, limit: '500', ...cursor !== '' && { cursor } } }));
    found.push(...data);
    cursor = more?.next_cursor;
  }
  return found;
};
const fieldOf = ({ field_name: label, field_code: code, field_type: type, is_custom_field: custom, options }: z.infer<typeof fieldsSchema>['data'][number]): CrmField =>
  ({ path: `custom_fields.${code}${PARTED.includes(type) ? '.value' : ''}`, label, type, custom, ...options && { options: options.map(({ id, label: named }) => ({ value: id, label: named })) } });
/**
 * @internal Read through `crmFields`. Only the fields the account added: Pipedrive lists its own under other names than its records have, a person's `phones` as `phone`.
 * https://developers.pipedrive.com/docs/api/v1/openapi-v2.yaml, read 2026-12-31.
 */
export const pipedriveCrmFields: CrmFieldList = async (client, stream) => (await definedOf(client, stream)).filter(field => field.is_custom_field).map(fieldOf);

const shared = { ownerId: (raw: CrmRaw) => text(raw.owner_id), createdAt: (raw: CrmRaw) => time(raw.add_time), updatedAt: (raw: CrmRaw) => time(raw.update_time) };
const about = { contactId: (raw: CrmRaw) => text(raw.person_id), companyId: (raw: CrmRaw) => text(raw.org_id), dealId: (raw: CrmRaw) => text(raw.deal_id) };
// Emails and phones are lists of `{ value, primary }`. The primary one goes first.
const primaryFirst = (list: unknown) => texts((Array.isArray(list) ? list.filter(isRecord) : [])
  .sort((a, b) => Number(b.primary === true) - Number(a.primary === true)).map(({ value }) => value));

// An address typed in and not found on the map has only its text, `value`.
const located = (found: unknown) => {
  const { route, street_number: streetNumber, locality, admin_area_level_1: region, postal_code: postalCode, country, value }: CrmRaw = isRecord(found) ? found : {};
  const parts = address({ street: texts([route, streetNumber]).join(' '), city: locality, region, postalCode, country });
  return parts.length > 0 ? parts : address({ street: value, city: null, region: null, postalCode: null, country: null });
};

// A user's and a note's times are "YYYY-MM-DD HH:MM:SS" with no zone. The other lists of that version state the same format as UTC, the page of the users does not.
const utc = (value: unknown) => time(typeof value === 'string' ? value.replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)$/u, '$1T$2Z') : value);

// A time of day or a length, as `15:00:00`, `15:00` or `1:30`, in milliseconds.
const clock = (value: unknown) => {
  const [, hours, minutes, seconds = '0'] = typeof value === 'string' ? /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/u.exec(value) ?? [] : [];
  return hours === undefined || minutes === undefined ? null : ((Number(hours) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000;
};

// When an activity starts, in milliseconds: its day and its time of day, read as UTC, which the reference does not state. One with no time of day starts at midnight.
const starts = (raw: CrmRaw) => {
  const from = time(raw.due_date);
  return from === null ? null : Date.parse(from) + (clock(raw.due_time) ?? 0);
};

/** @internal Read through `crmRecord`. The fields are those a real account listed on 2026-12-27, and for a user those of Pipedrive's reference: no real account has listed its users yet. */
export const pipedriveCrmShape: CrmShape = { streams: {
  // No job title and no address: a person's list record has neither.
  contacts: { firstName: raw => text(raw.first_name), lastName: raw => text(raw.last_name), emails: raw => primaryFirst(raw.emails), phones: raw => primaryFirst(raw.phones),
    jobTitle: 'unsupported', companyId: raw => text(raw.org_id), addresses: 'unsupported', ...shared },
  // The industry is the number of an option of the account, which means nothing outside it.
  companies: { name: raw => text(raw.name), website: raw => text(raw.website), employees: raw => number(raw.employee_count), industry: 'unmapped',
    addresses: raw => located(raw.address), ...shared },
  // A closed deal has the time it closed, an open one the day it is expected to.
  deals: { name: raw => text(raw.title), amount: raw => number(raw.value), currency: raw => text(raw.currency),
    status: raw => (raw.status === 'open' || raw.status === 'won' || raw.status === 'lost' ? raw.status : null), stageId: raw => text(raw.stage_id),
    pipelineId: raw => text(raw.pipeline_id), closeDate: raw => day(raw.close_time) ?? day(raw.expected_close_date), companyId: raw => text(raw.org_id),
    contactId: raw => text(raw.person_id), ...shared },
  owners: { name: raw => text(raw.name), email: raw => text(raw.email), active: raw => flag(raw.active_flag), createdAt: raw => utc(raw.created), updatedAt: raw => utc(raw.modified) },
  // The body is HTML.
  notes: { body: raw => text(raw.content), ...about, ownerId: raw => text(raw.user_id), createdAt: raw => utc(raw.add_time), updatedAt: raw => utc(raw.update_time) },
  // An activity that is no call, meeting or email. The priority is the number of an option of the account.
  tasks: { subject: raw => text(raw.subject), body: raw => text(raw.note), status: raw => (raw.done === true ? 'done' : raw.done === false ? 'open' : null),
    dueDate: raw => day(raw.due_date), completedAt: raw => utc(raw.marked_as_done_time), priority: 'unmapped', type: raw => text(raw.type), ...about, ...shared },
  // A call, a meeting or an email. It ends after its `duration` when it has a time of day.
  activities: { type: raw => (raw.type === 'call' || raw.type === 'meeting' || raw.type === 'email' ? raw.type : null), subject: raw => text(raw.subject), body: raw => text(raw.note),
    startAt: raw => { const start = starts(raw); return start === null ? null : new Date(start).toISOString(); },
    endAt: raw => {
      const start = starts(raw), length = clock(raw.duration);
      return start === null || clock(raw.due_time) === null || length === null ? null : new Date(start + length).toISOString();
    },
    direction: 'unsupported', ...about, ...shared },
  // A deal is won or lost in any stage, so a stage has no status.
  stages: { name: raw => text(raw.name), pipelineId: raw => text(raw.pipeline_id), order: raw => number(raw.order_nr), probability: raw => percent(raw.deal_probability),
    status: 'unsupported', active: raw => not(raw.is_deleted), createdAt: raw => time(raw.add_time), updatedAt: raw => time(raw.update_time) },
} };

// An id is a whole number in Pipedrive, which refuses one sent as text: https://pipedrive.readme.io/docs/pipedrive-api-v2-migration-guide, read 2026-12-31.
const putId = (field: string, name: string, empty?: null) => (value: string | null) =>
  put(name, empty)(value === null ? null : /^\d{1,15}$/u.test(value) ? Number(value) : refused(field));
const putAll = (name: string) => (values: readonly string[] | null) => ({ [name]: (values ?? []).map((value, index) => ({ value, primary: index === 0 })) });
// The whole address as one text, without which its parts are refused. An empty one is emptied.
const putAddress = (name: string) => (given: CrmValues['contacts']['addresses']): CrmRaw => {
  const { street, city, region, postalCode, country } = atMost('addresses', 1, given)[0] ?? {}, value = texts([street?.replaceAll('\n', ', '), postalCode, city, region, country]).join(', ');
  return { [name]: value === '' ? {} : filled([['value', value], ['route', street], ['locality', city], ['admin_area_level_1', region], ['postal_code', postalCode], ['country', country]]) };
};
// The day a deal closed is in another field than the day it is expected to, and only a won or lost deal takes it. An update that does not say which it is could write the one that is not read:
// https://developers.pipedrive.com/docs/api/v1/Deals, read 2026-12-31.
const putCloseDate = (day: string | null, creating: boolean, { status }: CrmValues['deals']): CrmRaw | undefined => {
  if (day === null) return undefined;
  if (!creating && !status) refused('status');
  return status === 'won' || status === 'lost' ? { close_time: `${day}T00:00:00Z` } : { expected_close_date: day };
};
/**
 * @internal Written through `crmCreate` and `crmUpdate`. A new person takes both parts of a name or neither, and only the fields that say so can be emptied. A job title and a
 * person's address are refused with a 403 in an account without contact sync. Whether an update of the emails or phones takes the others away is not stated:
 * https://developers.pipedrive.com/docs/api/v1/Persons, https://developers.pipedrive.com/docs/api/v1/Organizations and https://developers.pipedrive.com/docs/api/v1/Deals, read 2026-12-31.
 */
export const pipedriveCrmWriting: CrmWriting = { entry: pipedrive, fields: {
  contacts: { firstName: (value, creating, { lastName }) => ({ first_name: value ?? '', ...creating && { last_name: lastName ?? '' } }),
    lastName: (value, creating, { firstName }) => ({ last_name: value ?? '', ...creating && { first_name: firstName ?? '' } }), emails: putAll('emails'), phones: putAll('phones'),
    jobTitle: put('job_title'), companyId: putId('companyId', 'org_id', null), addresses: putAddress('postal_address'), ownerId: putId('ownerId', 'owner_id') },
  companies: { name: put('name'), website: put('website'), employees: put('employee_count'), industry: putId('industry', 'industry'), addresses: putAddress('address'), ownerId: putId('ownerId', 'owner_id') },
  deals: { name: put('title'), amount: put('value'), currency: put('currency'), status: put('status'), stageId: putId('stageId', 'stage_id'), pipelineId: putId('pipelineId', 'pipeline_id'),
    closeDate: putCloseDate, companyId: putId('companyId', 'org_id', null), contactId: putId('contactId', 'person_id', null), ownerId: putId('ownerId', 'owner_id') },
}, own: (path, value) => {
  const [, code, parted] = /^custom_fields\.(\w+)(\.value)?$/u.exec(path) ?? [];
  // No option of several is `null`, and an empty list is refused.
  const sent = Array.isArray(value) && value.length === 0 ? null : value;
  return code === undefined ? undefined : { [`custom_fields.${code}`]: parted === undefined || sent === null ? sent : { value: sent } };
}, request: (stream, fields, id) => {
  const custom = Object.entries(fields).filter(([name]) => name.startsWith('custom_fields.')).map(([name, value]): [string, unknown] => [name.slice('custom_fields.'.length), value]);
  const json = { ...Object.fromEntries(Object.entries(fields).filter(([name]) => !name.startsWith('custom_fields.'))), ...custom.length > 0 && { custom_fields: Object.fromEntries(custom) } };
  return [`/v2/${PATHS[stream]}${id === undefined ? '' : `/${id}`}`, { method: id === undefined ? 'POST' : 'PATCH', json }];
}, id: 'data.id' };

/**
 * @internal Read through `crmForm`. An account can require a field of its own screens, and the API takes a record without it. A deal's field may be required only in some stages or once it is won or lost,
 * and is then not required of a new one. Contact sync adds `job_title` and `postal_address` to an account's fields, and without it a write of one is refused:
 * https://developers.pipedrive.com/docs/api/v1/PersonFields, https://developers.pipedrive.com/docs/api/v1/DealFields and
 * https://pipedrive.readme.io/docs/core-api-concepts-custom-fields, read 2026-12-31.
 */
export const pipedriveCrmForming: CrmForming = { as: {
  contacts: { emails: ['email'], phones: ['phone'], jobTitle: ['job_title'], companyId: ['org_id'], addresses: ['postal_address'], ownerId: ['owner_id'] },
  companies: { name: ['name'], website: ['website'], employees: ['employee_count'], industry: ['industry'], addresses: ['address'], ownerId: ['owner_id'] },
  deals: { name: ['title'], amount: ['value'], currency: ['currency'], status: ['status'], stageId: ['stage_id'], pipelineId: ['pipeline_id'], closeDate: ['expected_close_date'], companyId: ['org_id'],
    contactId: ['person_id'], ownerId: ['owner_id'] },
}, // The code of each is not in the pages read, so none but the two of contact sync is taken to be missing.
always: { contacts: ['emails', 'phones', 'companyId', 'ownerId'], companies: ['website', 'employees', 'industry', 'addresses', 'ownerId'],
  deals: ['amount', 'currency', 'status', 'stageId', 'pipelineId', 'closeDate', 'companyId', 'contactId', 'ownerId'] }, needs: { contacts: ['firstName'], companies: ['name'], deals: ['name'] }, defined: async (client, stream) => (await definedOf(client, stream, { include_fields: 'required_fields' }))
  // Of the provider's own fields only the common ones are written, so the others are not on the form.
  .filter(({ is_custom_field: custom, field_code: code }) => custom || Object.values(pipedriveCrmForming.as[stream]).flat().includes(code))
  .map(({ required_fields: rule, ...field }) => ({ ...fieldOf(field), key: field.field_code, writable: true,
    ...rule && { required: rule.enabled && !rule.stage_ids?.length && Object.keys(rule.statuses ?? {}).length === 0 } })) };
