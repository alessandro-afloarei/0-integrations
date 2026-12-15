import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { unipile } from '../catalogue/unipile.js';
import type { Route } from '../testing.js';
import { PROVIDERS } from './providers.js';
import type { LinkedInCompany, LinkedInPost, UnipileCalendar, UnipileChat, UnipileEmail, UnipileEmailAddress, UnipileEvent, UnipileEventTime,
  UnipileMessage, UnipileParticipant, UnipilePost, UnipilePostComment, UnipilePostReaction, UnipileProfile, UnipileSignInProvider, UnipileUser } from './unipile.js';

const linkRequest = z.object({ state: z.string(), redirect_uri: z.string(), expires_on: z.string(),
  providers: z.array(z.enum(PROVIDERS)).min(1).optional(), account_id: z.string().optional(),
  config: z.record(z.string(), z.object({ oauth_scope: z.array(z.string()).min(1) })).optional() });
type SignIn = { state: string; providers: readonly UnipileSignInProvider[]; scopes: Record<string, string[]> };
type HostedConsent = { consentUrl: string; redirectUris: readonly string[]; accountId: (signIn: SignIn) => string | Promise<string> };
type Mailbox = { emails: readonly UnipileEmail[]; calendars: readonly UnipileCalendar[]; events: readonly UnipileEvent[] };
type Account = { createdAt: string; provider?: string; userId?: string; email?: string | null; scopes?: readonly string[]; activeVerified?: boolean };
type Chat = UnipileChat & { messages?: readonly UnipileMessage[]; participants?: readonly UnipileParticipant[] };
type Activity = {
  chats?: readonly Chat[]; profiles?: readonly UnipileProfile[];
  ownPosts?: readonly (UnipilePost & { comments?: readonly UnipilePostComment[]; reactions?: readonly UnipilePostReaction[] })[];
};

const failure = (status: number, type: string, title: string) => Response.json({ object: 'Error', title, type, status }, { status });
const notFound = () => failure(404, 'api/resource_not_found', 'Not Found');
const invalid = () => failure(400, 'api/invalid_parameters', 'Bad Request');
const wirePerson = (person: UnipileEmailAddress) => ({ email: person.identifier, display_name: person.display_name });
const wireUser = (user: UnipileUser) => ({ object: 'User', ...user });
const wireChat = (chat: Chat) => ({ ...chat, object: 'Chat', messages: undefined, participants: undefined, user: chat.user ? wireUser(chat.user) : undefined });
const lastMessage = (chat: Chat) => chat.last_message_timestamp === null ? Number.MIN_SAFE_INTEGER : Date.parse(chat.last_message_timestamp);
const wireMessage = ({ is_forwarded, ...message }: UnipileMessage) => ({ ...message, object: 'Message', sender: message.sender ? wireUser(message.sender) : undefined,
  forwarded: is_forwarded ? { object: 'ForwardedMessage', attachments: [] } : undefined });
const wireTime = (time: UnipileEventTime) => ('date' in time ? { type: 'date', date: time.date } : { type: 'datetime', date_time: time.date_time, timezone: time.time_zone });
const instant = (time: UnipileEventTime) => Date.parse('date' in time ? time.date : time.date_time);
const API = unipile.http.baseUrl;
const BESIDE_CURSOR = new Set(['cursor', 'limit', 'meta_only']);
const folderRole = (id: string) => (id === 'DRAFT' ? 'DRAFTS' : ['INBOX', 'SENT', 'TRASH', 'SPAM'].includes(id) ? id : null);
const safeUrl = (value: string) => {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !value.includes('#');
};

export function fakeUnipile(data: { authLink?: (link: { state: string; redirectUri: string }) => string; accounts: (accountId: string) => Account | null;
  company: LinkedInCompany; posts: readonly LinkedInPost[]; hostedConsent?: HostedConsent; apiKey?: string;
  mailboxes?: (accountId: string) => Mailbox | null; activity?: (accountId: string) => Activity | null }): Route[] {
  const consent = data.hostedConsent ? { ...data.hostedConsent } : undefined;
  if (consent && ![consent.consentUrl, ...consent.redirectUris].every(safeUrl)) throw new TypeError('fake_hosted_url_invalid');
  const pending = new Map<string, SignIn & { redirectUri: string; expiresAt: number }>();
  const consentRoutes: Route[] = consent ? [{ method: 'GET',
    url: url => url.origin === new URL(consent.consentUrl).origin && url.pathname === new URL(consent.consentUrl).pathname,
    async respond(request) {
      const binding = pending.get(request.url);
      if (!binding || binding.expiresAt <= Date.now()) return new Response(null, { status: 400 });
      pending.delete(request.url);
      const back = new URL(binding.redirectUri);
      const accountId = await consent.accountId({ state: binding.state, providers: binding.providers, scopes: binding.scopes });
      back.searchParams.set('account_id', accountId);
      back.searchParams.set('provider', data.accounts(accountId)?.provider ?? binding.providers[0] ?? 'linkedin');
      back.searchParams.set('state', binding.state);
      return Response.redirect(back.href, 302);
    } }] : [];
  const api = (path: RegExp) => (url: URL) => url.origin === new URL(API).origin && path.test(url.pathname);
  const deleted = new Set<string>();
  const account = (id: string) => (deleted.has(id) ? null : data.accounts(id));
  const segment = (request: Request, n: number) => decodeURIComponent(new URL(request.url).pathname.split('/')[n] ?? '');
  const { company, mailboxes } = data;
  const cursors = new Map<string, { path: string; query: URLSearchParams; offset: number }>();

  function page<T>(request: Request, listed: (query: URLSearchParams) => readonly T[]) {
    const { pathname: path, searchParams: asked } = new URL(request.url);
    const cursor = asked.get('cursor');
    const resumed = cursor === null ? { path, query: asked, offset: 0 } : cursors.get(cursor);
    if (resumed?.path !== path || (cursor !== null && [...asked.keys()].some(key => !BESIDE_CURSOR.has(key)))) return null;
    const items = listed(resumed.query);
    const end = resumed.offset + Number(asked.get('limit') ?? '100');
    const next = end < items.length ? `cursor-${String(cursors.size + 1)}` : undefined;
    if (next) cursors.set(next, { path, query: resumed.query, offset: end });
    return { items: items.slice(resumed.offset, end), next, total: items.length, query: resumed.query };
  }
  const activityOf = (request: Request) => (account(segment(request, 2)) === null ? null : data.activity?.(segment(request, 2)) ?? null);
  const chatOf = (request: Request) => activityOf(request)?.chats?.find(c => c.id === segment(request, 4));
  const postOf = (request: Request) => activityOf(request)?.ownPosts?.find(p => p.id === segment(request, 4));
  function activityPage(request: Request, listed: (query: URLSearchParams) => readonly unknown[]) {
    const paged = page(request, listed);
    return paged ? Response.json({ data: paged.items, next_cursor: paged.next, total_count: paged.total }) : invalid();
  }

  const activityRoutes: Route[] = data.activity ? [
    { method: 'GET', url: api(/^\/v2\/[^/]+\/chats$/u), respond(request) {
      const activity = activityOf(request);
      if (!activity) return notFound();
      return activityPage(request, query => {
        const type = query.get('type'), after = query.get('after');
        return (activity.chats ?? []).filter(c => (type === null || c.type === type) && (after === null || (c.created_at !== null && Date.parse(c.created_at) > Date.parse(after))))
          .sort((a, b) => lastMessage(b) - lastMessage(a)).map(wireChat);
      });
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/chats\/[^/]+$/u), respond(request) {
      const chat = chatOf(request);
      return chat ? Response.json(wireChat(chat)) : notFound();
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/chats\/[^/]+\/participants$/u), respond(request) {
      const chat = chatOf(request);
      if (!chat) return notFound();
      if (chat.type === '1to1') return invalid();
      return activityPage(request, () => (chat.participants ?? []).map(p => ({ object: 'GroupParticipant', is_self: p.is_self, user: wireUser(p.user) })));
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/chats\/[^/]+\/messages$/u), respond(request) {
      const chat = chatOf(request);
      if (!chat) return notFound();
      return activityPage(request, query => {
        const after = query.get('after');
        return (chat.messages ?? []).filter(m => after === null || Date.parse(m.timestamp) > Date.parse(after))
          .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)).map(wireMessage);
      });
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/users\/[^/]+$/u), respond(request) {
      const profile = activityOf(request)?.profiles?.find(p => p.id === segment(request, 4));
      if (!profile) return notFound();
      const withExperience = new URL(request.url).searchParams.get('with_sections') === 'linkedin_experience';
      return Response.json({ object: 'UserProfile', ...profile, specifics: withExperience ? profile.specifics : {} });
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/users\/me\/posts$/u), respond(request) {
      const activity = activityOf(request);
      if (!activity) return notFound();
      return activityPage(request, () => (activity.ownPosts ?? []).map(p => ({ object: 'Post', ...p, author: wireUser(p.author), comments: undefined, reactions: undefined })));
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/posts\/[^/]+\/comments$/u), respond(request) {
      const post = postOf(request);
      return post ? activityPage(request, () => (post.comments ?? []).map(c => ({ object: 'Comment', ...c, author: wireUser(c.author) }))
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))) : notFound();
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/posts\/[^/]+\/reactions$/u), respond(request) {
      const post = postOf(request);
      return post ? activityPage(request, () => (post.reactions ?? []).map(r => ({ object: 'Reaction', value: r.value, is_sender: r.is_sender, sender: wireUser(r.sender) }))) : notFound();
    } },
  ] : [];
  const mailboxOf = (request: Request) => (account(segment(request, 2)) === null ? null : mailboxes?.(segment(request, 2)) ?? null);
  const wireEmail = (email: UnipileEmail, meta: boolean) => ({ object: 'Email', id: email.id, message_id: email.message_id,
    thread_id: email.thread_id, date: email.date, folders: email.folders, subject: email.subject,
    body: meta ? '' : email.body, body_plain: meta ? '' : email.body_plain, from: [wirePerson(email.from_attendee)],
    to: email.to_attendees.map(wirePerson), cc: email.cc_attendees.map(wirePerson), bcc: email.direct_participants_verified === true ? [] : undefined,
    headers: [...email.headers, ...(email.in_reply_to ? [{ name: 'In-Reply-To', value: email.in_reply_to.message_id }] : [])] });

  const mailRoutes: Route[] = mailboxes ? [
    { method: 'GET', url: api(/^\/v2\/[^/]+\/emails$/u), respond(request) {
      const mailbox = mailboxOf(request);
      if (!mailbox) return notFound();
      if (Number(new URL(request.url).searchParams.get('limit') ?? '100') > 100) return invalid();
      const paged = page(request, query => {
        const after = query.get('after');
        return mailbox.emails.filter(e => after === null || Date.parse(e.date) > Date.parse(after)).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
      });
      return paged ? Response.json({ data: paged.items.map(e => wireEmail(e, paged.query.get('meta_only') === 'true')), next_cursor: paged.next }) : invalid();
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/threads\/[^/]+$/u), respond(request) {
      const mailbox = mailboxOf(request), threadId = segment(request, 4);
      const emails = mailbox?.emails.filter(e => e.thread_id === threadId) ?? [];
      return emails.length ? Response.json({ object: 'EmailThread', id: threadId, emails: [...emails].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).map(e => wireEmail(e, false)) }) : notFound();
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/folders$/u), respond(request) {
      const mailbox = mailboxOf(request);
      if (!mailbox) return notFound();
      return Response.json({ data: [...new Set(mailbox.emails.flatMap(e => e.folders))].map(id => ({ object: 'EmailFolder', id, name: id, role: folderRole(id) })) });
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/calendars$/u), respond(request) {
      const mailbox = mailboxOf(request);
      if (!mailbox) return notFound();
      const paged = page(request, () => mailbox.calendars);
      return paged ? Response.json({ data: paged.items.map(({ is_primary: primary, ...c }) => ({ object: 'Calendar', ...c, is_default: primary })), next_cursor: paged.next }) : invalid();
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/calendars\/[^/]+\/events$/u), respond(request) {
      const mailbox = mailboxOf(request), calendarId = segment(request, 4);
      if (!mailbox?.calendars.some(c => c.id === calendarId)) return notFound();
      const paged = page(request, query => {
        const [start, end, updated] = [query.get('start'), query.get('end'), query.get('updated_after')];
        return mailbox.events.filter(e => e.calendar_id === calendarId && (start === null || instant(e.start) >= Date.parse(start))
          && (end === null || instant(e.end) <= Date.parse(end)) && (updated === null || Date.parse(e.updated_at) > Date.parse(updated)))
          .sort((a, b) => instant(a.start) - instant(b.start));
      });
      return paged ? Response.json({ data: paged.items.map(e => ({ object: 'CalendarEvent', ...e, start: wireTime(e.start), end: wireTime(e.end) })), next_cursor: paged.next }) : invalid();
    } },
  ] : [];

  const apiRoutes: Route[] = [
    { method: 'POST', url: `${API}/auth/link`, async respond(request) {
      const parsed = linkRequest.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return invalid();
      const link = parsed.data, expiresAt = Date.parse(link.expires_on);
      if (!link.state.trim() || (link.providers === undefined) === (link.account_id === undefined) || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) return invalid();
      const scopes = Object.fromEntries(Object.entries(link.config ?? {}).map(([p, c]) => [p, c.oauth_scope]));
      if (consent) {
        if (!consent.redirectUris.includes(link.redirect_uri)) return invalid();
        for (const [url, binding] of pending) if (binding.expiresAt <= Date.now()) pending.delete(url);
        const url = new URL(consent.consentUrl);
        url.searchParams.set('ticket', randomUUID());
        const reconnected = link.account_id === undefined ? undefined : account(link.account_id)?.provider;
        pending.set(url.href, { state: link.state, scopes, expiresAt, redirectUri: link.redirect_uri, providers: link.providers ?? PROVIDERS.filter(p => p === reconnected) });
        return Response.json({ object: 'HostedAuthLink', link: url.href });
      }
      return data.authLink ? Response.json({ object: 'HostedAuthLink', link: data.authLink({ state: link.state, redirectUri: link.redirect_uri }) }) : invalid();
    } },
    { method: 'GET', url: api(/^\/v2\/accounts\/[^/]+$/u), respond(request) {
      const id = segment(request, 3), found = account(id);
      return found ? Response.json({ object: 'Account', id, user_id: found.userId, created_at: found.createdAt, provider: found.provider ?? 'linkedin',
        ...(found.activeVerified === true ? { status: 'running', is_locked: false } : {}),
        ...(found.scopes ? { oauth_scope: found.scopes.join(',') } : {}) }) : notFound();
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/email-senders$/u), respond(request) {
      const found = account(segment(request, 2));
      return found?.email ? Response.json({ data: [{ object: 'EmailSender', email: found.email, is_primary: true }] }) : notFound();
    } },
    { method: 'DELETE', url: api(/^\/v2\/accounts\/[^/]+$/u), respond(request) {
      const id = segment(request, 3);
      if (!account(id)) return notFound();
      deleted.add(id);
      return Response.json({ success: true });
    } },
    { method: 'GET', url: api(/^\/v2\/[^/]+\/linkedin\/company\/[^/]+$/u), respond: request => (account(segment(request, 2)) === null ? notFound()
      : Response.json({ object: 'CompanyProfile', id: company.id, name: company.name, tagline: company.tagline, description: company.description, industry: company.industry,
        profile_url: company.profileUrl, insights: { headcount: company.headcount ?? undefined }, locations: company.city === null ? [] : [{ is_headquarter: true, city: company.city }] })) },
    ...activityRoutes,
    { method: 'GET', url: api(/^\/v2\/[^/]+\/users\/[^/]+\/posts$/u), respond: request => (account(segment(request, 2)) === null ? notFound()
      : Response.json({ data: data.posts.map(post => ({ object: 'Post', share_url: post.url, text: post.text, created_at: post.createdAt, author: { display_name: post.author } })) })) },
    ...mailRoutes,
  ];
  const refused = (request: Request) => data.apiKey !== undefined && request.headers.get('x-api-key') !== data.apiKey;
  return [...apiRoutes.map(route => ({ ...route, respond: (request: Request) => (refused(request) ? failure(401, 'api/missing_authorization', 'Unauthorized') : route.respond(request)) })), ...consentRoutes];
}
