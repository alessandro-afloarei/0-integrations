import { pipedrive } from '../catalogue/pipedrive.js';
import { address, day, number, text, texts, time, type CrmRaw, type CrmShape } from '../crm-shape.js';
import { isRecord } from '../rules.js';
import { catalogueSource, type Source } from '../sync-source.js';

// The least Pipedrive allows an API token is 20 requests in 2 seconds: https://pipedrive.readme.io/docs/core-api-concepts-rate-limiting, and a real account
// answered the 21st with a 429 on 2026-12-27.
const INTERVAL_MS = 150;

/** Persons, organizations and deals for `syncWorker`, under the stream names `crmRecord` reads: `contacts`, `companies` and `deals`. */
export function pipedriveCrm(): Source<typeof pipedrive> {
  return catalogueSource(pipedrive, { contacts: { operation: 'persons.list' }, companies: { operation: 'organizations.list' }, deals: { operation: 'deals.list' } },
    { minIntervalMs: INTERVAL_MS });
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

/** @internal Read through `crmRecord`. The fields are those a real account listed on 2026-12-27. */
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
};
