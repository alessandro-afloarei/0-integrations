import { z } from 'zod';
import type { Client } from '../client.js';
import { address, atMost, day, lines, not, number, put, putAs, refused, text, texts, time, wholeName, type CrmField, type CrmFieldList, type CrmFielded, type CrmForming, type CrmRaw, type CrmReader, type CrmShape, type CrmStream, type CrmValues, type CrmWriting } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import { createClient } from '../http.js';
import type { Page } from '../paginate.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { isRecord, readPath } from '../rules.js';
import { signInWith } from '../catalogue.js';
import { attio } from '../catalogue/attio.js';
import { datetime, pageSize, pathSegment } from '../shapes.js';
import type { Source, Stream } from '../sync-source.js';
import { sameId, taskObjectMatches } from './identity.js';

export type AttioWorkspace = { workspace_id: string; workspace_name: string; workspace_slug: string; scope: string };
export type AttioValue = { attribute_type: string; active_until: string | null } & Record<string, unknown>;
export type AttioRecord = { id: { record_id: string }; created_at: string; web_url: string; values: Record<string, AttioValue[]> };
export type AttioNote = { id: { note_id: string }; parent_object: string; parent_record_id: string; title: string; content_plaintext: string; created_at: string };
export type AttioMember = { id: { workspace_member_id: string }; first_name: string; last_name: string; email_address: string };
type LinkedQuery = { object: string; recordId: string; cursor?: string | undefined };
type LinkedRecord = { object_slug: string; object_id: string; record_id: string };
type MeetingTime = { datetime: string; timezone: string | null } | { date: string };
export type AttioTask = {
  id: { workspace_id: string; task_id: string }; content_plaintext: string; created_at: string; deadline_at: string | null;
  is_completed: boolean; completed_at: string | null; linked_records: { target_object_id: string; target_record_id: string }[];
  assignees: { referenced_actor_type: string; referenced_actor_id: string }[];
};
export type AttioEmail = {
  id: { workspace_id: string; mailbox_id: string; email_id: string }; sent_at: string; direction: 'inbound' | 'outbound';
  subject_line: string | null; linked_records: LinkedRecord[];
  participants: { role: 'from' | 'reply-to' | 'to' | 'cc' | 'bcc'; email_address: string; email_domain: string; name: string | null }[];
};
export type AttioMeeting = {
  id: { workspace_id: string; meeting_id: string }; title: string; description: string; created_at: string; is_all_day: boolean;
  start: MeetingTime; end: MeetingTime; linked_records: LinkedRecord[];
  participants: { status: 'accepted' | 'tentative' | 'declined' | 'pending'; is_organizer: boolean; email_address: string | null; name: string | null }[];
};
export type AttioClient = {
  workspace(): Promise<AttioWorkspace>;
  records(input: { object: string; createdAfter?: string | undefined; cursor?: string | undefined }): Promise<Page<AttioRecord>>;
  notes(cursor?: string): Promise<Page<AttioNote>>;
  tasks(input: LinkedQuery): Promise<Page<AttioTask>>;
  emails(input: LinkedQuery): Promise<Page<AttioEmail>>;
  meetings(input: LinkedQuery): Promise<Page<AttioMeeting>>;
  members(): Promise<AttioMember[]>;
};

const id = z.string().min(1).max(200);
const workspaceSchema = z.object({ active: z.literal(true), workspace_id: id, workspace_name: z.string(), workspace_slug: z.string(), scope: z.string() });
const valueSchema = z.looseObject({ attribute_type: z.string(), active_until: z.string().nullable() });
const recordSchema = z.object({ id: z.object({ record_id: id }), created_at: datetime, web_url: z.string(), values: z.record(z.string(), z.array(valueSchema)) });
const noteSchema = z.object({ id: z.object({ note_id: id }), parent_object: z.string(), parent_record_id: id, title: z.string(), content_plaintext: z.string(), created_at: datetime });
const memberSchema = z.object({ id: z.object({ workspace_member_id: id }), first_name: z.string(), last_name: z.string(), email_address: z.string() });
const listSchema = z.object({ data: z.array(z.unknown()) });
const cursorSchema = listSchema.extend({ pagination: z.object({ next_cursor: z.string().min(1).nullable() }) });
const taskSchema = z.object({
  id: z.object({ workspace_id: id, task_id: id }), content_plaintext: z.string(), created_at: datetime,
  deadline_at: z.union([z.iso.date(), datetime]).nullable(), is_completed: z.boolean(), completed_at: datetime.nullable(),
  linked_records: z.array(z.object({ target_object_id: id, target_record_id: id })),
  assignees: z.array(z.object({ referenced_actor_type: id, referenced_actor_id: id })),
});
const linkedRecords = z.array(z.object({ object_slug: id, object_id: id, record_id: id }));
const emailSchema = z.object({
  id: z.object({ workspace_id: id, mailbox_id: id, email_id: id }), sent_at: datetime, direction: z.enum(['inbound', 'outbound']),
  subject_line: z.string().nullable(), linked_records: linkedRecords,
  participants: z.array(z.object({ role: z.enum(['from', 'reply-to', 'to', 'cc', 'bcc']), email_address: z.string(), email_domain: z.string(), name: z.string().nullable() })),
});
const meetingTime = z.union([z.object({ datetime: z.iso.datetime({ offset: true, local: true }), timezone: z.string().nullable() }), z.object({ date: z.iso.date() })]);
const meetingSchema = z.object({
  id: z.object({ workspace_id: id, meeting_id: id }), title: z.string(), description: z.string(), created_at: datetime, is_all_day: z.boolean(),
  start: meetingTime, end: meetingTime, linked_records: linkedRecords,
  participants: z.array(z.object({ status: z.enum(['accepted', 'tentative', 'declined', 'pending']), is_organizer: z.boolean(), email_address: z.string().nullable(), name: z.string().nullable() })),
});
const entryId = (key: string) => (entry: object) => readPath(entry, `id.${key}_id`);

function linkedQuery({ object, recordId }: LinkedQuery, plural = false) {
  if (!object.trim() || !recordId.trim() || recordId.includes(',')) throw new TypeError('record_invalid');
  return { linked_object: object, [plural ? 'linked_record_ids' : 'linked_record_id']: recordId };
}

export function attioClient(input: { apiKey: string; fetch: typeof fetch; minIntervalMs?: number; pageSize?: number }): AttioClient {
  const size = input.pageSize === undefined ? undefined : pageSize(input.pageSize, 1000);
  const http = createClient(signInWith(attio, 'key'), { token: input.apiKey, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  const paged = <T>(key: string, schema: z.ZodType<T>, data: unknown[], offset: number, limit: number): Page<T> =>
    ({ ...parseEntries(schema, data, entryId(key)), cursor: data.length < limit ? null : String(offset + limit) });
  const linkedPage = async <T extends { linked_records: LinkedRecord[] }>(kind: 'email' | 'meeting', schema: z.ZodType<T>, query: LinkedQuery): Promise<Page<T>> => {
    const limit = kind === 'email' ? Math.min(size ?? 25, 50) : Math.min(size ?? 50, 200);
    const page = parseAnswer(cursorSchema, await http.json(`/${kind}s`, { query: {
      ...linkedQuery(query, kind === 'email'), limit: String(limit), ...(query.cursor ? { cursor: query.cursor } : {}),
    } }));
    const related = schema.refine(row => row.linked_records.some(link => sameId(link.record_id, query.recordId) &&
      (link.object_slug === query.object || sameId(link.object_id, query.object))));
    return { ...parseEntries(related, page.data, entryId(kind)), cursor: page.pagination.next_cursor };
  };
  const offsetOf = (cursor: string | undefined) => {
    const offset = Number(cursor ?? '0');
    if (!Number.isSafeInteger(offset) || offset < 0) throw new TypeError('cursor_invalid');
    return offset;
  };
  return {
    async workspace() {
      const answer = await http.json('/self').catch((error: unknown) => {
        if (error instanceof ProviderHttpError && error.status === 400) throw new ProviderHttpError('rejected', 400);
        throw error;
      });
      if (typeof answer === 'object' && answer !== null && 'active' in answer && answer.active === false) throw new ProviderHttpError('rejected', null, 'token_inactive');
      const { workspace_id, workspace_name, workspace_slug, scope } = parseAnswer(workspaceSchema, answer);
      return { workspace_id, workspace_name, workspace_slug, scope };
    },
    async records({ object, createdAfter, cursor }) {
      const offset = offsetOf(cursor), limit = size ?? 500;
      const answer = await http.json(`/objects/${pathSegment(object)}/records/query`, { method: 'POST', idempotent: true,
        json: { ...(createdAfter ? { filter: { created_at: { $gt: createdAfter } } } : {}),
          sorts: [{ direction: 'asc', attribute: 'created_at' }, { direction: 'asc', attribute: 'record_id' }], limit, offset } });
      return paged('record', recordSchema, parseAnswer(listSchema, answer).data, offset, limit);
    },
    async notes(cursor) {
      const offset = offsetOf(cursor), limit = Math.min(size ?? 50, 50);
      return paged('note', noteSchema, parseAnswer(listSchema, await http.json('/notes', { query: { limit: String(limit), offset: String(offset) } })).data, offset, limit);
    },
    async tasks(query) {
      const offset = offsetOf(query.cursor), limit = size ?? 500;
      const answer = await http.json('/tasks', { query: { ...linkedQuery(query), limit: String(limit), offset: String(offset) } });
      const related = taskSchema.refine(task => task.linked_records.some(link => sameId(link.target_record_id, query.recordId) &&
        taskObjectMatches(link.target_object_id, query.object)));
      return paged('task', related, parseAnswer(listSchema, answer).data, offset, limit);
    },
    emails: query => linkedPage('email', emailSchema, query),
    meetings: query => linkedPage('meeting', meetingSchema, query),
    members: async () => parseEntries(memberSchema, parseAnswer(listSchema, await http.json('/workspace_members')).data).items,
  };
}

// The least Attio states for a list is 10 requests a second, for the notes: https://docs.attio.com/rest-api/endpoint-reference/notes/list-notes.
// The others allow 100 a second: https://docs.attio.com/rest-api/guides/rate-limiting. Both read 2026-12-28.
const INTERVAL_MS = 120;
// What a query of records returns by default, with no larger number stated: https://docs.attio.com/rest-api/endpoint-reference/records/list-records, read 2026-12-28.
const QUERY_LIMIT = 500;
type Attio = Client<typeof attio>;
/** One list of the workspace, opened for a pass: a page from a place in it, and from its start with none. */
type List = (client: Attio, signal: AbortSignal) => (place: string | undefined) => Promise<{ records: unknown[]; next: string | null }>;
const objectsSchema = z.object({ data: z.array(z.object({ id: z.object({ object_id: z.string() }), api_slug: z.string().nullable() })) });

// A record is stored under the one id that names it in its list. Beside it, `id` has the workspace's and the object's, the same for every record of the list.
const named = (key: string) => (record: unknown) => (isRecord(record) && isRecord(record.id) ? { ...record, id: record.id[key] } : record);

// A list by position ends at a page shorter than was asked for: https://docs.attio.com/rest-api/guides/pagination, read 2026-12-28.
const positioned = (key: string, limit: number, send: (offset: number, client: Attio, signal: AbortSignal) => Promise<unknown>): List => (client, signal) => async place => {
  const offset = Number(place ?? 0);
  if (!/^\d*$/u.test(place ?? '') || !Number.isSafeInteger(offset)) throw new TypeError('from_invalid');
  const { data } = parseAnswer(listSchema, await send(offset, client, signal));
  return { records: data.map(named(key)), next: data.length < limit ? null : String(offset + limit) };
};
// Records have no stated order, so one is asked for: every object has `created_at` and `record_id` (https://docs.attio.com/docs/standard-objects/standard-objects),
// and a call the first of the two (https://docs.attio.com/docs/activities). Both read 2026-12-28.
const queried = (path: string, ...sorts: readonly string[]) => positioned('record_id', QUERY_LIMIT, (offset, client, signal) => client.json(path, { method: 'POST', idempotent: true, signal,
  json: { sorts: sorts.map(attribute => ({ direction: 'asc', attribute })), limit: QUERY_LIMIT, offset } }));
const listed = (path: string, key: string, limit: number, query?: Readonly<Record<string, string>>) => positioned(key, limit, (offset, client, signal) =>
  client.json(path, { signal, query: { ...query, limit: String(limit), offset: String(offset) } }));
// One answer has the whole list: neither request takes a page.
const whole = (path: string, key: string, query?: Record<string, string>): List => (client, signal) => async () =>
  ({ records: parseAnswer(listSchema, await client.json(path, { signal, ...(query && { query }) })).data.map(named(key)), next: null });
// In the order of their start, 200 at a time, which is the most: https://docs.attio.com/rest-api/endpoint-reference/meetings/list-meetings, read 2026-12-28.
const meetings: List = (client, signal) => async cursor => {
  const { data, pagination } = parseAnswer(cursorSchema, await client.json('/meetings', { signal, query: { limit: '200', sort: 'start_asc', ...(cursor !== undefined && { cursor }) } }));
  return { records: data.map(named('meeting_id')), next: pagination.next_cursor };
};

// A note and a task may name the object of a record by its id, which differs from one workspace to the next. They are stored with its slug, such as `people`,
// which is what the reference shows for both. The objects are asked for once a pass, and only when a page has a record.
const withSlugs = (list: List, stored: (record: CrmRaw, slug: (object: unknown) => unknown) => CrmRaw): List => (client, signal) => {
  const read = list(client, signal);
  let slug: ((object: unknown) => unknown) | undefined;
  return async place => {
    const page = await read(place);
    if (page.records.length === 0) return page;
    if (slug === undefined) {
      const slugs = new Map(parseAnswer(objectsSchema, await client.json('/objects', { signal })).data.map(({ id, api_slug: name }) => [id.object_id, name]));
      slug = object => (typeof object === 'string' ? slugs.get(object) ?? object : object);
    }
    const known = slug;
    return { ...page, records: page.records.map(record => (isRecord(record) ? stored(record, known) : record)) };
  };
};

// Each stream reads its lists one after the other, all of them on every pass: Attio keeps no time of a record's last change, and no list takes one.
// A bookmark is the list's place among them and a place in it: `1:` is the start of the second list.
const stream = (stable: boolean, ...lists: readonly List[]): Stream<Attio> => ({ changes: false, stable, async *pages(client, { args, from, signal }) {
  if (Object.keys(args).length > 0) throw new TypeError('args_unsupported');
  const [, index, start] = /^(\d):(.*)$/su.exec(from?.page ?? '0:') ?? [];
  if (index === undefined || Number(index) >= lists.length) throw new TypeError('from_invalid');
  let place = start === '' ? undefined : start;
  for (const [at, list] of lists.entries()) {
    if (at < Number(index)) continue;
    const read = list(client, signal), last = at === lists.length - 1;
    for (let more = true; more;) {
      const { records, next } = await read(place);
      // The same place again: going on would ask for the same page with no end.
      if (next !== null && next === place) throw new ProviderHttpError('invalid_response', null);
      yield { raw: records, done: last && next === null, next: next !== null ? { page: `${String(at)}:${next}` } : last ? null : { page: `${String(at + 1)}:` } };
      more = next !== null;
      place = next ?? undefined;
    }
  }
} });

/**
 * People, companies, deals, workspace members, deal stages, notes, tasks, meetings and phone calls for `syncWorker`, under the stream names `crmRecord` reads:
 * `contacts`, `companies`, `deals`, `owners`, `stages`, `notes`, `tasks` and `activities`. Every pass reads the whole list.
 */
export function attioCrm(): Source<typeof attio, CrmStream> {
  const records = (object: string) => stream(false, queried(`/objects/${object}/records/query`, 'created_at', 'record_id'));
  return { entry: attio, minIntervalMs: INTERVAL_MS, fieldAt: path => [`values.${path}`, path], streams: {
    contacts: records('people'), companies: records('companies'), deals: records('deals'),
    // A member who left stays in the list, suspended: https://docs.attio.com/rest-api/endpoint-reference/workspace-members/list-workspace-members, read 2026-12-28.
    owners: stream(true, whole('/workspace_members', 'workspace_member_id')),
    // The stages of a deal are the statuses of its `stage` attribute, the archived ones too:
    // https://docs.attio.com/rest-api/endpoint-reference/attributes/list-statuses, read 2026-12-28.
    stages: stream(true, whole('/objects/deals/attributes/stage/statuses', 'status_id', { show_archived: 'true' })),
    // 50 notes at a time is the most, and their order is not stated: https://docs.attio.com/rest-api/endpoint-reference/notes/list-notes, read 2026-12-28.
    notes: stream(false, withSlugs(listed('/notes', 'note_id', 50), (note, slug) => ({ ...note, parent_object: slug(note.parent_object) }))),
    // From the oldest, 500 at a time, which is the default: https://docs.attio.com/rest-api/endpoint-reference/tasks/list-tasks, read 2026-12-28.
    tasks: stream(false, withSlugs(listed('/tasks', 'task_id', 500, { sort: 'created_at:asc' }), (task, slug) => ({ ...task, linked_records: Array.isArray(task.linked_records)
      ? task.linked_records.map((link: unknown) => (isRecord(link) ? { ...link, target_object_id: slug(link.target_object_id) } : link)) : task.linked_records }))),
    // The meetings, then the phone calls logged as activity records. Emails are not read: Attio lists them only for records, addresses or a domain that are named
    // (https://docs.attio.com/rest-api/endpoint-reference/emails/list-emails, read 2026-12-28).
    activities: stream(false, meetings, queried('/activities/phone_calls/records/query', 'created_at')),
  } };
}

// Where the first value of an attribute has what it says, by its type. Any other type has it in `value`: https://docs.attio.com/rest-api/attribute-types/attribute-types.
const SAID: Readonly<Record<string, string>> = { 'select': 'option.title', 'status': 'status.title', 'currency': 'currency_value', 'record-reference': 'target_record_id',
  'actor-reference': 'referenced_actor_id', 'domain': 'domain', 'email-address': 'email_address', 'phone-number': 'phone_number', 'personal-name': 'full_name',
  'interaction': 'interacted_at' };
const OBJECTS = { contacts: 'people', companies: 'companies', deals: 'deals' } as const;
const attributesSchema = z.object({ data: z.array(z.object({ title: z.string(), api_slug: z.string(), type: z.string(), is_system_attribute: z.boolean(), is_archived: z.boolean(),
  is_required: z.boolean().optional(), is_writable: z.boolean().optional() })) });
/**
 * @internal Read through `crmFields`. 1,000 at a time is the most: https://docs.attio.com/rest-api/endpoint-reference/attributes/list-attributes, read 2026-12-31.
 * The options of an attribute are one more request each, and are not read: a record has their titles.
 */
export const attioCrmFields: CrmFieldList = async (client, stream) => (await definedOf(client, stream)).map(fieldOf);
const definedOf = async (client: CrmReader, stream: CrmFielded) => {
  const found: z.infer<typeof attributesSchema>['data'] = [];
  for (let read = 1000; read === 1000;) {
    const { data } = parseAnswer(attributesSchema, await client.json(`/objects/${OBJECTS[stream]}/attributes`, { query: { limit: '1000', offset: String(found.length) } }));
    found.push(...data);
    read = data.length;
  }
  return found.filter(attribute => !attribute.is_archived);
};
// A location is all its parts.
const fieldOf = ({ title: label, api_slug: slug, type, is_system_attribute: system }: z.infer<typeof attributesSchema>['data'][number]): CrmField =>
  ({ path: `${slug}.0${type === 'location' ? '' : `.${SAID[type] ?? 'value'}`}`, label, type, custom: !system });

// A record has its values by the slug of the attribute, each a list: the first is the one read.
const first = (values: unknown): CrmRaw => (Array.isArray(values) && isRecord(values[0]) ? values[0] : {});
const each = (values: unknown, field: string) => texts((Array.isArray(values) ? values.filter(isRecord) : []).map(value => value[field]));
const located = (values: CrmRaw) => {
  const { line_1: line1, line_2: line2, line_3: line3, line_4: line4, locality, region, postcode, country_code: country } = first(values.primary_location);
  return address({ street: texts([line1, line2, line3, line4]).join('\n'), city: locality, region, postalCode: postcode, country });
};
// An owner is a member of the workspace. A token, an app or Attio itself may also be the one named.
const member = (type: unknown, id: unknown) => (type === 'workspace-member' ? text(id) : null);
const referenced = (value: CrmRaw) => member(value.referenced_actor_type, value.referenced_actor_id);
// Who wrote a note or set up a meeting.
const author = (raw: CrmRaw) => {
  const { type, id }: CrmRaw = isRecord(raw.created_by_actor) ? raw.created_by_actor : {};
  return member(type, id);
};
// Attio keeps when a record was made, and no time of its last change.
const made = { createdAt: (_fields: CrmRaw, raw: CrmRaw) => time(raw.created_at), updatedAt: 'unsupported' } as const;
// The first record of an object among those a task, a meeting or a call is linked to. Each of the three names the object and the record its own way.
const about = (object: string) => (fields: CrmRaw) => {
  const links = Array.isArray(fields.linked_records) ? fields.linked_records.filter(isRecord) : [];
  const found = links.find(link => (link.object_slug ?? link.target_object ?? link.target_object_id) === object);
  return found ? text(found.record_id ?? found.target_record_id) : null;
};
const on = (object: string) => (raw: CrmRaw) => (raw.parent_object === object ? text(raw.parent_record_id) : null);
// A phone call is a record with values, a meeting is not.
const call = (raw: CrmRaw) => isRecord(raw.values);
// The instant of a wall time in a zone, by what the zone's clocks are ahead of UTC a day before and a day after it: the one of the two that shows that time.
// As in iCalendar, a time the clocks show twice is its first, and one they skip is read with the offset from before the change.
const inZone = (local: string, zone: string) => {
  const wall = Date.parse(`${local}Z`), DAY = 86_400_000;
  try {
    const shown = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short', timeStyle: 'medium' });
    const ahead = (instant: number) => Date.parse(`${shown.format(instant).replace(' ', 'T')}Z`) - Math.floor(instant / 1000) * 1000;
    const before = wall - ahead(wall - DAY), after = wall - ahead(wall + DAY);
    const fits = [before, after].filter(instant => instant + ahead(instant) === wall);
    return new Date(fits.length > 0 ? Math.min(...fits) : before).toISOString();
  } catch (error) {
    // A zone this Node does not know, or a text that is no time: there is no instant to give.
    if (error instanceof RangeError) return null;
    throw error;
  }
};
// A meeting of whole days has a date in place of a time, read as the start of the day in UTC. Its end is the day after its last.
// The reference shows an offset on every time and says of the end that it has none: one without is a wall time in the meeting's zone, and not read when it names none.
const moment = (at: unknown) => {
  if (!isRecord(at) || !('datetime' in at)) return isRecord(at) ? at.date : null;
  const { datetime, timezone } = at;
  if (typeof datetime !== 'string' || /(?:Z|[+-]\d\d:\d\d)$/u.test(datetime)) return datetime;
  return typeof timezone === 'string' ? inZone(datetime, timezone) : null;
};
const towards = (direction: CrmRaw) => {
  const title = isRecord(direction.option) ? direction.option.title : null;
  return title === 'Inbound' ? 'inbound' : title === 'Outbound' ? 'outbound' : null;
};

/**
 * @internal Read through `crmRecord`. The attributes are those of Attio's reference for its standard objects, read 2026-12-28: no real workspace has been read
 * through this yet. A workspace may have archived one of them or added its own.
 */
export const attioCrmShape: CrmShape = { at: raw => (isRecord(raw.values) ? raw.values : raw), streams: {
  // A person has no owner.
  contacts: { firstName: values => text(first(values.name).first_name), lastName: values => text(first(values.name).last_name),
    emails: values => each(values.email_addresses, 'email_address'), phones: values => each(values.phone_numbers, 'phone_number'),
    jobTitle: values => text(first(values.job_title).value), companyId: values => text(first(values.company).target_record_id), addresses: located,
    ownerId: 'unsupported', ...made },
  // The website is the company's first domain, with no scheme. The number of employees is a range and the industry several categories, each an option of the workspace.
  companies: { name: values => text(first(values.name).value), website: values => text(first(values.domains).domain), employees: 'unmapped', industry: 'unmapped',
    addresses: located, ownerId: 'unsupported', ...made },
  // A stage does not say whether its deals are won or lost, a deal has no day it closes, and it may be with several people.
  deals: { name: values => text(first(values.name).value), amount: values => number(first(values.value).currency_value),
    currency: values => text(first(values.value).currency_code), status: 'unsupported', stageId: values => text(readPath(first(values.stage), 'status.id.status_id')),
    pipelineId: 'unsupported', closeDate: 'unsupported', companyId: values => text(first(values.associated_company).target_record_id), contactId: 'unmapped',
    ownerId: values => referenced(first(values.owner)), ...made },
  owners: { name: raw => text(texts([raw.first_name, raw.last_name]).join(' ')), email: raw => text(raw.email_address),
    active: raw => (typeof raw.access_level === 'string' ? raw.access_level !== 'suspended' : null), ...made },
  // The deals of a workspace have one list of stages. Their order is the one of the answer, which no field has.
  stages: { name: raw => text(raw.title), pipelineId: 'unsupported', order: 'unmapped', probability: 'unsupported', status: 'unsupported', active: raw => not(raw.is_archived),
    createdAt: 'unsupported', updatedAt: 'unsupported' },
  // The body is Markdown. A note is on one record.
  notes: { body: raw => text(raw.content_markdown), contactId: on('people'), companyId: on('companies'), dealId: on('deals'), ownerId: author, ...made },
  // A task is one text, read as its subject, and is linked to people and companies only. Its owner is the first member it is assigned to.
  tasks: { subject: raw => text(raw.content_plaintext), body: 'unsupported', status: raw => (raw.is_completed === true ? 'done' : raw.is_completed === false ? 'open' : null),
    dueDate: raw => day(raw.deadline_at), completedAt: raw => time(raw.completed_at), priority: 'unsupported', type: 'unsupported',
    contactId: about('people'), companyId: about('companies'), dealId: 'unsupported',
    ownerId: raw => (Array.isArray(raw.assignees) ? raw.assignees.filter(isRecord).map(referenced).find(id => id !== null) ?? null : null), ...made },
  // A meeting or a phone call. A call has no description, a meeting no direction, and a call between colleagues or of unknown direction has none either.
  activities: { type: (_fields, raw) => (call(raw) ? 'call' : 'meeting'), subject: (fields, raw) => text(call(raw) ? first(fields.title).value : fields.title),
    body: (fields, raw) => (call(raw) ? undefined : text(fields.description)),
    startAt: (fields, raw) => time(call(raw) ? first(fields.timestamp).value : moment(fields.start)),
    endAt: (fields, raw) => time(call(raw) ? first(fields.end_timestamp).value : moment(fields.end)),
    direction: (fields, raw) => (call(raw) ? towards(first(fields.direction)) : undefined),
    contactId: about('people'), companyId: about('companies'), dealId: about('deals'),
    ownerId: (fields, raw) => (call(raw) ? referenced(first(fields.created_by)) : author(raw)), ...made },
} };

const linkTo = (object: string) => (id: string) => ({ target_object: object, target_record_id: id });
// Attio keeps the domain of a website and cuts off the rest, so one with more to it is refused: https://docs.attio.com/rest-api/attribute-types/attribute-types-domain, read 2026-12-31.
// Read as it was written: a URL's own reading leaves out a usual port and a path that leads back.
const putDomain = (website: string) => (/^(?:https?:\/\/)?[^\s/\\?#:@]+\/?$/iu.test(website) ? [website] : refused('website'));
const byMember = (id: unknown) => ({ referenced_actor_type: 'workspace-member', referenced_actor_id: id });
const putPersonName = (_value: string | null, creating: boolean, all: CrmValues['contacts']) => {
  const { first: firstName, last, full } = wholeName(all, creating);
  return { name: { first_name: firstName, last_name: last, full_name: full } };
};
// A location takes all its parts: https://docs.attio.com/rest-api/attribute-types/attribute-types-location, read 2026-12-31.
const putLocation = (given: CrmValues['contacts']['addresses']): CrmRaw | undefined => {
  const [at] = atMost('addresses', 1, given);
  if (at === undefined) return undefined;
  const [line1, line2, line3, line4] = lines(at.street, 4);
  return { primary_location: { line_1: line1, line_2: line2, line_3: line3, line_4: line4, locality: at.city ?? null, region: at.region ?? null, postcode: at.postalCode ?? null,
    country_code: at.country ?? null, latitude: null, longitude: null } };
};
/**
 * @internal Written through `crmCreate` and `crmUpdate`. No page says how one value is emptied, so only a list is. A deal is linked to several people, so its contact is
 * given only when it is made: https://docs.attio.com/docs/standard-objects/standard-objects-deals, read 2026-12-31.
 */
export const attioCrmWriting: CrmWriting = { entry: attio, fields: {
  contacts: { firstName: putPersonName, lastName: putPersonName, emails: values => ({ email_addresses: values ?? [] }), phones: values => ({ phone_numbers: values ?? [] }), jobTitle: put('job_title'),
    companyId: putAs('company', linkTo('companies')), addresses: putLocation, ownerId: 'unsupported' },
  companies: { name: put('name'), website: putAs('domains', putDomain), employees: 'unsupported', industry: 'unsupported', addresses: putLocation, ownerId: 'unsupported' },
  deals: { name: put('name'), amount: put('value'), currency: 'unsupported', status: 'unsupported', stageId: putAs('stage', status => ({ status })), pipelineId: 'unsupported',
    closeDate: 'unsupported', companyId: putAs('associated_company', linkTo('companies')),
    contactId: (id, creating) => (id === null || !creating ? undefined : { associated_people: [linkTo('people')(id)] }),
    ownerId: putAs('owner', byMember) },
}, own: (path, value) => {
  const [, slug, said] = /^([\w-]+)\.0(?:\.(.+))?$/u.exec(path) ?? [];
  // A link needs the kind of record it leads to, which the path does not say.
  if (value === null || slug === undefined || said === 'target_record_id') return undefined;
  return { [slug]: said === 'referenced_actor_id' ? byMember(value) : value };
}, request: (stream, values, id) => {
  // `PATCH` adds to a list, and `PUT` replaces it: https://docs.attio.com/rest-api/endpoint-reference/records/update-a-record-overwrite-multiselect-values, read 2026-12-31.
  // A website is one of a company's domains, so it goes before the others: with a list to replace beside it, they would be lost.
  const whole = Object.entries(values).some(([slug, value]) => slug !== 'domains' && Array.isArray(value));
  if (id !== undefined && whole && 'domains' in values) refused('website');
  return [`/objects/${OBJECTS[stream]}/records${id === undefined ? '' : `/${id}`}`, { method: id === undefined ? 'POST' : whole ? 'PUT' : 'PATCH', json: { data: { values } } }];
}, id: 'data.id.record_id' };

const optionsSchema = z.object({ data: z.array(z.object({ id: z.object({ status_id: z.string().optional() }), title: z.string(), is_archived: z.boolean() })) });
const LISTS: Readonly<Record<string, string>> = { select: 'options', status: 'statuses' };
/**
 * @internal Read through `crmForm`. "When `is_required` is `true`, new records/entries must have a value for this attribute", and a deal needs a name, a stage and an owner. The options of an attribute
 * are one more request each, for those on the form: https://docs.attio.com/rest-api/endpoint-reference/attributes/list-attributes,
 * https://docs.attio.com/rest-api/endpoint-reference/attributes/list-select-options and https://docs.attio.com/docs/standard-objects/standard-objects-deals, read 2026-12-31.
 */
export const attioCrmForming: CrmForming = { as: {
  contacts: { firstName: ['name'], lastName: ['name'], emails: ['email_addresses'], phones: ['phone_numbers'], jobTitle: ['job_title'], companyId: ['company'], addresses: ['primary_location'] },
  companies: { name: ['name'], website: ['domains'], addresses: ['primary_location'] },
  deals: { name: ['name'], amount: ['value'], stageId: ['stage'], companyId: ['associated_company'], contactId: ['associated_people'], ownerId: ['owner'] },
}, needs: { contacts: [], companies: [], deals: ['name', 'stageId', 'ownerId'] }, defined: async (client, stream) => Promise.all((await definedOf(client, stream)).map(async attribute => {
  const { api_slug: slug, type, is_system_attribute: system, is_required: required = false, is_writable: writes = true } = attribute, stage = stream === 'deals' && slug === 'stage', field = fieldOf(attribute);
  // A record of another object is linked to by its kind too, which the path does not say. The common ones say it.
  const writable = writes && (type !== 'record-reference' || Object.values(attioCrmForming.as[stream]).flat().includes(slug)), list = writable && (stage || !system || required) ? LISTS[type] : undefined;
  const options = list === undefined ? undefined : parseAnswer(optionsSchema, await client.json(`/objects/${OBJECTS[stream]}/attributes/${encodeURIComponent(slug)}/${list}`)).data
    .filter(option => !option.is_archived).map(({ id, title }) => ({ value: stage ? id.status_id ?? title : title, label: title }));
  return { ...field, key: slug, writable, required, ...options && { options } };
})) };
