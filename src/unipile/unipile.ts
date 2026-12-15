import { isUtf8 } from 'node:buffer';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { ProviderHttpError } from '../errors.js';
import { createClient } from '../http.js';
import { headerValue, keptHeaders, type MailboxCalendar, type MailboxEmail, type MailboxEmailAddress, type MailboxEvent, type MailboxEventTime, type MailboxReader } from '../mailbox/mailbox.js';
import { paginate, type Page } from '../paginate.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { parseJson, readPath, textOf } from '../rules.js';
import { verifyWebhook, type WebhookRequest } from '../webhooks.js';
import { unipile } from '../catalogue/unipile.js';
import { datetime, emptyText, orNull, pageSize, text, utc } from '../shapes.js';
import { PROVIDERS } from './providers.js';

export type LinkedInCompany = { id: string; name: string; tagline: string; description: string; industry: string[]; headcount: number | null; city: string | null; profileUrl: string };
export type LinkedInPost = { url: string; text: string; createdAt: string | null; author: string };
export type UnipileSignInProvider = (typeof PROVIDERS)[number];
export type HostedSignIn = { state: string; redirectUri: string; expiresOn: string; scopes?: Partial<Record<'google' | 'outlook', readonly string[]>> }
  & ({ providers: readonly UnipileSignInProvider[] } | { accountId: string });
export type UnipileAccount = { createdAt: string; provider: string; userId?: string; email: string | null; scopes: string[]; activeVerified?: boolean };
export type UnipileAccountEvent = {
  id: string; type: 'account.add' | 'account.reconnect'; createdAt: string;
  accountId: string; provider: UnipileSignInProvider; userId: string; state: string;
};
export type UnipileUser = { id: string; type: 'individual' | 'organization' | 'other'; display_name: string; public_identifier: string | null; profile_url: string | null };
export type UnipileChat = {
  id: string; provider: string; type: '1to1' | 'group' | 'channel'; is_1to1: boolean; is_group: boolean; is_channel: boolean;
  user_id: string | null; user: UnipileUser | null; participants_count: number | null;
  created_at: string | null; last_message_timestamp: string | null; disappearing_messages_timer: 'off' | 'seen' | number | null;
};
export type UnipileParticipant = { user: UnipileUser; is_self: boolean };
export type UnipileMessage = {
  id: string; chat_id: string; provider: string; timestamp: string; sender_id: string; sender: UnipileUser | null; text: string | null;
  is_sender: boolean; is_event: boolean; event_type: number | null; is_hidden: boolean; is_deleted: boolean; is_edited: boolean;
  is_forwarded: boolean; is_disappearing: boolean | null; expires_at: string | null; view_mode: 'once' | 'replayable' | null;
};
type Experience = {
  company: { id: string | null; name: string | null; public_identifier: string | null; profile_url: string | null };
  job_title: string; started_on: string | null; ended_on: string | null;
};
export type UnipileProfile = UnipileUser & { provider: string; specifics: { experience: Experience[] | null } };
export type UnipilePost = { id: string; share_url: string; created_at: string; text: string; is_repost: boolean; author: UnipileUser };
export type UnipilePostComment = { id: string; thread_id: string | null; created_at: string; text: string; is_sender: boolean; author: UnipileUser };
export type UnipilePostReaction = { value: string; is_sender: boolean; sender: UnipileUser; created_at: null };
type ListQuery = { limit?: number | undefined; cursor?: string | undefined };
type DatedQuery = ListQuery & { after?: string | undefined };
export type UnipileEmailAddress = MailboxEmailAddress;
export type UnipileEmail = MailboxEmail & { direct_participants_verified?: boolean };
export type UnipileCalendar = MailboxCalendar;
export type UnipileEventTime = MailboxEventTime;
export type UnipileEvent = MailboxEvent;
export type UnipileClient = {
  authLink(link: HostedSignIn): Promise<string>;
  account(accountId: string, signal?: AbortSignal): Promise<UnipileAccount>;
  company(accountId: string, companyId: string): Promise<LinkedInCompany>;
  posts(accountId: string, companyId: string, limit: number): Promise<LinkedInPost[]>;
  chats(accountId: string, query: DatedQuery & { type?: UnipileChat['type'] | undefined }): Promise<Page<UnipileChat>>;
  chat(accountId: string, chatId: string): Promise<UnipileChat>;
  participants(accountId: string, chatId: string, query: ListQuery): Promise<Page<UnipileParticipant>>;
  messages(accountId: string, chatId: string, query: DatedQuery): Promise<Page<UnipileMessage>>;
  profile(accountId: string, userId: string): Promise<UnipileProfile>;
  ownPosts(accountId: string, query: ListQuery): Promise<Page<UnipilePost>>;
  postComments(accountId: string, postId: string, query: ListQuery): Promise<Page<UnipilePostComment>>;
  postReactions(accountId: string, postId: string, query: ListQuery): Promise<Page<UnipilePostReaction>>;
  emails(accountId: string, query: { after?: string | undefined; cursor?: string | undefined; limit?: number | undefined; metaOnly?: boolean | undefined }): Promise<Page<UnipileEmail>>;
  thread(accountId: string, threadId: string): Promise<Page<UnipileEmail>>;
  calendars(accountId: string): Promise<UnipileCalendar[]>;
  events(accountId: string, calendarId: string, query: { start?: string | undefined; end?: string | undefined; updatedAfter?: string | undefined; cursor?: string | undefined; limit?: number | undefined }): Promise<Page<UnipileEvent>>;
  deleteAccount(accountId: string): Promise<void>;
};

const linkSchema = z.object({ link: z.string() });
const accountContext = { application_id: z.string().optional(), account_scope_id: z.string().nullish() };
const consistent = (a: unknown, b: unknown) => a === undefined || b === undefined || a === b;
const accountEventSchema = z.object({
  id: z.string().regex(/^evt_\S+$/u), type: z.enum(['account.add', 'account.reconnect']), created_at: datetime,
  account_id: z.string().regex(/^acc_\S+$/u), account_provider: z.enum(PROVIDERS), ...accountContext,
  payload: z.object({ state: z.string().regex(/\S/u),
    account: z.object({ id: z.string(), provider: z.string(), user_id: z.string().regex(/\S/u), ...accountContext }) }),
}).refine(({ payload: { account }, ...event }) => event.account_id === account.id && event.account_provider === account.provider
  && consistent(event.application_id, account.application_id) && consistent(event.account_scope_id, account.account_scope_id));
const accountSchema = z.object({ created_at: z.string(), provider: z.string(), user_id: text, oauth_scope: z.string().nullish(),
  id: z.unknown().optional(), status: z.unknown().optional(), is_locked: z.unknown().optional() });
const sendersSchema = z.object({ data: z.array(z.object({ email: z.string(), is_primary: z.boolean() })) });
const companySchema = z.object({ id: z.string(), name: z.string(), tagline: z.string().nullish(), description: z.string().nullish(),
  industry: z.array(z.string()).nullish(), profile_url: z.string().nullish(),
  locations: z.array(z.object({ is_headquarter: z.boolean().nullish(), city: z.string().nullish() })).nullish(),
  insights: z.object({ headcount: z.number().nullish() }).nullish() });
const postsSchema = z.object({ data: z.array(z.object({ share_url: z.string(), text: z.string().nullish(), created_at: z.string().nullish(), author: z.object({ display_name: z.string().nullish() }).nullish() })) });
const id = z.string().min(1);
const userSchema = z.object({ id, type: z.enum(['individual', 'organization', 'other']), display_name: z.string(), public_identifier: text, profile_url: text });
const chatSchema = z.object({
  id, provider: id, type: z.enum(['1to1', 'group', 'channel']), is_1to1: z.boolean(), is_group: z.boolean(), is_channel: z.boolean(),
  user_id: orNull(id), user: orNull(userSchema), participants_count: orNull(z.number().int().positive()),
  created_at: orNull(datetime), last_message_timestamp: orNull(datetime), disappearing_messages_timer: orNull(z.union([z.enum(['off', 'seen']), z.number().min(1)])),
});
const participantSchema = z.object({ user: userSchema, is_self: z.boolean() });
const messageSchema = z.object({
  id, chat_id: id, provider: id, timestamp: datetime, sender_id: id, sender: orNull(userSchema), text,
  is_sender: z.boolean(), is_event: z.boolean(), event_type: orNull(z.number().int()), is_hidden: z.boolean(), is_deleted: z.boolean(), is_edited: z.boolean(),
  forwarded: z.object({ object: z.literal('ForwardedMessage') }).nullish(), is_disappearing: orNull(z.boolean()),
  expires_at: orNull(datetime), view_mode: orNull(z.enum(['once', 'replayable'])),
}).transform(({ forwarded, ...message }) => ({ ...message, is_forwarded: forwarded != null }));
const experienceSchema = z.object({
  company: z.object({ id: id.nullable(), name: text, public_identifier: text, profile_url: text }),
  job_title: z.string(), started_on: text, ended_on: text,
});
const profileSchema = userSchema.extend({ provider: id, specifics: z.object({ experience: orNull(z.array(experienceSchema)) })
  .nullable().transform(specifics => specifics ?? { experience: null }) });
const postSchema = z.object({ id, share_url: z.string(), created_at: datetime, text: z.string(), is_repost: z.boolean(), author: userSchema });
const commentSchema = z.object({ id, thread_id: text, created_at: datetime, text: z.string(), is_sender: z.boolean(), author: userSchema });
const reactionSchema = z.object({ value: z.string(), is_sender: z.boolean(), sender: userSchema }).transform(reaction => ({ ...reaction, created_at: null }));
const MAILBOXES = new Set(['google', 'outlook', 'imap']);
const emptyAsNull = z.string().nullish().transform(value => value || null);
const attendee = z.object({ email: z.string(), display_name: z.string().nullish() });
const isEmailAddress = (person: z.infer<typeof attendee>) => person.email.includes('@');
const address = (person: z.infer<typeof attendee>): UnipileEmailAddress => ({ display_name: person.display_name ?? '', identifier: person.email });
const recipients = z.array(attendee).nullish();
const addresses = (list: z.infer<typeof recipients>) => (list ?? []).filter(isEmailAddress).map(address);
function singleAddress(list: z.infer<typeof recipients>) {
  const email = list?.[0]?.email;
  return list?.length === 1 && email !== undefined && email.length <= 254 && email.indexOf('@') <= 64
    && z.regexes.email.test(email) && z.regexes.html5Email.test(email);
}
// A header can contradict the structured lists. Only a bare address or one display name and address is unambiguous.
function matchesAddress(value: string, address: string | undefined) {
  const raw = value.trim();
  const email = /^(?:"[^"\r\n]*"\s*|[^"@,;<>\r\n]*)<([^<>]+)>$/u.exec(raw)?.[1] ?? raw;
  return email.toLowerCase() === address?.toLowerCase();
}
const emailSchema = z.object({
  id: z.string(), thread_id: orNull(z.string()), message_id: z.string(), date: datetime, folders: z.array(z.string()), subject: z.string(),
  body_plain: emptyText, body: emptyText, from: z.tuple([attendee.refine(isEmailAddress)], attendee), to: recipients, cc: recipients,
  bcc: z.unknown().optional().transform(value => Array.isArray(value) && value.length === 0),
  headers: z.array(z.object({ name: z.string(), value: z.string() })).nullish().transform(list => list ?? []),
}).transform(({ from, to, cc, bcc, headers, ...email }) => {
  const inReplyTo = headerValue(headers, 'in-reply-to')?.trim();
  const direct = singleAddress(from) && singleAddress(to) && cc?.length === 0 && bcc && headers.every(({ name, value }) => {
    const field = name.trim().toLowerCase();
    if (field === 'from') return matchesAddress(value, from[0].email);
    if (field === 'to') return matchesAddress(value, to?.[0]?.email);
    return !/^(?:b?cc|resent-(?:to|b?cc|from))$/u.test(field) || !value.trim();
  });
  return { ...email, provider_id: email.id, from_attendee: address(from[0]), to_attendees: addresses(to), cc_attendees: addresses(cc),
    direct_participants_verified: direct,
    in_reply_to: inReplyTo ? { message_id: inReplyTo } : null, headers: keptHeaders(headers) };
});
const threadSchema = z.object({ emails: z.array(z.unknown()) });
const folderSchema = z.object({ id: z.string(), role: z.string().nullish() });
const ROLES: [folderRole: string, role: string][] = [['DRAFTS', 'drafts'], ['TRASH', 'trash'], ['SPAM', 'spam'], ['SENT', 'sent']];
const calendarSchema = z.object({ id: z.string(), name: z.string(), is_default: z.boolean().nullish(), is_owned_by_user: z.boolean() })
  .transform(({ is_default: primary, ...calendar }): MailboxCalendar => ({ ...calendar, is_primary: primary ?? false }));
const eventTime = z.union([z.object({ type: z.literal('datetime'), date_time: z.string(), timezone: z.string().nullish() }), z.object({ type: z.literal('date'), date: z.iso.date() })]);
const eventSchema = z.object({
  id: z.string(), ical_uid: emptyAsNull, master_event_id: emptyAsNull, calendar_id: z.string(), created_at: datetime,
  updated_at: datetime, title: z.string(), body: emptyText, location: emptyText, is_cancelled: z.boolean(), is_all_day: z.boolean(),
  start: eventTime, end: eventTime, timezone: z.string().nullish(),
  attendees: z.array(z.object({ email: z.string(), display_name: emptyAsNull, is_organizer: z.boolean(), is_resource: z.boolean(),
    response_status: z.enum(['yes', 'no', 'maybe', 'noreply']) })).nullish().transform(list => list ?? []),
  organizer: z.object({ email: z.string(), display_name: emptyAsNull }),
  conference: orNull(z.object({ provider: z.string(), url: orNull(z.string()) })),
  event_type: z.string(), transparency: z.string(), visibility: z.enum(['public', 'private']),
});
const listSchema = z.object({ data: z.array(z.unknown()), next_cursor: z.string().nullish(), total_count: z.number().nullish() });

function rowIdentity(row: unknown) {
  const key = textOf(readPath(row, 'id')) ?? textOf(readPath(row, 'user.id'));
  if (key !== null) return key;
  const sender = textOf(readPath(row, 'sender.id'));
  return sender === null ? null : JSON.stringify([sender, textOf(readPath(row, 'value'))]);
}

function activityFingerprint(data: unknown[], items: unknown[], offset: string, total: number | null | undefined) {
  const valid = items.map(rowIdentity).sort();
  if (items.length === data.length) return valid;
  const all = data.map(rowIdentity).sort();
  // Only a page with no identities needs the offset, and only a known total bounds that scan.
  return [valid, all, total != null && all.every(id => id === null) ? offset : null];
}

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/u;
const GMT_OFFSET = /^GMT(?:([+-])(\d{2}):(\d{2}))?$/u;
const DAY_MS = 86_400_000;
const zoneFormats = new Map<string, Intl.DateTimeFormat>();
const dayOffsets = new Map<string, number | null>();

function zoneFormat(zone: string): Intl.DateTimeFormat {
  let format = zoneFormats.get(zone);
  if (format === undefined) {
    format = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' });
    if (zoneFormats.size >= 512) zoneFormats.clear();
    zoneFormats.set(zone, format);
  }
  return format;
}

function rawOffset(format: Intl.DateTimeFormat, instant: number): number {
  const formatted = format.format(instant);
  const at = formatted.indexOf('GMT');
  const [, sign, hours = '0', minutes = '0'] = GMT_OFFSET.exec(at === -1 ? '' : formatted.slice(at)) ?? [];
  return (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60_000;
}

function offsetAt(zone: string, format: Intl.DateTimeFormat, instant: number): number {
  const day = Math.floor(instant / DAY_MS);
  const key = `${zone}\0${String(day)}`;
  let cached = dayOffsets.get(key);
  if (cached === undefined) {
    const start = rawOffset(format, day * DAY_MS);
    const end = rawOffset(format, (day + 1) * DAY_MS - 1);
    cached = start === end ? start : null;
    if (dayOffsets.size >= 2048) dayOffsets.clear();
    dayOffsets.set(key, cached);
  }
  return cached ?? rawOffset(format, instant);
}

function inZone(local: string, zone: string): string | null {
  const wall = Date.parse(`${local}Z`);
  if (!Number.isFinite(wall)) return null;
  if (zone === 'UTC' || zone === 'Etc/UTC' || zone === 'GMT') return new Date(wall).toISOString();
  try {
    const format = zoneFormat(zone);
    const first = offsetAt(zone, format, wall);
    return new Date(wall - offsetAt(zone, format, wall - first)).toISOString();
  } catch { return null; }
}

function eventInstant(time: z.infer<typeof eventTime>, eventZone: string | null | undefined): MailboxEventTime | null {
  if (time.type === 'date') return { date: time.date };
  const zone = time.timezone ?? eventZone ?? 'UTC';
  const dateTime = LOCAL_TIME.test(time.date_time) ? inZone(time.date_time, zone)
    : datetime.safeParse(time.date_time).success ? time.date_time : null;
  return dateTime === null ? null : { date_time: dateTime, time_zone: zone };
}

const eventRead = eventSchema.transform(({ timezone, ...event }, context): MailboxEvent => {
  const [start, end] = [eventInstant(event.start, timezone), eventInstant(event.end, timezone)];
  if (start === null || end === null) { context.addIssue({ code: 'custom', message: 'event_time_invalid' }); return z.NEVER; }
  return { ...event, start, end };
});

function segment(id: string) {
  if (!id.trim() || id === '.' || id === '..') throw new TypeError('id_invalid');
  return encodeURIComponent(id);
}

// https://developer.unipile.com/v2.0/docs/configure-a-webhook
export function readUnipileAccountEvent(request: WebhookRequest, secret: string): { verified: false } | { verified: true; event: UnipileAccountEvent | null } {
  const { method, url, rawBody } = request;
  const header = 'unipile-signature';
  const signature = request.headers.get(header) ?? '';
  if (method !== 'POST' || !ArrayBuffer.isView(rawBody) || typeof secret !== 'string' || !secret.trim()) return { verified: false };
  if (!/^t=\d{1,15},v0=[0-9a-f]{64}$/u.test(signature)) return { verified: false };
  const valid = verifyWebhook({ kind: 'hmac', header, signed: '{timestamp}.{body}', part: 'v0', timestamp: { part: 't' } },
    { method, url, headers: new Headers({ [header]: signature }), rawBody }, secret);
  if (!valid) return { verified: false };
  const parsed = accountEventSchema.safeParse(isUtf8(rawBody) ? parseJson(new TextDecoder().decode(rawBody)) : undefined);
  if (!parsed.success) return { verified: true, event: null };
  const { id, type, created_at, account_id, account_provider, payload } = parsed.data;
  return { verified: true, event: { id, type, createdAt: created_at, accountId: account_id, provider: account_provider, userId: payload.account.user_id, state: payload.state } };
}

export function unipileClient(input: { apiKey: string; fetch: typeof fetch }): UnipileClient {
  const http = createClient(unipile, { token: input.apiKey, fetch: input.fetch });
  const on = (accountId: string, path: string) => `/${segment(accountId)}${path}`;

  async function listPage<T>(path: string, query: Record<string, string>, schema: z.ZodType<T>, limit: number, cursor: string | undefined,
    source: 'mailbox' | 'activity' = 'mailbox'): Promise<Page<T>> {
    const resume = cursor === undefined ? [] : /^(?:cursor:(.+)|offset:(\d+):(.*))$/su.exec(cursor);
    if (resume === null) throw new TypeError('cursor_invalid');
    const [, providerCursor, offset = '0', previousPage] = resume;
    const asked = providerCursor === undefined ? { ...query, limit: String(limit), ...(offset === '0' ? {} : { offset }) } : { limit: String(limit), cursor: providerCursor };
    const answer = parseAnswer(listSchema, await http.json(path, { query: asked }).catch((error: unknown) => {
      if (source === 'mailbox' && offset !== '0' && error instanceof ProviderHttpError && error.status === 400) return { data: [] };
      throw error;
    }));
    const entries = parseEntries(schema, answer.data);
    const fingerprint = source === 'activity' ? activityFingerprint(answer.data, entries.items, offset, answer.total_count) : answer.data;
    const pageHash = createHash('sha256').update(JSON.stringify(fingerprint)).digest('base64url');
    if (previousPage !== undefined && pageHash === previousPage) return { items: [], skipped: [], cursor: null };
    const read = Number(offset) + answer.data.length;
    const more = providerCursor === undefined && answer.data.length > 0 && read < (answer.total_count ?? Infinity);
    return { ...entries, cursor: answer.next_cursor ? `cursor:${answer.next_cursor}` : more ? `offset:${String(read)}:${pageHash}` : null };
  }

  const activityPage = <T>(path: string, schema: z.ZodType<T>, { limit = 20, cursor }: ListQuery, filters: Record<string, string> = {}) =>
    listPage(path, filters, schema, pageSize(limit, 100), cursor, 'activity');

  const folderRoles = new Map<string, Promise<Map<string, string>>>();
  function rolesOf(accountId: string): Promise<Map<string, string>> {
    let roles = folderRoles.get(accountId);
    if (!roles) {
      roles = (async () => {
        const map = new Map<string, string>();
        for await (const page of paginate(cursor => listPage(on(accountId, '/folders'), {}, folderSchema, 100, cursor))) {
          for (const folder of page.items) if (folder.role) map.set(folder.id, folder.role);
        }
        return map;
      })().catch((error: unknown) => { folderRoles.delete(accountId); throw error; });
      folderRoles.set(accountId, roles);
    }
    return roles;
  }

  async function mailPage(accountId: string, page: Promise<{ data: unknown[]; cursor: string | null }>): Promise<Page<UnipileEmail>> {
    const [{ data, cursor }, roles] = await Promise.all([page, rolesOf(accountId)]);
    const { items, skipped } = parseEntries(emailSchema, data);
    return { skipped, cursor, items: items.map(email => {
      const folderRolesOf = new Set(email.folders.map(folder => roles.get(folder)));
      return { ...email, account_id: accountId, role: ROLES.find(([folderRole]) => folderRolesOf.has(folderRole))?.[1] ?? 'inbox' };
    }) };
  }

  return {
    async authLink(link) {
      if (!link.state.trim()) throw new TypeError('state_required');
      const config = Object.fromEntries(Object.entries(link.scopes ?? {}).map(([provider, scopes]) => [provider, { oauth_scope: scopes }]));
      return parseAnswer(linkSchema, await http.json('/auth/link', { method: 'POST', json: {
        ...('accountId' in link ? { account_id: link.accountId } : { providers: link.providers }),
        expires_on: utc(link.expiresOn), redirect_uri: link.redirectUri, state: link.state,
        ...(Object.keys(config).length > 0 ? { config } : {}) } })).link;
    },
    async account(accountId, signal) {
      const options = signal ? { signal } : {};
      const answer = parseAnswer(accountSchema, await http.json(`/accounts/${segment(accountId)}`, options));
      const active = answer.id === accountId && answer.status === 'running' && answer.is_locked === false;
      const senders = MAILBOXES.has(answer.provider) ? parseAnswer(sendersSchema, await http.json(on(accountId, '/email-senders'), options)).data : [];
      return { createdAt: answer.created_at, provider: answer.provider, ...(answer.user_id ? { userId: answer.user_id } : {}),
        ...(active ? { activeVerified: true } : {}),
        email: senders.find(sender => sender.is_primary)?.email ?? null,
        scopes: (answer.oauth_scope ?? '').split(',').map(scope => scope.trim()).filter(Boolean) };
    },
    async company(accountId, companyId) {
      const c = parseAnswer(companySchema, await http.json(on(accountId, `/linkedin/company/${encodeURIComponent(companyId)}`)));
      return { id: c.id, name: c.name, tagline: c.tagline ?? '', description: c.description ?? '', industry: c.industry ?? [],
        headcount: c.insights?.headcount ?? null, city: c.locations?.find(location => location.is_headquarter)?.city ?? null, profileUrl: c.profile_url ?? '' };
    },
    async posts(accountId, companyId, limit) {
      const answer = parseAnswer(postsSchema, await http.json(on(accountId, `/users/${encodeURIComponent(companyId)}/posts`), { query: { limit: String(limit) } }));
      return answer.data.flatMap(post => (post.text ? [{ url: post.share_url, text: post.text, createdAt: post.created_at ?? null, author: post.author?.display_name ?? '' }] : []));
    },
    async chats(accountId, { type, after, ...page }) {
      return activityPage(on(accountId, '/chats'), chatSchema, page, { ...(type ? { type } : {}), ...(after !== undefined ? { after: utc(after) } : {}) });
    },
    async chat(accountId, chatId) {
      return parseAnswer(chatSchema.refine(chat => chat.id === chatId), await http.json(on(accountId, `/chats/${segment(chatId)}`)));
    },
    async participants(accountId, chatId, query) {
      return activityPage(on(accountId, `/chats/${segment(chatId)}/participants`), participantSchema, query);
    },
    async messages(accountId, chatId, { after, ...page }) {
      const inChat = messageSchema.refine(message => message.chat_id === chatId);
      return activityPage(on(accountId, `/chats/${segment(chatId)}/messages`), inChat, page, after !== undefined ? { after: utc(after) } : {});
    },
    async profile(accountId, userId) {
      return parseAnswer(profileSchema, await http.json(on(accountId, `/users/${segment(userId)}`), { query: { with_sections: 'linkedin_experience' } }));
    },
    async ownPosts(accountId, query) {
      return activityPage(on(accountId, '/users/me/posts'), postSchema, query);
    },
    async postComments(accountId, postId, query) {
      return activityPage(on(accountId, `/posts/${segment(postId)}/comments`), commentSchema, query);
    },
    async postReactions(accountId, postId, query) {
      return activityPage(on(accountId, `/posts/${segment(postId)}/reactions`), reactionSchema, query);
    },
    async emails(accountId, { after, cursor, limit, metaOnly }) {
      const query = cursor ? { limit: String(pageSize(limit, 100)), cursor }
        : { limit: String(pageSize(limit, 100)), ...(metaOnly ? { meta_only: 'true' } : {}), ...(after ? { after: utc(after) } : {}) };
      return mailPage(accountId, http.json(on(accountId, '/emails'), { query }).then(answer => {
        const page = parseAnswer(listSchema, answer);
        return { data: page.data, cursor: page.next_cursor ?? null };
      }));
    },
    async thread(accountId, threadId) {
      return mailPage(accountId, http.json(on(accountId, `/threads/${encodeURIComponent(threadId)}`))
        .then(answer => ({ data: parseAnswer(threadSchema, answer).emails, cursor: null })));
    },
    async calendars(accountId) {
      const calendars: UnipileCalendar[] = [];
      for await (const page of paginate(cursor => listPage(on(accountId, '/calendars'), {}, calendarSchema, 100, cursor))) calendars.push(...page.items);
      return calendars;
    },
    async events(accountId, calendarId, { start, end, updatedAfter, cursor, limit }) {
      return listPage(on(accountId, `/calendars/${encodeURIComponent(calendarId)}/events`),
        { expand_recurring: 'true', ...(start ? { start: utc(start) } : {}), ...(end ? { end: utc(end) } : {}), ...(updatedAfter ? { updated_after: utc(updatedAfter) } : {}) },
        eventRead, pageSize(limit, 100), cursor);
    },
    async deleteAccount(accountId) {
      try { await http.json(`/accounts/${encodeURIComponent(accountId)}`, { method: 'DELETE', idempotent: true }); }
      catch (error) { if (!(error instanceof ProviderHttpError && error.code === 'not_found')) throw error; }
    },
  };
}

export function unipileMailbox(client: UnipileClient, accountId: string): MailboxReader {
  const withoutDrafts = (page: Page<MailboxEmail>): Page<MailboxEmail> => ({ ...page, items: page.items.filter(email => email.role !== 'drafts') });
  return {
    async identify() {
      const email = (await client.account(accountId)).email?.trim().toLowerCase();
      if (!email) throw new ProviderHttpError('invalid_response', null, 'no_mailbox');
      return { email };
    },
    messages: async query => withoutDrafts(await client.emails(accountId, { ...query, metaOnly: true })),
    thread: async threadId => withoutDrafts(await client.thread(accountId, threadId)),
    async primaryCalendar() {
      const calendars = await client.calendars(accountId);
      return calendars.find(calendar => calendar.is_primary) ?? calendars.find(calendar => calendar.is_owned_by_user) ?? null;
    },
    events: (calendarId, query) => client.events(accountId, calendarId, query),
  };
}
