import { eventsIn, fakeMailboxOAuth, type FakeMailbox } from '../mailbox/fake.js';
import type { MailboxEmail, MailboxEmailAddress, MailboxEvent, MailboxEventTime } from '../mailbox/mailbox.js';
import type { OAuthClient } from '../oauth.js';
import { google } from '../catalogue/google.js';
import type { Route } from '../testing.js';

export type GoogleFakeData = {
  client: OAuthClient; redirectUri: string; signIn: (state: string) => string | null | Promise<string | null>;
  mailboxes: (address: string) => FakeMailbox | null; tokens?: Readonly<Record<string, string>>;
  granted?: (address: string) => readonly string[];
};

const GMAIL = google.http.baseUrl;
const SCOPES = google.scopes.default;
const LABELS: Record<string, string> = { inbox: 'INBOX', sent: 'SENT', drafts: 'DRAFT', trash: 'TRASH', spam: 'SPAM' };
const RESPONSES = { yes: 'accepted', no: 'declined', maybe: 'tentative', noreply: 'needsAction' } as const;
const KEPT_APART = 4096;

const googleError = (code: number, status: string, reason: string, message: string) =>
  Response.json({ error: { code, message, errors: [{ message, domain: 'global', reason }], status } }, { status: code });
const unauthorized = () => googleError(401, 'UNAUTHENTICATED', 'authError', 'Request had invalid authentication credentials.');
const notFound = () => googleError(404, 'NOT_FOUND', 'notFound', 'Requested entity was not found.');
const encoded = (text: string) => Buffer.from(text, 'utf8').toString('base64url');
const named = (person: MailboxEmailAddress) => (person.display_name ? `"${person.display_name.replace(/["\\]/gu, '\\$&')}" <${person.identifier}>` : person.identifier);

function textPart(email: MailboxEmail, field: 'body_plain' | 'body'): Record<string, unknown> {
  const type = field === 'body' ? 'text/html' : 'text/plain';
  const size = Buffer.byteLength(email[field], 'utf8');
  return { mimeType: type, filename: '', headers: [{ name: 'Content-Type', value: `${type}; charset="UTF-8"` }],
    body: size > KEPT_APART ? { size, attachmentId: field } : { size, data: encoded(email[field]) } };
}

function wireMessage(email: MailboxEmail, metadata: readonly string[] | null): Record<string, unknown> {
  const labels = [...new Set([LABELS[email.role] ?? 'INBOX', ...email.folders.filter(folder => folder.startsWith('CATEGORY_'))])];
  const headers = [{ name: 'From', value: named(email.from_attendee) }, { name: 'To', value: email.to_attendees.map(named).join(', ') },
    ...(email.cc_attendees.length ? [{ name: 'Cc', value: email.cc_attendees.map(named).join(', ') }] : []),
    { name: 'Subject', value: email.subject }, { name: 'Message-ID', value: email.message_id },
    ...(email.in_reply_to ? [{ name: 'In-Reply-To', value: email.in_reply_to.message_id }] : []),
    ...email.headers.map(h => ({ name: h.name, value: h.value }))];
  const wanted = metadata?.map(name => name.toLowerCase());
  const payload = wanted ? { mimeType: 'multipart/alternative', headers: headers.filter(h => wanted.includes(h.name.toLowerCase())) }
    : { mimeType: 'multipart/alternative', headers, parts: [textPart(email, 'body_plain'), textPart(email, 'body')] };
  return { id: email.id, threadId: email.thread_id ?? email.id, labelIds: labels, snippet: '', internalDate: String(Date.parse(email.date)), payload };
}

const wireTime = (time: MailboxEventTime) => ('date' in time ? { date: time.date } : { dateTime: time.date_time, timeZone: time.time_zone });

function wireEvent(event: MailboxEvent, owner: string): Record<string, unknown> {
  const meet = event.conference?.provider === 'google_meet' ? event.conference.url : null;
  return {
    kind: 'calendar#event', id: event.id, status: event.is_cancelled ? 'cancelled' : 'confirmed', created: event.created_at,
    updated: event.updated_at, summary: event.title, description: event.body, location: event.location, iCalUID: event.ical_uid,
    ...(event.master_event_id ? { recurringEventId: event.master_event_id } : {}), start: wireTime(event.start), end: wireTime(event.end),
    organizer: { email: event.organizer.email, displayName: event.organizer.display_name ?? undefined, ...(event.organizer.email.toLowerCase() === owner ? { self: true } : {}) },
    attendees: event.attendees.map(a => ({ email: a.email, displayName: a.display_name ?? undefined,
      ...(a.is_organizer ? { organizer: true } : {}), ...(a.email.toLowerCase() === owner ? { self: true } : {}),
      ...(a.is_resource ? { resource: true } : {}), responseStatus: RESPONSES[a.response_status] })),
    ...(meet ? { hangoutLink: meet } : {}),
    ...(event.conference && !meet ? { conferenceData: { conferenceSolution: { key: { type: 'addOn' }, name: event.conference.provider },
      entryPoints: [{ entryPointType: 'video', uri: event.conference.url }] } } : {}),
    eventType: event.event_type, transparency: event.transparency, ...(event.visibility === 'private' ? { visibility: 'private' } : {}),
  };
}

function listingFilter(q: string): ((email: MailboxEmail) => boolean) | null {
  let after = 0;
  for (const term of q.split(' ').filter(Boolean)) {
    const since = /^after:(\d+)$/u.exec(term)?.[1];
    if (since !== undefined) after = Number(since) * 1000;
    else if (term !== '-in:drafts') return null;
  }
  return email => !['drafts', 'spam', 'trash'].includes(email.role) && Date.parse(email.date) > after;
}

function page<T>(items: readonly T[], params: URLSearchParams, max: number): { items: T[]; next: string | undefined } | null {
  const [size, offset] = [Number(params.get('maxResults') ?? '100'), Number(params.get('pageToken') ?? '0')];
  if (!Number.isInteger(size) || size < 1 || size > max || !Number.isInteger(offset) || offset < 0) return null;
  return { items: items.slice(offset, offset + size), next: offset + size < items.length ? String(offset + size) : undefined };
}

export function fakeGoogle(data: GoogleFakeData): Route[] {
  const oauth = fakeMailboxOAuth({
    prefix: 'google', authorizeUrl: google.auth[0].authorizeUrl, tokenUrl: google.auth[0].tokenUrl, scopes: SCOPES,
    client: data.client, redirectUri: data.redirectUri, signIn: data.signIn, tokens: data.tokens, granted: data.granted,
    extraAuthorizeCheck: params => params.get('access_type') === 'offline', rotateRefresh: false, expiresIn: 3599,
    badAuthorize: 'Error 400: invalid_request', badClient: 'Unauthorized', badGrant: 'Bad Request',
  });
  const mailboxOf = (request: Request, scope: string): FakeMailbox | Response => {
    const held = oauth.resolve(request);
    const mailbox = held === undefined ? null : data.mailboxes(held.address);
    if (!held || !mailbox) return unauthorized();
    return held.scopes.includes(scope) ? mailbox : googleError(403, 'PERMISSION_DENIED', 'insufficientPermissions', 'Request had insufficient authentication scopes.');
  };
  const api = (base: string, path: RegExp, respond: (mailbox: FakeMailbox, url: URL, match: RegExpExecArray) => Response): Route => ({
    method: 'GET', url: url => `${url.origin}${url.pathname}`.startsWith(base) && path.test(url.pathname.slice(new URL(base).pathname.length)),
    respond(request) {
      const mailbox = mailboxOf(request, SCOPES.find(s => s.includes(base === GMAIL ? 'gmail' : 'calendar')) ?? '');
      if (mailbox instanceof Response) return mailbox;
      const url = new URL(request.url);
      const match = path.exec(url.pathname.slice(new URL(base).pathname.length));
      return match ? respond(mailbox, url, match) : notFound();
    },
  });
  const ownMessage = (mailbox: FakeMailbox, id: string) => mailbox.emails.find(email => email.id === decodeURIComponent(id));

  return [
    ...oauth.routes,
    api(GMAIL, /^\/users\/me\/profile$/u, mailbox => Response.json({ emailAddress: mailbox.address,
      messagesTotal: mailbox.emails.length, threadsTotal: new Set(mailbox.emails.map(email => email.thread_id)).size, historyId: '1' })),
    api(GMAIL, /^\/users\/me\/messages$/u, (mailbox, url) => {
      const keep = listingFilter(url.searchParams.get('q') ?? '');
      if (keep === null) return googleError(400, 'INVALID_ARGUMENT', 'invalidArgument', 'Invalid query.');
      const listed = page(mailbox.emails.filter(keep).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), url.searchParams, 500);
      if (!listed) return googleError(400, 'INVALID_ARGUMENT', 'invalidArgument', 'Invalid paging.');
      return Response.json({ ...(listed.items.length ? { messages: listed.items.map(email => ({ id: email.id, threadId: email.thread_id ?? email.id })) } : {}),
        ...(listed.next ? { nextPageToken: listed.next } : {}), resultSizeEstimate: listed.items.length });
    }),
    api(GMAIL, /^\/users\/me\/messages\/([^/]+)$/u, (mailbox, url, [, id = '']) => {
      const email = ownMessage(mailbox, id);
      return email ? Response.json(wireMessage(email, url.searchParams.get('format') === 'metadata' ? url.searchParams.getAll('metadataHeaders') : null)) : notFound();
    }),
    api(GMAIL, /^\/users\/me\/messages\/([^/]+)\/attachments\/([^/]+)$/u, (mailbox, _url, [, id = '', attachment = '']) => {
      const email = ownMessage(mailbox, id);
      const field = decodeURIComponent(attachment);
      return email && (field === 'body_plain' || field === 'body')
        ? Response.json({ attachmentId: field, size: Buffer.byteLength(email[field], 'utf8'), data: encoded(email[field]) }) : notFound();
    }),
    api(GMAIL, /^\/users\/me\/threads\/([^/]+)$/u, (mailbox, _url, [, id = '']) => {
      const messages = mailbox.emails.filter(email => (email.thread_id ?? email.id) === decodeURIComponent(id))
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
      return messages.length ? Response.json({ id: decodeURIComponent(id), historyId: '1', messages: messages.map(email => wireMessage(email, null)) }) : notFound();
    }),
    api(google.http.bases.calendar, /^\/calendars\/([^/]+)$/u, (mailbox, _url, [, id = '']) => {
      const wanted = decodeURIComponent(id);
      return wanted === 'primary' || wanted === mailbox.calendar.id
        ? Response.json({ kind: 'calendar#calendar', id: mailbox.calendar.id, summary: mailbox.calendar.name, timeZone: 'UTC' }) : notFound();
    }),
    api(google.http.bases.calendar, /^\/calendars\/([^/]+)\/events$/u, (mailbox, url, [, id = '']) => {
      const params = url.searchParams;
      if (decodeURIComponent(id) !== mailbox.calendar.id) return notFound();
      if (params.get('orderBy') === 'startTime' && params.get('singleEvents') !== 'true') {
        return googleError(400, 'INVALID_ARGUMENT', 'invalid', 'The requested ordering is not available for the particular query.');
      }
      const [start, end] = [Date.parse(params.get('timeMin') ?? ''), Date.parse(params.get('timeMax') ?? '')];
      const listed = page(eventsIn(mailbox.events, Number.isNaN(start) ? -Infinity : start, Number.isNaN(end) ? Infinity : end), params, 2500);
      if (!listed) return googleError(400, 'INVALID_ARGUMENT', 'invalid', 'Invalid paging.');
      const owner = mailbox.address.toLowerCase();
      return Response.json({ kind: 'calendar#events', items: listed.items.map(event => wireEvent(event, owner)), ...(listed.next ? { nextPageToken: listed.next } : {}) });
    }),
  ];
}
