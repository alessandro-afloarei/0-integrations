import { createHash } from 'node:crypto';
import { eventsIn, fakeMailboxOAuth, type FakeMailbox } from '../mailbox/fake.js';
import type { MailboxEmail, MailboxEvent, MailboxEventTime } from '../mailbox/mailbox.js';
import type { OAuthClient } from '../oauth.js';
import { microsoft } from '../catalogue/microsoft.js';
import type { Route } from '../testing.js';

export type MicrosoftFakeData = {
  client: OAuthClient; redirectUri: string; signIn: (state: string) => string | null | Promise<string | null>;
  mailboxes: (address: string) => FakeMailbox | null; tokens?: Readonly<Record<string, string>>;
};

const GRAPH = microsoft.http.baseUrl;
const FOLDERS = { sentitems: 'sent', deleteditems: 'trash', junkemail: 'spam', inbox: 'inbox', drafts: 'drafts' } as const;
const RESPONSES = { yes: 'accepted', no: 'declined', maybe: 'tentativelyAccepted', noreply: 'none' } as const;

const graphError = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });
const unauthorized = () => graphError(401, 'InvalidAuthenticationToken', 'Access token validation failure.');
const notFound = () => graphError(404, 'ErrorItemNotFound', 'The specified object was not found in the store.');
const escapeHtml = (value: string) => value.replace(/[&<>"]/gu, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char] ?? char);
export const userId = (address: string) => createHash('sha256').update(address.toLowerCase()).digest('hex')
  .slice(0, 32).replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/u, '$1-$2-$3-$4-$5');

function graphTime(time: MailboxEventTime, utcOffsetMinutes: number) {
  const instant = 'date' in time ? Date.parse(`${time.date}T00:00:00Z`) - utcOffsetMinutes * 60_000 : Date.parse(time.date_time);
  return { dateTime: new Date(instant).toISOString().replace(/\.(\d{3})Z$/u, (_m, ms: string) => `.${ms}0000`), timeZone: 'UTC' };
}
const recipient = (person: { display_name: string; identifier: string }) => ({ emailAddress: { name: person.display_name, address: person.identifier } });

function wireMessage(email: MailboxEmail, select: ReadonlySet<string>): Record<string, unknown> {
  const folder = Object.entries(FOLDERS).find(([, role]) => role === email.role)?.[0] ?? 'inbox';
  const role = FOLDERS[folder as keyof typeof FOLDERS];
  const headers = [...email.headers.map(h => ({ name: h.name, value: h.value })),
    ...(email.in_reply_to ? [{ name: 'In-Reply-To', value: email.in_reply_to.message_id }] : [])];
  const all: Record<string, unknown> = {
    id: email.id, conversationId: email.thread_id, internetMessageId: email.message_id, receivedDateTime: email.date,
    subject: email.subject, isDraft: role === 'drafts', parentFolderId: `folder-${folder}`, from: recipient(email.from_attendee),
    toRecipients: email.to_attendees.map(recipient), ccRecipients: email.cc_attendees.map(recipient),
    body: { contentType: 'html', content: email.body || email.body_plain.split('\n').map(line => `<div>${escapeHtml(line)}</div>`).join('') },
    internetMessageHeaders: headers,
  };
  return Object.fromEntries(Object.entries(all).filter(([key]) => key === 'id' || select.has(key)));
}

function wireEvent(event: MailboxEvent, owner: string, utcOffsetMinutes: number): Record<string, unknown> {
  const mine = event.attendees.find(a => a.email.toLowerCase() === owner);
  const organizer = event.organizer.email.toLowerCase() === owner;
  return {
    id: event.id, iCalUId: event.ical_uid, seriesMasterId: event.master_event_id, createdDateTime: event.created_at,
    lastModifiedDateTime: event.updated_at, subject: event.title, body: { contentType: 'html', content: event.body },
    location: { displayName: event.location }, isCancelled: event.is_cancelled, isAllDay: event.is_all_day,
    start: graphTime(event.start, utcOffsetMinutes), end: graphTime(event.end, utcOffsetMinutes), type: event.event_type,
    showAs: event.transparency === 'transparent' ? 'free' : 'busy',
    attendees: event.attendees.filter(a => a !== mine).map(a => ({ type: a.is_resource ? 'resource' : 'required',
      status: { response: a.is_organizer ? 'organizer' : RESPONSES[a.response_status] },
      emailAddress: { name: a.display_name ?? '', address: a.email } })),
    organizer: { emailAddress: { name: event.organizer.display_name ?? '', address: event.organizer.email } },
    responseStatus: { response: organizer ? 'organizer' : RESPONSES[mine?.response_status ?? 'noreply'] },
    onlineMeeting: event.conference?.url ? { joinUrl: event.conference.url } : null,
    onlineMeetingProvider: event.conference?.provider === 'teams' ? 'teamsForBusiness' : 'unknown',
    sensitivity: event.visibility === 'private' ? 'private' : 'normal',
  };
}

function graphPage(url: URL, items: readonly unknown[]): Response {
  const [top, skip] = [Number(url.searchParams.get('$top') ?? '10'), Number(url.searchParams.get('$skip') ?? '0')];
  if (!Number.isInteger(top) || top < 1 || top > 1000 || !Number.isInteger(skip) || skip < 0) return graphError(400, 'BadRequest', 'Invalid $top or $skip.');
  const next = new URL(url);
  next.searchParams.set('$skip', String(skip + top));
  return Response.json({ value: items.slice(skip, skip + top), ...(skip + top < items.length ? { '@odata.nextLink': next.href } : {}) });
}

function messageFilter(url: URL): ((email: MailboxEmail) => boolean) | Response {
  const filter = url.searchParams.get('$filter') ?? '';
  const orderby = url.searchParams.get('$orderby');
  const after = /^receivedDateTime ge (\S+) and isDraft eq false$/u.exec(filter);
  const conversation = /^conversationId eq '((?:[^']|'')*)' and isDraft eq false$/u.exec(filter);
  if (orderby !== null && (orderby !== 'receivedDateTime desc' || !after)) return graphError(400, 'InefficientFilter', 'The restriction or sort order is too complex for this operation.');
  const since = after?.[1];
  if (since !== undefined && !Number.isNaN(Date.parse(since))) return email => email.role !== 'drafts' && Date.parse(email.date) >= Date.parse(since);
  const thread = conversation?.[1]?.replaceAll("''", "'");
  return thread !== undefined ? email => email.role !== 'drafts' && email.thread_id === thread : graphError(400, 'BadRequest', 'Unsupported $filter.');
}

export function fakeMicrosoft(data: MicrosoftFakeData): Route[] {
  const oauth = fakeMailboxOAuth({
    prefix: 'ms', authorizeUrl: microsoft.auth[0].authorizeUrl, tokenUrl: microsoft.auth[0].tokenUrl, scopes: microsoft.scopes.default,
    client: data.client, redirectUri: data.redirectUri, signIn: data.signIn, tokens: data.tokens,
    rotateRefresh: true, expiresIn: 3600, extExpiresIn: 3600,
    badAuthorize: 'AADSTS50011: The request is not valid for the application.',
    badClient: 'AADSTS7000215: Invalid client secret provided.',
    badGrant: 'AADSTS70000: The provided grant is invalid.',
  });
  const graph = (path: RegExp, respond: (mailbox: FakeMailbox, url: URL, match: RegExpExecArray) => Response): Route => ({
    method: 'GET', url: url => url.origin === new URL(GRAPH).origin && path.test(url.pathname),
    respond(request) {
      const held = oauth.resolve(request);
      const mailbox = held === undefined ? null : data.mailboxes(held.address);
      if (!mailbox) return unauthorized();
      const url = new URL(request.url);
      const match = path.exec(url.pathname);
      return match ? respond(mailbox, url, match) : notFound();
    },
  });

  return [
    ...oauth.routes,
    graph(/^\/v1\.0\/me$/u, mailbox => Response.json({ id: userId(mailbox.address), mail: mailbox.address, userPrincipalName: mailbox.address, displayName: mailbox.name })),
    graph(/^\/v1\.0\/me\/mailFolders\/(\w+)$/u, (_m, _u, [, name = '']) => (name in FOLDERS ? Response.json({ id: `folder-${name}` }) : notFound())),
    graph(/^\/v1\.0\/me\/messages$/u, (mailbox, url) => {
      const keep = messageFilter(url);
      if (keep instanceof Response) return keep;
      const select = new Set((url.searchParams.get('$select') ?? '').split(','));
      return graphPage(url, mailbox.emails.filter(keep).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map(email => wireMessage(email, select)));
    }),
    graph(/^\/v1\.0\/me\/calendar$/u, mailbox => Response.json(mailbox.calendar)),
    graph(/^\/v1\.0\/me\/calendars\/([^/]+)\/calendarView$/u, (mailbox, url, [, id = '']) => {
      const [start, end] = [Date.parse(url.searchParams.get('startDateTime') ?? ''), Date.parse(url.searchParams.get('endDateTime') ?? '')];
      if (decodeURIComponent(id) !== mailbox.calendar.id) return notFound();
      if (Number.isNaN(start) || Number.isNaN(end)) return graphError(400, 'ErrorInvalidParameter', 'startDateTime and endDateTime are required.');
      if (/createdDateTime|lastModifiedDateTime/u.test(url.searchParams.get('$select') ?? '')) {
        return graphError(400, 'RequestBroker--ParseUri', "Could not find a property named 'createdDateTime' on type 'Microsoft.OutlookServices.Event'.");
      }
      const owner = mailbox.address.toLowerCase();
      return graphPage(url, eventsIn(mailbox.events, start, end).map(event => wireEvent(event, owner, mailbox.utcOffsetMinutes ?? 0)));
    }),
  ];
}
