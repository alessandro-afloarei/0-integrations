import { text, type CrmRecords, type CrmShape, type CrmStream } from './crm-shape.js';
import { hubspotCrmShape } from './hubspot/hubspot.js';
import { pipedriveCrmShape } from './pipedrive/pipedrive.js';
import { isRecord } from './rules.js';
import { salesforceCrmShape } from './salesforce/salesforce.js';

export type { CrmActivity, CrmAddress, CrmCompany, CrmContact, CrmDeal, CrmNote, CrmOwner, CrmRecords, CrmStage, CrmStream, CrmTask } from './crm-shape.js';

// Each provider's own file says how its records read. This only finds it by the id a change or a stored row has.
const SHAPES: Readonly<Record<string, CrmShape>> = { hubspot: hubspotCrmShape, pipedrive: pipedriveCrmShape, salesforce: salesforceCrmShape, salesforcesandbox: salesforceCrmShape };

/**
 * One shape for a contact, a company, a deal, an owner, a deal stage, a note, a task and an activity, whichever CRM the record came from: `provider` and `stream` as a change or a stored row has them.
 * A field the CRM has no place for is absent. One it has and left empty is `null`, or `[]` for a list. `raw` is the record as the sync source handed it over.
 * Throws `crm_unsupported` for a provider or stream that has no shape, and `crm_record_invalid` for a record with no id, such as the null payload of a deleted one.
 */
export function crmRecord<S extends CrmStream>(provider: string, stream: S, raw: unknown): CrmRecords[S] {
  const shape = Object.hasOwn(SHAPES, provider) ? SHAPES[provider] : undefined;
  if (!shape || !Object.hasOwn(shape, stream)) throw new TypeError(`crm_unsupported: ${provider} ${stream}`);
  const id = isRecord(raw) ? text(raw.id) : null;
  if (!isRecord(raw) || id === null) throw new TypeError('crm_record_invalid');
  // The cast only joins what each shape is already checked to return with the id and the record.
  return { id, ...shape[stream](raw), raw } as CrmRecords[S];
}
