import { z } from 'zod';
import { isRecord } from '../rules.js';
import { FirefliesTranscriptError } from './errors.js';

export type FirefliesTranscript = {
  id: string; title: string; date: number; duration: number; participants: string[];
  meeting_link?: string | null | undefined; calendar_id?: string | null | undefined; cal_id?: string | null | undefined;
  is_live?: boolean | null | undefined; summary_status?: string | null | undefined;
  speakers: { id: number; name: string }[];
  sentences: { speaker_id: string; speaker_name: string; text: string; start_time: string }[];
};
export const UNTITLED = 'Untitled call';

const MAX_START_TIME_SECONDS = 604_800;
const START_TIME = /^(0|[1-9][0-9]{0,8})(?:\.([0-9]{1,12}))?$/u;
const EMAIL_LOCAL = /^[A-Za-z0-9._%+-]{1,64}$/u;
const EMAIL_DOMAIN_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/u;
const singleLine = (value: unknown): string => typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
const idKey = (value: unknown): string => typeof value === 'number' || typeof value === 'string' ? String(value) : '';

function isEmail(value: string): boolean {
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@')) return false;
  const labels = value.slice(at + 1).split('.');
  return EMAIL_LOCAL.test(value.slice(0, at)) && labels.length >= 2 && labels.every(label => EMAIL_DOMAIN_LABEL.test(label));
}

function isStartTime(value: string): boolean {
  const match = START_TIME.exec(value);
  if (!match) return false;
  const whole = Number(match[1]);
  if (whole > MAX_START_TIME_SECONDS || (whole === MAX_START_TIME_SECONDS && /[1-9]/u.test(match[2] ?? ''))) return false;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= MAX_START_TIME_SECONDS;
}

function liveStart(value: unknown): string {
  if (typeof value === 'string' && isStartTime(value)) return value;
  const seconds = typeof value === 'number' || typeof value === 'string' ? Number(value) : Number.NaN;
  const decimal = Number.isFinite(seconds) && seconds >= 0 ? seconds.toFixed(3) : '0';
  return isStartTime(decimal) ? decimal : '0';
}

function liveLines(raw: Record<string, unknown>): { speakers: { id: number; name: string }[]; sentences: FirefliesTranscript['sentences'] } {
  const listNames = new Map<string, string>();
  for (const s of Array.isArray(raw.speakers) ? raw.speakers : []) {
    if (isRecord(s) && idKey(s.id) && singleLine(s.name)) listNames.set(idKey(s.id), singleLine(s.name));
  }
  const speakers: { id: number; name: string }[] = [];
  const ids = new Map<string, number>();
  let reserved = 9_999;
  const speakerId = (key: string, name: string): number => {
    const known = ids.get(`${key}\u0000${name}`);
    if (known !== undefined) return known;
    let id = /^[0-9]{1,4}$/u.test(key) && !speakers.some(s => s.id === Number(key)) ? Number(key) : null;
    while (id === null) { if (!speakers.some(s => s.id === reserved)) id = reserved; reserved -= 1; }
    ids.set(`${key}\u0000${name}`, id);
    speakers.push({ id, name });
    return id;
  };
  const sentences = (Array.isArray(raw.sentences) ? raw.sentences : []).flatMap(line => {
    if (!isRecord(line) || typeof line.text !== 'string' || !line.text.trim()) return [];
    const key = idKey(line.speaker_id);
    const name = singleLine(line.speaker_name) || listNames.get(key) || (/^[\w.+-]{1,40}$/u.test(key) ? `Speaker ${key}` : 'Speaker');
    return [{ speaker_id: String(speakerId(key, name)), speaker_name: name, text: line.text, start_time: liveStart(line.start_time) }];
  });
  return { speakers, sentences };
}

const transcriptSchema = z.object({
  id: z.string(), title: z.string(), date: z.number(), duration: z.number(), participants: z.array(z.string()),
  meeting_link: z.string().nullable().optional(), calendar_id: z.string().nullable().optional(),
  cal_id: z.string().nullable().optional(), is_live: z.boolean().nullable().optional(), summary_status: z.string().nullable().optional(),
  speakers: z.array(z.object({ id: z.number(), name: z.string() })),
  sentences: z.array(z.object({ speaker_id: z.string(), speaker_name: z.string(), text: z.string(), start_time: z.string() })),
});

export function normalizeTranscript(raw: Record<string, unknown>): FirefliesTranscript {
  const meetingInfo = z.object({ summary_status: z.string().nullable().optional() }).nullable().optional().safeParse(raw.meeting_info);
  const summaryStatus = meetingInfo.success ? meetingInfo.data?.summary_status : undefined;
  const participants = new Set((Array.isArray(raw.participants) ? raw.participants : [])
    .flatMap(v => typeof v === 'string' ? v.split(',').map(e => e.trim()) : []).filter(isEmail));
  const input = {
    id: raw.id, title: singleLine(raw.title) || UNTITLED,
    date: typeof raw.date === 'number' ? Math.trunc(raw.date) : raw.date, duration: raw.duration,
    participants: [...participants].sort(),
    ...Object.fromEntries(['meeting_link', 'calendar_id', 'cal_id', 'is_live'].filter(k => raw[k] !== undefined).map(k => [k, raw[k]])),
    ...(summaryStatus === undefined ? {} : { summary_status: summaryStatus }),
    ...liveLines(raw),
  };
  const parsed = transcriptSchema.safeParse(input);
  if (!parsed.success) throw new FirefliesTranscriptError(parsed.error.issues[0]?.path.map(String).join('.') ?? 'transcript');
  return parsed.data;
}
