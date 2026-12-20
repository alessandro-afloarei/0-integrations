import { parseUrl } from '../shapes.js';
import type { MailboxEvent } from './mailbox.js';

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
