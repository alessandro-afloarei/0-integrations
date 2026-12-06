import { z } from 'zod';
import { createClient } from '../http.js';
import type { Page } from '../paginate.js';
import { nextCursor } from '../paging.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { fathom } from '../catalogue/fathom.js';
import { datetime, orNull } from '../shapes.js';

export type FathomUser = { name: string; email: string; team: string | null };
export type FathomInvitee = { name: string | null; email: string | null; is_external: boolean };
export type FathomMeeting = {
  recording_id: number; title: string; meeting_title: string | null; url: string; share_url: string; meeting_url: string | null;
  created_at: string; scheduled_start_time: string | null; scheduled_end_time: string | null;
  recording_start_time: string; recording_end_time: string; calendar_invitees: FathomInvitee[]; recorded_by: FathomUser;
};
export type FathomTranscriptItem = { speaker: { display_name: string; matched_calendar_invitee_email: string | null }; text: string; timestamp: string };
export type FathomClient = {
  meetings(query: { createdAfter?: string | undefined; recordedBy?: string | undefined; cursor?: string | undefined }): Promise<Page<FathomMeeting>>;
  transcript(recordingId: number): Promise<FathomTranscriptItem[]>;
};

const userSchema = z.object({ name: z.string(), email: z.string(), team: z.string().nullable() });
const meetingSchema = z.object({
  recording_id: z.number().int().positive(), title: z.string(), meeting_title: z.string().nullable(),
  url: z.string(), share_url: z.string(), meeting_url: orNull(z.string()),
  created_at: datetime, scheduled_start_time: z.string().nullable(), scheduled_end_time: z.string().nullable(),
  recording_start_time: datetime, recording_end_time: datetime,
  calendar_invitees: z.array(z.object({ name: z.string().nullable(), email: z.string().nullable(), is_external: z.boolean() })),
  recorded_by: userSchema,
});
const transcriptItemSchema = z.object({
  speaker: z.object({ display_name: z.string(), matched_calendar_invitee_email: z.string().nullable() }),
  text: z.string(), timestamp: z.string().regex(/^\d{2,}:\d{2}:\d{2}$/u),
});
const listSchema = z.object({ items: z.array(z.unknown()), next_cursor: z.string().nullable() });
const transcriptSchema = z.object({ transcript: z.array(transcriptItemSchema).nullable().transform(items => items ?? []) });

export function fathomClient(input: { apiKey: string; fetch: typeof fetch; minIntervalMs?: number }): FathomClient {
  const http = createClient(fathom, { token: input.apiKey, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  return {
    async meetings({ createdAfter, recordedBy, cursor }) {
      const query: Record<string, string> = { ...(createdAfter ? { created_after: createdAfter } : {}),
        ...(recordedBy ? { 'recorded_by[]': recordedBy } : {}), ...(cursor ? { cursor } : {}) };
      const page = parseAnswer(listSchema, await http.json('/meetings', { query }));
      return { ...parseEntries(meetingSchema, page.items, entry => ('recording_id' in entry ? entry.recording_id : null)), cursor: nextCursor(fathom.paging.cursor, page) };
    },
    transcript: async recordingId => parseAnswer(transcriptSchema, await http.json(`/recordings/${String(recordingId)}/transcript`)).transcript,
  };
}
