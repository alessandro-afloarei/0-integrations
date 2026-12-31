import type { Entry } from './catalogue.js';
import type { ProviderResponse, RequestOptions } from './client.js';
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
type Writable<R> = Omit<R, 'id' | 'raw' | 'createdAt' | 'updatedAt' | 'addresses'>;
type Given<R> = { readonly [F in keyof Writable<R>]?: Exclude<R[F], undefined> | null } & (R extends { addresses?: CrmAddress[] } ? { readonly addresses?: readonly Partial<CrmAddress>[] | null } : unknown);
/**
 * What an app writes to a contact, a company or a deal, by the names `crmRecord` reads. A list is the whole list, and `null` empties a field.
 * `custom` has the account's own fields, by the `path` that `crmFields` gives each.
 */
export type CrmValues = { [S in CrmFielded]: Given<CrmRecords[S]> & { readonly custom?: Readonly<Record<string, unknown>> } };
/** What a write asks of a connection's client: any `Client` is one. */
export type CrmWriter = { request(path: string, options?: RequestOptions): Promise<ProviderResponse> };
/** @internal One common field as the provider's own, or `undefined` where it cannot be written so. A `null` is only given to an update. */
export type Puts<V, All> = (value: V | null, creating: boolean, all: All) => CrmRaw | undefined;
/**
 * @internal How the common fields are written to one provider. Every one is stated, as in `CrmShape`. `own` names a field of the account by its path,
 * `request` puts the provider's fields in a request, for a new record or the one with this id, and `id` is where the answer has the new one.
 */
export type CrmWriting = { readonly entry: Pick<Entry, 'http' | 'errors'>;
  readonly fields: { readonly [S in CrmFielded]: { readonly [F in Exclude<keyof CrmValues[S], 'custom'>]-?: Puts<NonNullable<CrmValues[S][F]>, CrmValues[S]> | 'unsupported' } };
  readonly own: (path: string, value: unknown) => CrmRaw | undefined;
  readonly request: (stream: CrmFielded, fields: CrmRaw, id?: string) => [path: string, options: RequestOptions];
  readonly id: string };

/**
 * A field to put on a form for one CRM account. `name` is the name `crmCreate` takes it by, in its `custom` where `custom` is true. `label` is what the people of the account call it.
 * `required` says whether the account, or the CRM, asks for it, and is absent where neither says. `type` is the provider's own word, and `options` are the values it may have.
 * `parts` are the places of one that the CRM keeps in several fields: each phone in its order, or each part of an address by its `name`. A second `street` is its second line.
 */
export type CrmFormField = { name: string; label: string; custom: boolean; required?: boolean; type?: string; options?: { value: string | number; label: string }[];
  parts?: { name?: keyof CrmAddress; label: string; required?: boolean }[] };
/** @internal A field as the account lists it: `key` is its name there, and `writable` says whether a create takes it, in `custom` for one that is no common field. */
type CrmDefined = CrmField & { key: string; writable: boolean; required?: boolean };
type Names<V> = { readonly [S in CrmFielded]: V };
/**
 * @internal How the common fields of one provider are found in the list of an account's fields. `as` has the names they are listed under, those of an address in the order of its parts. One that is not listed is not on the form, but for
 * the ones in `always`, which every account has, and `needs`, what the provider itself asks for.
 */
export type CrmForming = { readonly as: { readonly [S in CrmFielded]: { readonly [F in Exclude<keyof CrmValues[S], 'custom'>]?: readonly string[] } };
  readonly always?: Partial<Names<readonly string[]>>; readonly needs: Names<readonly string[]>; readonly defined: (client: CrmReader, stream: CrmFielded) => Promise<CrmDefined[]> };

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

// For the writes. A value the provider has no place for is refused before anything is sent.
export const refused = (field: string): never => { throw new TypeError(`crm_value_invalid: ${field}`); };
/** A field that takes the value as it is, and `empty` for none. Without `empty`, the provider states no way to empty it. */
export const put = (name: string, empty?: null | '') => (value: unknown): CrmRaw | undefined => (value !== null ? { [name]: value } : empty === undefined ? undefined : { [name]: empty });
/** One that takes the value in a form of its own, with no stated way to empty it. */
export const putAs = <V>(name: string, form: (value: V) => unknown) => (value: V | null): CrmRaw | undefined => (value === null ? undefined : { [name]: form(value) });
/** One that only a new record takes. */
export const putNew = (name: string) => (value: unknown, creating: boolean): CrmRaw | undefined => (creating ? { [name]: value } : undefined);
/** The parts that have a value, and `empty` for each of the others where it is given. */
export const filled = (parts: readonly (readonly [name: string, value: string | null | undefined])[], empty?: null | ''): CrmRaw =>
  Object.fromEntries(parts.map(([name, value]) => [name, value || empty] as const).filter(([, value]) => value !== undefined));
/** The values of a list, where the provider has a place for each. */
export const atMost = <T>(field: string, count: number, values: readonly T[] | null | undefined): readonly T[] => ((values?.length ?? 0) > count ? refused(field) : values ?? []);
/** A list in as many fields as the provider has for it. An update empties the ones that are left. */
export const putEach = (field: string, names: readonly string[], empty: null | '') => (values: readonly string[] | null, creating: boolean): CrmRaw => {
  const given = atMost(field, names.length, values);
  return filled(names.map((name, index) => [name, given[index]]), creating ? undefined : empty);
};
/** A name that the provider keeps whole. An update of one part would lose the other, so it takes both. */
export const wholeName = ({ firstName, lastName }: CrmValues['contacts'], creating: boolean) => {
  if (!creating && firstName === undefined) refused('firstName');
  if (!creating && lastName === undefined) refused('lastName');
  return { first: firstName ?? '', last: lastName ?? '', full: texts([firstName, lastName]).join(' ') };
};
/** The lines of a street in as many fields as the provider has, with what is left in the last. */
export const lines = (street: string | null | undefined, count: number): (string | null)[] => {
  const all = (street ?? '').split('\n').filter(line => line !== '');
  return Array.from({ length: count }, (_, index) => (index < count - 1 ? all[index] : all.slice(index).join(' ')) || null);
};
