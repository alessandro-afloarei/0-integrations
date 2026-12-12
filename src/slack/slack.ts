import { slack } from '../catalogue/slack.js';
import { client, type Client } from '../client.js';

export type SlackChannel = { id: string; name: string; isPrivate: boolean };
export type SlackMessage = { channel: string; text: string; blocks?: readonly Record<string, unknown>[]; unfurl_links?: boolean; unfurl_media?: boolean };
export type SlackClient = {
  postMessage(message: SlackMessage): Promise<{ ts: string }>;
  channels(): Promise<{ items: SlackChannel[]; skipped: (string | null)[]; channelsCut: boolean }>;
};

export function slackClient(input: Client<typeof slack> | { token: string; fetch: typeof fetch }): SlackClient {
  const api = 'walk' in input ? input : client(slack, { ...input, values: { domain: 'slack.com' } });
  return {
    postMessage: ({ blocks, ...message }) => api.chat.postMessage({ ...message, ...blocks && { blocks: [...blocks] } }),
    async channels() {
      const channels: SlackChannel[] = [], skipped: (string | null)[] = [];
      let channelsCut = false, count = 0;
      for await (const page of api.walk('conversations.list', { types: 'public_channel,private_channel', exclude_archived: true, limit: 200 })) {
        channels.push(...page.records.map(c => ({ id: c.id, name: c.name, isPrivate: c.is_private === true })));
        skipped.push(...page.skipped);
        if (++count === 5) { channelsCut = !page.done; break; }
      }
      return { items: channels.sort((a, b) => a.name.localeCompare(b.name)), skipped, channelsCut };
    },
  };
}
