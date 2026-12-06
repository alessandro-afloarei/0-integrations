import { z } from 'zod';
import { client } from '../client.js';
import type { Page } from '../paginate.js';
import { nextCursor } from '../paging.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { notion } from '../catalogue/notion.js';
import { datetime } from '../shapes.js';

export type NotionBot = { id: string; workspace_id: string | null; workspace_name: string | null };
export type NotionPage = { id: string; url: string; created_time: string; last_edited_time: string; in_trash: boolean; title: string };
export type NotionClient = {
  bot(): Promise<NotionBot>;
  pages(query: { editedAfter?: string | undefined; cursor?: string | undefined }): Promise<Page<NotionPage>>;
  text(pageId: string): Promise<{ markdown: string; cut: boolean }>;
};

const id = z.string().min(1).max(200);
const botSchema = z.object({ id, type: z.literal('bot'), bot: z.object({ workspace_id: z.string().optional(), workspace_name: z.string().nullable().optional() }) });
const titleSchema = z.object({ type: z.literal('title'), title: z.array(z.object({ plain_text: z.string() })) });
const titleOf = (properties: Record<string, unknown>): string => {
  for (const property of Object.values(properties)) {
    const parsed = titleSchema.safeParse(property);
    if (parsed.success) return parsed.data.title.map(text => text.plain_text).join('');
  }
  return '';
};
const pageSchema = z.object({ object: z.literal('page'), id, url: z.string(), created_time: datetime, last_edited_time: datetime,
  in_trash: z.boolean(), properties: z.record(z.string(), z.unknown()) })
  .transform(({ properties, ...page }): NotionPage => ({ id: page.id, url: page.url, created_time: page.created_time,
    last_edited_time: page.last_edited_time, in_trash: page.in_trash, title: titleOf(properties) }));
const listSchema = z.object({ results: z.array(z.unknown()), has_more: z.boolean(), next_cursor: z.string().nullable() });

export function notionClient(input: { apiKey: string; fetch: typeof fetch; minIntervalMs?: number; pageSize?: number }): NotionClient {
  const api = client(notion, { token: input.apiKey, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  return {
    async bot() {
      const { id: botId, bot } = parseAnswer(botSchema, await api.json('/users/me'));
      return { id: botId, workspace_id: bot.workspace_id ?? null, workspace_name: bot.workspace_name ?? null };
    },
    async pages({ editedAfter, cursor }) {
      const since = editedAfter === undefined ? null : Math.floor(Date.parse(editedAfter) / 60_000) * 60_000;
      if (Number.isNaN(since)) throw new TypeError('date_invalid');
      const answer = parseAnswer(listSchema, await api.json('/search', { method: 'POST', idempotent: true, query: { filter_properties: 'title' },
        json: { filter: { property: 'object', value: 'page' }, sort: { timestamp: 'last_edited_time', direction: 'descending' },
          page_size: input.pageSize ?? 100, ...(cursor ? { start_cursor: cursor } : {}) } }));
      const { items, skipped } = parseEntries(pageSchema, answer.results);
      const older = since === null ? -1 : items.findIndex(page => Date.parse(page.last_edited_time) < since);
      return older >= 0 ? { items: items.slice(0, older), skipped, cursor: null } : { items, skipped, cursor: nextCursor(notion.paging.cursor, answer) };
    },
    async text(pageId) {
      const { markdown, truncated } = await api.pages.markdown({ pageId });
      return { markdown, cut: truncated };
    },
  };
}
