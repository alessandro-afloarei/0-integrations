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

export type CrmRaw = Readonly<Record<string, unknown>>;
/** How one provider's records read in the common shape. A field it leaves out is one the provider has no place for. */
export type CrmShape = { readonly [S in CrmStream]: (raw: CrmRaw) => Omit<CrmRecords[S], 'id' | 'raw'> };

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
