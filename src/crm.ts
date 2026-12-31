import { attioCrmFields, attioCrmForming, attioCrmShape, attioCrmWriting } from './attio/attio.js';
import { closeCrmFields, closeCrmForming, closeCrmShape, closeCrmWriting } from './close/close.js';
import { refused, text, type CrmField, type CrmFielded, type CrmFieldList, type CrmFormField, type CrmForming, type CrmObjectList, type CrmObjectType, type CrmRaw, type CrmReader, type CrmRecordOf, type CrmShape, type CrmStream, type CrmValues, type CrmWriter, type CrmWriting, type Puts } from './crm-shape.js';
import type { RequestOptions } from './client.js';
import { ProviderHttpError } from './errors.js';
import { classify } from './http-response.js';
import { hubspotCrmFields, hubspotCrmForming, hubspotCrmObjects, hubspotCrmShape, hubspotCrmWriting } from './hubspot/hubspot.js';
import { pipedriveCrmFields, pipedriveCrmForming, pipedriveCrmShape, pipedriveCrmWriting } from './pipedrive/pipedrive.js';
import { isRecord, readPath } from './rules.js';
import { salesforceCrmFields, salesforceCrmForming, salesforceCrmObjects, salesforceCrmShape, salesforceCrmWriting } from './salesforce/salesforce.js';
import type { CustomStream, Known } from './sync-source.js';

export type { CrmActivity, CrmAddress, CrmCompany, CrmContact, CrmDeal, CrmField, CrmFielded, CrmFormField, CrmNote, CrmObject, CrmObjectType, CrmOwner, CrmRaw, CrmReader, CrmRecordOf, CrmRecords, CrmShape, CrmStage, CrmStream, CrmTask, CrmValues, CrmWriter } from './crm-shape.js';
/** The CRMs whose records the library reads in the common shape. */
export type CrmProvider = 'attio' | 'close' | 'hubspot' | 'pipedrive' | 'salesforce' | 'salesforcesandbox';
/** The CRMs whose accounts' own kinds of record the library reads. */
export type CrmWithObjects = 'hubspot' | 'salesforce' | 'salesforcesandbox';

// Each provider's own file says how its records read. This only finds it by the id a change or a stored row has.
const SHAPES: Readonly<Record<CrmProvider, CrmShape>> = { attio: attioCrmShape, close: closeCrmShape, hubspot: hubspotCrmShape, pipedrive: pipedriveCrmShape, salesforce: salesforceCrmShape, salesforcesandbox: salesforceCrmShape };
const FIELDS: Readonly<Record<CrmProvider, CrmFieldList>> = { attio: attioCrmFields, close: closeCrmFields, hubspot: hubspotCrmFields, pipedrive: pipedriveCrmFields,
  salesforce: salesforceCrmFields, salesforcesandbox: salesforceCrmFields };
const OBJECTS: Readonly<Record<CrmWithObjects, CrmObjectList>> = { hubspot: hubspotCrmObjects, salesforce: salesforceCrmObjects, salesforcesandbox: salesforceCrmObjects };
const WRITING: Readonly<Record<CrmProvider, CrmWriting>> = { attio: attioCrmWriting, close: closeCrmWriting, hubspot: hubspotCrmWriting, pipedrive: pipedriveCrmWriting,
  salesforce: salesforceCrmWriting, salesforcesandbox: salesforceCrmWriting };
const FORMING: Readonly<Record<CrmProvider, CrmForming>> = { attio: attioCrmForming, close: closeCrmForming, hubspot: hubspotCrmForming, pipedrive: pipedriveCrmForming,
  salesforce: salesforceCrmForming, salesforcesandbox: salesforceCrmForming };
const hasObjects = (provider: string): provider is CrmWithObjects => Object.hasOwn(OBJECTS, provider);
const isFielded = (stream: string): stream is CrmFielded => ['contacts', 'companies', 'deals'].includes(stream);
const isProvider = (provider: string): provider is CrmProvider => Object.hasOwn(SHAPES, provider);

// Any field of any stream: the shapes are checked field by field where they are written.
type Field = ((fields: CrmRaw, raw: CrmRaw) => unknown) | 'unsupported' | 'unmapped';
const shapeOf = (crm: string | CrmShape<never>, stream: string) => {
  const shape = typeof crm !== 'string' ? crm : isProvider(crm) ? SHAPES[crm] : undefined;
  const fields = shape && (stream.startsWith('custom:') ? shape.custom : new Map<string, Readonly<Record<string, Field>>>(Object.entries(shape.streams)).get(stream));
  if (!fields) throw new TypeError(`crm_unsupported: ${typeof crm === 'string' ? `${crm} ` : ''}${stream}`);
  return { at: shape.at, fields: Object.entries<Field>(fields) };
};

type Kind = CrmStream | CustomStream;
type Crm<P extends string, S extends Kind> = Known<P, CrmProvider> | CrmShape<Extract<NoInfer<S>, CrmStream>>;

/**
 * One shape for a contact, a company, a deal, an owner, a deal stage, a note, a task and an activity, whichever CRM the record came from: `crm` and `stream` as a change or a stored row has them.
 * A kind of record the account made itself, `custom:` and its name, reads as `CrmObject`.
 * For a CRM that is not one of `CrmProvider`, `crm` is the shape the app wrote for it.
 * A field the CRM has no place for is absent. One it has and left empty is `null`, or `[]` for a list. `raw` is the record as the sync source handed it over.
 * Throws `crm_unsupported` for a provider or stream that has no shape, and `crm_record_invalid` for a record with no id, such as the null payload of a deleted one.
 * `fields` are the customer's own ones: the name the app gives each, and where the provider keeps it, as `custom_fields.<key>` in Pipedrive. They are in `custom`,
 * each as the provider has it, or `null` where the record has none.
 */
export function crmRecord<S extends Kind, P extends string = string>(crm: Crm<P, S>, stream: S, raw: unknown): CrmRecordOf<S>;
export function crmRecord<S extends Kind, F extends string, P extends string = string>(crm: Crm<P, S>, stream: S, raw: unknown, fields: Readonly<Record<F, string>>): CrmRecordOf<S> & { custom: Record<F, unknown> };
export function crmRecord<S extends Kind>(crm: string | CrmShape<never>, stream: S, raw: unknown, own?: Readonly<Record<string, string>>): CrmRecordOf<S> {
  const { at, fields } = shapeOf(crm, stream), id = isRecord(raw) ? text(raw.id) : null;
  if (!isRecord(raw) || id === null) throw new TypeError('crm_record_invalid');
  const from = at?.(raw) ?? raw;
  const read = fields.flatMap(([name, field]) => {
    const value = typeof field === 'function' ? field(from, raw) : undefined;
    return value === undefined ? [] : [[name, value]];
  });
  // The cast only joins what each shape is already checked to return with the id and the record.
  return { id, ...Object.fromEntries(read), ...own && { custom: Object.fromEntries(Object.entries(own).map(([name, path]) => [name, readPath(from, path) ?? null])) }, raw } as CrmRecordOf<S>;
}

/**
 * The fields a customer's account has on its contacts, companies or deals, or on a kind of record of its own, for the customer to choose from: `path` is what `crmRecord` takes for a field of its own.
 * `client` is that of the connection, from `app.open`. Pipedrive and Close answer with the fields the account added, the other three with every field.
 * Throws `crm_unsupported` for a provider or stream that has no such list.
 */
export function crmFields<P extends string>(provider: Known<P, CrmProvider>, stream: CrmFielded | CustomStream, client: CrmReader): Promise<CrmField[]> {
  const object = stream.startsWith('custom:') ? stream.slice('custom:'.length) : undefined;
  if (object !== undefined && hasObjects(provider) && OBJECTS[provider].is(object)) return OBJECTS[provider].fields(client, object);
  if (!isProvider(provider) || !isFielded(stream)) return Promise.reject(new TypeError(`crm_unsupported: ${provider} ${stream}`));
  return FIELDS[provider](client, stream);
}

/**
 * The kinds of record a customer's account made itself, for the customer to choose from: `stream` is what `enable` takes to sync one. `client` is that of the connection.
 * Throws `crm_unsupported` for a provider whose own kinds are not read.
 */
export function crmObjects<P extends string>(provider: Known<P, CrmWithObjects>, client: CrmReader): Promise<CrmObjectType[]> {
  return hasObjects(provider) ? OBJECTS[provider].list(client) : Promise.reject(new TypeError(`crm_unsupported: ${provider} objects`));
}

/** Why a common field has no value: the CRM has no place for it, keeps it in a form the field does not read, was not asked for it, or left it empty. */
export type CrmGap = 'unsupported' | 'unmapped' | 'unread' | 'empty';

/**
 * Why each common field of a record has no value, by the field's name. A field with a value is not in the answer.
 * `read` is the provider's fields that were read for the record: the list the source was given, or the fields the connection may see. A field that reads none of
 * them is `unread`. Without `read`, such a field counts as `empty`: a stored record does not say which of its fields were left out.
 * Throws as `crmRecord` does.
 */
export function crmGaps<S extends Kind, P extends string = string>(crm: Crm<P, S>, stream: S, raw: unknown, read?: readonly string[]): Partial<Record<Exclude<keyof CrmRecordOf<S>, 'id' | 'raw'>, CrmGap>> {
  const { at, fields } = shapeOf(crm, stream);
  if (!isRecord(raw) || text(raw.id) === null) throw new TypeError('crm_record_invalid');
  const from = at?.(raw) ?? raw;
  const gaps = fields.flatMap(([name, field]): [string, CrmGap][] => {
    if (typeof field !== 'function') return [[name, field]];
    // The provider's fields this one looks at, for this record. Salesforce takes a field's name in any case, and no CRM here has two that differ only by it.
    const asked = new Set<string>();
    const value = field(new Proxy(from, { get: (target, key) => { asked.add(String(key).toLowerCase()); return target[key as string]; } }), raw);
    if (value === undefined) return [[name, 'unsupported']];
    if (value !== null && !(Array.isArray(value) && value.length === 0)) return [];
    return [[name, read !== undefined && asked.size > 0 && !read.some(asking => asked.has(asking.toLowerCase())) ? 'unread' : 'empty']];
  });
  return Object.fromEntries(gaps) as Partial<Record<Exclude<keyof CrmRecordOf<S>, 'id' | 'raw'>, CrmGap>>;
}

type WriteOptions = Pick<RequestOptions, 'signal' | 'retry'>;
// Answers with the id of the record that was made, where the answer has one.
async function write<S extends CrmFielded>(provider: string, stream: S, client: CrmWriter, values: CrmValues[S], options: WriteOptions, id?: string): Promise<string | null> {
  if (!isProvider(provider) || !isFielded(stream)) throw new TypeError(`crm_unsupported: ${provider} ${stream}`);
  const { entry, fields, own, request, id: at } = WRITING[provider], creating = id === undefined;
  // It goes into the address of the request.
  if (id !== undefined && !/^[\w-]+$/u.test(id)) throw new TypeError('crm_id_invalid');
  const { custom = {}, ...common } = values, puts = new Map(Object.entries<Puts<never, CrmValues[S]> | 'unsupported'>(fields[stream]));
  // What a form leaves empty is empty text, or a list of nothing. A new record is empty there without it, whatever the CRM has a place for.
  const given = (all: object) => Object.entries(all).map(([name, value]: [string, unknown]) => [name, value === '' ? null : Array.isArray(value) ? value.filter(item => item !== '') : value] as const)
    .filter(([, value]) => value !== undefined && !(creating && (value === null || (Array.isArray(value) && value.length === 0))));
  // As JSON it would be `null`, which empties the field.
  for (const [name, value] of [...given(common), ...given(custom)]) if ([value].flat().some(each => typeof each === 'number' && !Number.isFinite(each))) refused(name);
  // With no prototype, so that a field of any name is only a field.
  const body = Object.create(null) as Record<string, unknown>;
  for (const [name, value] of given(common)) {
    const field = puts.get(name), sent = typeof field === 'function' ? field(value as never, creating, values) : undefined;
    // Left out in silence, it would be missing from the record.
    if (sent === undefined) throw new TypeError(`crm_field_unsupported: ${provider} ${stream} ${name}`);
    Object.assign(body, sent);
  }
  for (const [path, value] of given(custom)) {
    const sent = own(path, value);
    if (sent === undefined) throw new TypeError(`crm_field_unsupported: ${provider} ${stream} ${path}`);
    if (Object.keys(sent).some(name => Object.hasOwn(body, name))) throw new TypeError(`crm_field_twice: ${path}`);
    Object.assign(body, sent);
  }
  if (Object.keys(body).length === 0) throw new TypeError('crm_values_missing');
  const [path, asked] = request(stream, body, id), response = await client.request(path, { ...asked, ...options }), error = classify(entry, response);
  if (error) throw error;
  return text(readPath(response.data, at));
}

/**
 * Makes a contact, a company or a deal in a customer's CRM from the common fields, and answers with its id. `client` is that of the connection, from `app.open`.
 * A field the CRM has no place for throws `crm_field_unsupported`, and a value it cannot take `crm_value_invalid`, before anything is sent.
 * What the account itself requires is refused by the provider, as a `ProviderHttpError`.
 */
export async function crmCreate<S extends CrmFielded, P extends string>(provider: Known<P, CrmProvider>, stream: S, client: CrmWriter, values: CrmValues[S],
  options: WriteOptions = {}): Promise<{ id: string }> {
  const id = await write(provider, stream, client, values, options);
  // Made, with an answer that does not say which.
  if (id === null) throw new ProviderHttpError('invalid_response', null);
  return { id };
}

/**
 * Changes the given fields of a contact, a company or a deal, and leaves the others. `null` empties a field, and a list is the whole list.
 * Throws as `crmCreate` does, also for a field the CRM takes only when a record is made, or has no stated way to empty.
 */
export async function crmUpdate<S extends CrmFielded, P extends string>(provider: Known<P, CrmProvider>, stream: S, client: CrmWriter, id: string, values: CrmValues[S],
  options: WriteOptions = {}): Promise<void> {
  await write(provider, stream, client, values, options, id);
}

const ADDRESS = ['street', 'city', 'region', 'postalCode', 'country'] as const;
// `companyId` as `Company`, where the account has no word for it.
const worded = (name: string) => { const words = name.replace(/Id$/u, '').replace(/[A-Z]/gu, letter => ` ${letter.toLowerCase()}`); return words.charAt(0).toUpperCase() + words.slice(1); };

/**
 * The fields to put on a form that makes a contact, a company or a deal in one customer's CRM: the common ones it has a place for, and then the account's own, with what the account calls
 * and requires. What a person fills in goes to `crmCreate` by the `name` of each. `client` is that of the connection. Asks the provider once to a few times.
 * Throws `crm_unsupported` for a provider or stream that is not written.
 */
export async function crmForm<P extends string>(provider: Known<P, CrmProvider>, stream: CrmFielded, client: CrmReader): Promise<CrmFormField[]> {
  if (!isProvider(provider) || !isFielded(stream)) throw new TypeError(`crm_unsupported: ${provider} ${stream}`);
  const { as, always, needs, defined } = FORMING[provider], listed = await defined(client, stream), byKey = new Map(listed.map(field => [field.key, field]));
  const names = new Map<string, readonly string[]>(Object.entries(as[stream])), taken = [...names.values()].flat();
  const common = Object.entries(WRITING[provider].fields[stream]).flatMap(([name, field]): CrmFormField[] => {
    const keys = names.get(name) ?? [], there = keys.flatMap(key => byKey.get(key) ?? []), found = there.filter(({ writable }) => writable);
    const missing = there.length > 0 ? found.length === 0 : keys.length > 0 && ![...always?.[stream] ?? [], ...needs[stream]].includes(name);
    // The first phone goes to the first of its fields, so without that one a phone would be refused.
    if (field === 'unsupported' || missing || (name === 'phones' && found.length > 0 && found[0]?.key !== keys[0])) return [];
    // The account's word is of one of its fields. A field that is several of them, or a part of one, has none.
    const [one] = keys.length === 1 && taken.filter(key => key === keys[0]).length === 1 ? found : [];
    // A sixth field of an address is the second line of its street, which few fill in: it is a part only when it is required.
    const partOf = (key: string) => (name === 'addresses' ? ADDRESS[keys.indexOf(key)] ?? 'street' : undefined);
    const parts = keys.length < 2 ? [] : found.filter(({ key, required }) => keys.indexOf(key) < ADDRESS.length || required).map(({ key, label, required }, index, all) => {
      // The phones, and the lines of a street, are written in their order, so a second one takes a first.
      const part = partOf(key), asked = all.slice(index).some(later => later.required === true && partOf(later.key) === part) ? true : required;
      return { ...part && { name: part }, label, ...asked !== undefined && { required: asked } };
    });
    const required = needs[stream].includes(name) || found.some(each => each.required) || (found.some(each => each.required === false) ? false : undefined);
    return [{ name, label: one?.label ?? worded(name), custom: false, ...required !== undefined && { required }, ...one && { type: one.type, ...one.options && { options: one.options } }, ...parts.length > 0 && { parts } }];
  });
  // One the provider has made is on the form only when a record cannot do without it: an account has hundreds.
  const own = listed.filter(field => field.writable && !taken.includes(field.key) && (field.custom || field.required === true))
    .map(({ path, label, type, required, options }) => ({ name: path, label, custom: true, ...required !== undefined && { required }, type, ...options && { options } }));
  return [...common, ...own];
}
