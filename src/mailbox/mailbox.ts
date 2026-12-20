import type { Page } from '../paginate.js';
import { parseUrl } from '../shapes.js';

export type MailboxEmailAddress = { display_name: string; identifier: string };
export type MailboxEmail = {
  id: string; account_id: string; thread_id: string | null; message_id: string; provider_id: string;
  date: string; role: string; folders: string[]; subject: string; body_plain: string; body: string;
  from_attendee: MailboxEmailAddress; to_attendees: MailboxEmailAddress[]; cc_attendees: MailboxEmailAddress[];
  in_reply_to: { message_id: string } | null; headers: { name: string; value: string }[];
};
export type MailboxCalendar = { id: string; name: string; is_primary: boolean; is_owned_by_user: boolean };
export type MailboxEventTime = { date_time: string; time_zone: string } | { date: string };
export type MailboxEvent = {
  id: string; ical_uid: string | null; master_event_id: string | null; calendar_id: string;
  created_at: string; updated_at: string; title: string; body: string; location: string;
  is_cancelled: boolean; is_all_day: boolean; start: MailboxEventTime; end: MailboxEventTime;
  attendees: { email: string; display_name: string | null; is_organizer: boolean; is_resource: boolean; response_status: 'yes' | 'no' | 'maybe' | 'noreply' }[];
  organizer: { email: string; display_name: string | null };
  conference: { provider: string; url: string | null } | null;
  event_type: string; transparency: string; visibility: 'public' | 'private';
};
export type MailboxReader = {
  identify(): Promise<{ email: string }>;
  messages(query: { after?: string | undefined; cursor?: string | undefined; limit?: number | undefined }): Promise<Page<MailboxEmail>>;
  thread(threadId: string, query: { cursor?: string | undefined; limit?: number | undefined }): Promise<Page<MailboxEmail>>;
  primaryCalendar(): Promise<MailboxCalendar | null>;
  events(calendarId: string, query: { start: string; end: string; cursor?: string | undefined; limit?: number | undefined }): Promise<Page<MailboxEvent>>;
};

const KEPT_HEADERS = new Set(['list-unsubscribe', 'list-id', 'auto-submitted', 'precedence', 'references']);

export const keptHeaders = (headers: readonly { name: string; value: string }[]) => headers
  .map(h => ({ name: h.name.toLowerCase(), value: h.value }))
  .filter(h => KEPT_HEADERS.has(h.name))
  .map(h => (h.name === 'list-unsubscribe' ? { ...h, value: '' } : h));

const onDomain = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

export function conferenceOf(url: string | null, fallback?: string | null, known?: string, includeMeet = false): MailboxEvent['conference'] {
  if (url === null) return null;
  const host = parseUrl(url)?.hostname.toLowerCase() ?? '';
  const provider = known
    ?? (includeMeet && host === 'meet.google.com' ? 'google_meet'
      : onDomain(host, 'teams.microsoft.com') ? 'teams'
      : onDomain(host, 'zoom.us') ? 'zoom'
      : fallback ?? 'unknown');
  return { provider, url };
}

export const headerValue = (headers: readonly { name: string; value: string }[], name: string) => {
  const wanted = name.toLowerCase();
  return headers.find(h => h.name.toLowerCase() === wanted)?.value ?? null;
};

export const decodeWords = (value: string) =>
  value.replace(/=\?([\w-]{1,40})\?([BQbq])\?([^?\s]{0,1000})\?=(?:\s+(?==\?))?/gu, (word, charset: string, encoding: string, text: string) => {
    try {
      const bytes = encoding.toUpperCase() === 'B' ? Buffer.from(text, 'base64')
        : Buffer.from(text.replace(/_/gu, ' ').replace(/=([0-9A-Fa-f]{2})/gu, (_m, hex: string) => String.fromCharCode(Number.parseInt(hex, 16))), 'latin1');
      return new TextDecoder(charset, { fatal: true }).decode(bytes);
    } catch { return word; }
  });

export function parseAddressList(value: string): MailboxEmailAddress[] {
  const parts: string[] = [];
  let current = '', quoted = false, angle = false, comment = 0;
  for (let i = 0; i < value.length; i++) {
    const ch = value.charAt(i);
    if (comment > 0) { if (ch === '\\') i++; else if (ch === '(') comment++; else if (ch === ')') comment--; continue; }
    if (ch === '(' && !quoted) { comment = 1; continue; }
    if (ch === '\\' && quoted) { current += ch + value.charAt(++i); continue; }
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === '<') angle = true;
    else if (!quoted && ch === '>') angle = false;
    if (!quoted && !angle && (ch === ',' || ch === ';')) { parts.push(current); current = ''; continue; }
    if (!quoted && !angle && ch === ':') { current = ''; continue; }
    current += ch;
  }
  parts.push(current);
  return parts.flatMap(part => {
    const angled = /^(.*)<([^<>\s]+@[^<>\s]+)>\s*$/su.exec(part.trim());
    const display = (angled?.[1] ?? '').trim().replace(/^"(.*)"$/su, '$1').replace(/\\(.)/gu, '$1');
    const address = angled?.[2] ?? (/^[^\s<>",;:]+@[^\s<>",;:]+$/u.test(part.trim()) ? part.trim() : null);
    return address === null ? [] : [{ display_name: decodeWords(display).trim(), identifier: address }];
  });
}
