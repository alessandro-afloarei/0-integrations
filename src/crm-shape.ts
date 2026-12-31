import type { CustomStream } from './sync-source.js';

type Dated = { id: string; createdAt?: string | null; updatedAt?: string | null; raw: unknown };
type Shared = Dated & { ownerId?: string | null };
export type CrmAddress = { street: string | null; city: string | null; region: string | null; postalCode: string | null; country: string | null };
export type CrmContact = Shared & { firstName?: string | null; lastName?: string | null; emails?: string[]; phones?: string[];
  jobTitle?: string | null; companyId?: string | null; addresses?: CrmAddress[] };
export type CrmCompany = Shared & { name?: string | null; website?: string | null; employees?: number | null; industry?: string | null; addresses?: CrmAddress[] };
export type CrmDeal = Shared & { name?: string | null; amount?: number | null; currency?: string | null; status?: 'open' | 'won' | 'lost' | null;
  stageId?: string | null; pipelineId?: string | null; closeDate?: string | null; companyId?: string | null; contactId?: string | null };
/** A person of the CRM account, whom `ownerId` names. `active` is false for one who can no longer sign in. */
export type CrmOwner = Dated & { name?: string | null; email?: string | null; active?: boolean | null };
/** A step of a deal on its way, which `stageId` names. `probability` is from 0 to 1, and `status` says whether a deal in the stage is open, won or lost. */
export type CrmStage = Dated & { name?: string | null; pipelineId?: string | null; order?: number | null; probability?: number | null;
  status?: 'open' | 'won' | 'lost' | null; active?: boolean | null };
/** What a person wrote on a contact, a company or a deal. `body` is as the provider keeps it, which may be HTML. */
export type CrmNote = Shared & { body?: string | null; contactId?: string | null; companyId?: string | null; dealId?: string | null };
/** Something to do, done or not, due on a day. `type` and `priority` are the provider's own values. */
export type CrmTask = Shared & { subject?: string | null; body?: string | null; status?: 'open' | 'done' | null; dueDate?: string | null; completedAt?: string | null;
  priority?: string | null; type?: string | null; contactId?: string | null; companyId?: string | null; dealId?: string | null };
/** A call, a meeting or an email with a contact, a company or a deal: `type` says which. `direction` is seen from the people of the CRM account. */
export type CrmActivity = Shared & { type?: 'call' | 'meeting' | 'email' | null; subject?: string | null; body?: string | null; startAt?: string | null; endAt?: string | null;
  direction?: 'inbound' | 'outbound' | null; contactId?: string | null; companyId?: string | null; dealId?: string | null };
export type CrmRecords = { contacts: CrmContact; companies: CrmCompany; deals: CrmDeal; owners: CrmOwner; stages: CrmStage; notes: CrmNote; tasks: CrmTask;
  activities: CrmActivity };
export type CrmStream = keyof CrmRecords;
/** A record of a kind the account made itself. What else it has is in `raw`, and in `custom` for the fields that are asked for. */
export type CrmObject = Shared;
/** The record a stream reads as. */
export type CrmRecordOf<S extends CrmStream | CustomStream> = S extends CrmStream ? CrmRecords[S] : CrmObject;
/** A kind of record the account made: the stream it is synced as, and what the people of the account call its records. */
export type CrmObjectType = { stream: CustomStream; label: string };

/**
 * A field of one CRM account. `path` is where a record has its value, as `crmRecord` takes it, and `label` is what the people of the account call it.
 * `type` is the provider's own word. `custom` says that the account added it. `options` are the values it may have, as a record has them, with what each is called.
 */
export type CrmField = { path: string; label: string; type: string; custom: boolean; options?: { value: string | number; label: string }[] };
/** What is asked of a connection's client: any `Client` is one. */
export type CrmReader = { json(path: string, options?: { query?: Record<string, string> }): Promise<unknown> };
/** The records an account adds fields to. */
export type CrmFielded = 'contacts' | 'companies' | 'deals';
/** @internal The fields of one kind of record, asked of the provider with the connection's own client. */
export type CrmFieldList = (client: CrmReader, stream: CrmFielded) => Promise<CrmField[]>;
/** @internal The kinds of record an account made, and the fields of one, by the provider's name for it. `is` tells such a name: it goes into the address of a request. */
export type CrmObjectList = { is: (object: string) => boolean; list: (client: CrmReader) => Promise<CrmObjectType[]>; fields: (client: CrmReader, object: string) => Promise<CrmField[]> };

export type CrmRaw = Readonly<Record<string, unknown>>;
type Common<R> = Omit<R, 'id' | 'raw'>;
/** One common field, read from the provider's fields with the whole record beside them. `undefined` is a record of a kind that has no place for the field. */
type Reads<V> = (fields: CrmRaw, raw: CrmRaw) => V | undefined;
type Fields<R> = { readonly [F in keyof Common<R>]-?: Reads<Exclude<Common<R>[F], undefined>> | 'unsupported' | 'unmapped' };
/**
 * How one provider's records read in the common shape, field by field. Every common field is stated: how it reads, `unsupported` where the provider has no place
 * for it, or `unmapped` where it keeps the thing in a form the field does not read. `at` is where a record has the provider's fields: the record itself by default.
 * `custom` is how a kind of record that an account made itself reads.
 * An app writes one for a CRM of its own, with the streams it reads: `CrmShape<'contacts' | 'deals'>`.
 */
export type CrmShape<Streams extends CrmStream = CrmStream> = { readonly at?: (raw: CrmRaw) => CrmRaw;
  readonly streams: { readonly [S in Streams]: Fields<CrmRecords[S]> }; readonly custom?: Fields<CrmObject> };

// An id is text in the common shape, whether the provider sends text or a whole number.
export const text = (value: unknown) => (typeof value === 'number' ? String(value) : typeof value === 'string' && value !== '' ? value : null);
export const texts = (values: readonly unknown[]) => values.flatMap(value => text(value) ?? []);
/** One address as a list, or none when the provider has nothing in any of its parts. */
export const address = (parts: { [K in keyof CrmAddress]: unknown }): CrmAddress[] => {
  const found = { street: text(parts.street), city: text(parts.city), region: text(parts.region), postalCode: text(parts.postalCode), country: text(parts.country) };
  return Object.values(found).some(part => part !== null) ? [found] : [];
};
export const flag = (value: unknown) => (typeof value === 'boolean' ? value : null);
/** Active, for a record that says it is archived or deleted. */
export const not = (value: unknown) => (typeof value === 'boolean' ? !value : null);
// A number may come as text.
export const number = (value: unknown) => {
  const parsed = typeof value === 'string' && value !== '' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null;
};
export const time = (value: unknown) => {
  const at = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isNaN(at) ? null : new Date(at).toISOString();
};
/** A share from 0 to 1, of a percentage. */
export const percent = (value: unknown) => {
  const share = number(value);
  return share === null ? null : share / 100;
};
/** The UTC day of a date or a time. */
export const day = (value: unknown) => time(value)?.slice(0, 10) ?? null;
