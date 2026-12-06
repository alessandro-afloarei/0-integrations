import { z } from 'zod';
import { createClient } from '../http.js';
import { nextCursor, walk } from '../paging.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { slack } from '../catalogue/slack.js';

export type SlackChannel = { id: string; name: string; isPrivate: boolean };
export type SlackMessage = { channel: string; text: string; blocks?: readonly Record<string, unknown>[]; unfurl_links?: boolean; unfurl_media?: boolean };
export type SlackClient = {
  postMessage(message: SlackMessage): Promise<{ ts: string }>;
  channels(): Promise<{ items: SlackChannel[]; skipped: (string | null)[]; channelsCut: boolean }>;
};

const postedSchema = z.object({ ts: z.string() });
const channelSchema = z.object({ id: z.string(), name: z.string(), is_private: z.boolean().optional() });
const channelsSchema = z.object({ channels: z.array(z.unknown()) });
const values = { domain: 'slack.com' };

export function slackClient(input: { token: string; fetch: typeof fetch }): SlackClient {
  const http = createClient(slack, { token: input.token, fetch: input.fetch, values });
  return {
    postMessage: async message => parseAnswer(postedSchema, await http.json('/chat.postMessage', { method: 'POST', json: message,
      headers: { 'Content-Type': 'application/json; charset=utf-8' } })),
    async channels() {
      const channels: SlackChannel[] = [], skipped: (string | null)[] = [];
      let channelsCut = false, count = 0;
      for await (const body of walk(http, slack.paging.cursor, '/conversations.list', { query: { types: 'public_channel,private_channel', exclude_archived: 'true', limit: '200' } })) {
        const page = parseEntries(channelSchema, parseAnswer(channelsSchema, body).channels);
        channels.push(...page.items.map(c => ({ id: c.id, name: c.name, isPrivate: c.is_private === true })));
        skipped.push(...page.skipped);
        if (++count === 5) { channelsCut = nextCursor(slack.paging.cursor, body) !== null; break; }
      }
      return { items: channels.sort((a, b) => a.name.localeCompare(b.name)), skipped, channelsCut };
    },
  };
}
