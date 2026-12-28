import { z } from 'zod';
import { pipedrive } from '../catalogue/pipedrive.js';
import { address, day, flag, not, number, percent, text, texts, time, type CrmRaw, type CrmShape } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import { responseJson } from '../http-response.js';
import { instant } from '../paging.js';
import { parseAnswer } from '../parse.js';
import { httpDate } from '../retry-after.js';
import { isRecord } from '../rules.js';
import { catalogueSource, type Source } from '../sync-source.js';

// The least Pipedrive allows an API token is 20 requests in 2 seconds: https://pipedrive.readme.io/docs/core-api-concepts-rate-limiting, and a real account
// answered the 21st with a 429 on 2026-12-27.
const INTERVAL_MS = 150;

const usersSchema = z.object({ data: z.array(z.object({ id: z.number().int() }).loose()) });
// The most a request may ask for: https://pipedrive.readme.io/docs/core-api-concepts-pagination, read 2026-12-28.
const NOTES_LIMIT = 500;
// The reference does not say what the list is when there is no note, so `null` is read as none.
const notesSchema = z.object({ data: z.array(z.object({ id: z.number().int() }).loose()).nullable(),
  additional_data: z.object({ pagination: z.object({ more_items_in_collection: z.boolean() }).optional() }).nullish() });

/** Persons, organizations, deals, users, stages and notes for `syncWorker`, under the stream names `crmRecord` reads: `contacts`, `companies`, `deals`, `owners`, `stages` and `notes`. */
export function pipedriveCrm(): Source<typeof pipedrive> {
  const source = catalogueSource(pipedrive, { contacts: { operation: 'persons.list' }, companies: { operation: 'organizations.list' }, deals: { operation: 'deals.list' },
    stages: { operation: 'stages.list' } },
    { minIntervalMs: INTERVAL_MS });
  // One answer has every user of the company, with no page and no filter for what changed, so one pass is enough to know that a user is gone:
  // https://developers.pipedrive.com/docs/api/v1/Users#getUsers, read 2026-12-28.
  return { ...source, streams: { ...source.streams, owners: { changes: false, stable: true, async *pages(client, { args, signal }) {
    if (Object.keys(args).length > 0) throw new TypeError('args_unsupported: owners');
    yield { raw: parseAnswer(usersSchema, await client.json('/v1/users', { signal })).data, next: null, done: true };
  } },
  // Notes are listed by the older version only, by position, in the order of their ids, with `updated_since` for what changed:
  // https://developers.pipedrive.com/docs/api/v1/Notes#getNotes, read 2026-12-28. The entry's paging refuses a list that is `null`, so they are read here.
  notes: { changes: true, stable: false, async *pages(client, { args, from, lookbackMs, signal }) {
    if (Object.keys(args).length > 0) throw new TypeError('args_unsupported: notes');
    const since = from?.since, changedFrom = since === undefined ? null : Date.parse(since) - lookbackMs;
    let start = Number(from?.page ?? 0), started = typeof from?.page === 'string' ? from.started ?? '' : undefined;
    if (!Number.isSafeInteger(start) || start < 0 || Number.isNaN(changedFrom)) throw new TypeError('from_invalid');
    for (let more = true; more;) {
      const before = Date.now(), sending = performance.now();
      const response = await client.request('/v1/notes', { signal, query: { start: String(start), limit: String(NOTES_LIMIT), sort: 'id ASC',
        ...(changedFrom === null ? {} : { updated_since: instant(changedFrom) }) } });
      // As in a walk of the catalogue, the first answer's own date bounds when the pass began: a clock that runs ahead would skip changes.
      // With no date, the time to read changes from stays where it was.
      const date = httpDate(response.headers.get('date') ?? '', before);
      started ??= date === null ? since ?? '' : instant(Math.min(before, date - (performance.now() - sending)) - 1000);
      const { data, additional_data: paged } = parseAnswer(notesSchema, responseJson(pipedrive, response)), notes = data ?? [];
      more = paged?.pagination?.more_items_in_collection === true;
      // More to come after no note: going on would never end, and ending here would delete the notes not read.
      if (more && notes.length === 0) throw new ProviderHttpError('invalid_response', response.status);
      start += notes.length;
      yield { raw: notes, done: !more, next: more ? { page: String(start), ...(started && { started }), ...(since === undefined ? {} : { since }) }
        : started ? { page: null, since: started } : null };
    }
  } } } };
}

const shared = (raw: CrmRaw) => ({ ownerId: text(raw.owner_id), createdAt: time(raw.add_time), updatedAt: time(raw.update_time) });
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

/** @internal Read through `crmRecord`. The fields are those a real account listed on 2026-12-27, and for a user those of Pipedrive's reference: no real account has listed its users yet. */
export const pipedriveCrmShape: CrmShape = {
  // No job title and no address: a person's list record has neither.
  contacts: raw => ({ firstName: text(raw.first_name), lastName: text(raw.last_name), emails: primaryFirst(raw.emails), phones: primaryFirst(raw.phones),
    companyId: text(raw.org_id), ...shared(raw) }),
  // No industry: it is the number of an option of the account, which means nothing outside it.
  companies: raw => ({ name: text(raw.name), website: text(raw.website), employees: number(raw.employee_count), addresses: located(raw.address), ...shared(raw) }),
  // A closed deal has the time it closed, an open one the day it is expected to.
  deals: raw => ({ name: text(raw.title), amount: number(raw.value), currency: text(raw.currency),
    status: raw.status === 'open' || raw.status === 'won' || raw.status === 'lost' ? raw.status : null, stageId: text(raw.stage_id),
    pipelineId: text(raw.pipeline_id), closeDate: day(raw.close_time) ?? day(raw.expected_close_date), companyId: text(raw.org_id),
    contactId: text(raw.person_id), ...shared(raw) }),
  owners: raw => ({ name: text(raw.name), email: text(raw.email), active: flag(raw.active_flag), createdAt: utc(raw.created), updatedAt: utc(raw.modified) }),
  // The body is HTML.
  notes: raw => ({ body: text(raw.content), contactId: text(raw.person_id), companyId: text(raw.org_id), dealId: text(raw.deal_id), ownerId: text(raw.user_id),
    createdAt: utc(raw.add_time), updatedAt: utc(raw.update_time) }),
  // No status: a deal is won or lost in any stage.
  stages: raw => ({ name: text(raw.name), pipelineId: text(raw.pipeline_id), order: number(raw.order_nr), probability: percent(raw.deal_probability),
    active: not(raw.is_deleted), createdAt: time(raw.add_time), updatedAt: time(raw.update_time) }),
};
