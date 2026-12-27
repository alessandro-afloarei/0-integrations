type Shared = { id: string; ownerId?: string | null; createdAt?: string | null; updatedAt?: string | null; raw: unknown };
export type CrmContact = Shared & { firstName?: string | null; lastName?: string | null; emails?: string[]; phones?: string[];
  jobTitle?: string | null; companyId?: string | null };
export type CrmCompany = Shared & { name?: string | null; website?: string | null; employees?: number | null };
export type CrmDeal = Shared & { name?: string | null; amount?: number | null; currency?: string | null; status?: 'open' | 'won' | 'lost' | null;
  stageId?: string | null; pipelineId?: string | null; closeDate?: string | null; companyId?: string | null; contactId?: string | null };
export type CrmRecords = { contacts: CrmContact; companies: CrmCompany; deals: CrmDeal };
export type CrmStream = keyof CrmRecords;

export type CrmRaw = Readonly<Record<string, unknown>>;
/** How one provider's records read in the common shape. A field it leaves out is one the provider has no place for. */
export type CrmShape = { readonly [S in CrmStream]: (raw: CrmRaw) => Omit<CrmRecords[S], 'id' | 'raw'> };

// An id is text in the common shape, whether the provider sends text or a whole number.
export const text = (value: unknown) => (typeof value === 'number' ? String(value) : typeof value === 'string' && value !== '' ? value : null);
export const texts = (values: readonly unknown[]) => values.flatMap(value => text(value) ?? []);
// A number may come as text.
export const number = (value: unknown) => {
  const parsed = typeof value === 'string' && value !== '' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : null;
};
export const time = (value: unknown) => {
  const at = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isNaN(at) ? null : new Date(at).toISOString();
};
/** The UTC day of a date or a time. */
export const day = (value: unknown) => time(value)?.slice(0, 10) ?? null;
