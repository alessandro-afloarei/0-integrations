import { z } from 'zod';
import { signInWith } from '../catalogue.js';
import { ProviderHttpError } from '../errors.js';
import { createClient } from '../http.js';
import { responseJson } from '../http-response.js';
import type { Page } from '../paginate.js';
import { parseAnswer, parseEntries } from '../parse.js';
import { github } from '../catalogue/github.js';
import { datetime, orNull } from '../shapes.js';

export type GitHubUser = { id: number; login: string; name: string | null };
export type GitHubRepo = { id: number; name: string; full_name: string; owner: { login: string }; html_url: string; has_issues: boolean; archived: boolean };
export type GitHubIssue = {
  id: number; number: number; title: string; body: string | null; state: 'open' | 'closed'; state_reason: string | null;
  html_url: string; user: { login: string } | null; labels: { name: string }[]; comments: number;
  created_at: string; updated_at: string; closed_at: string | null; pull_request?: { merged_at: string | null } | undefined;
};
export type GitHubClient = {
  user(): Promise<GitHubUser>;
  repos(cursor?: string): Promise<Page<GitHubRepo>>;
  issues(query: { owner: string; repo: string; since?: string | undefined; cursor?: string | undefined }): Promise<Page<GitHubIssue>>;
};

const PAGE = /^[1-9]\d*$/u;
const userSchema = z.object({ id: z.number().int(), login: z.string(), name: z.string().nullable() });
const repoSchema = z.object({ id: z.number().int(), name: z.string(), full_name: z.string(), owner: z.object({ login: z.string() }),
  html_url: z.string(), has_issues: z.boolean(), archived: z.boolean() });
const issueSchema = z.object({
  id: z.number().int(), number: z.number().int().positive(), title: z.string(), body: orNull(z.string()), state: z.enum(['open', 'closed']),
  state_reason: orNull(z.string()), html_url: z.string(), user: z.object({ login: z.string() }).nullable(),
  labels: z.array(z.union([z.string(), z.object({ name: z.string() })])).transform(labels => labels.map(l => ({ name: typeof l === 'string' ? l : l.name }))),
  comments: z.number().int(), created_at: datetime, updated_at: datetime, closed_at: datetime.nullable(),
  pull_request: z.object({ merged_at: orNull(datetime) }).optional(),
});

function nextPage(link: string | null): string | null {
  const next = link === null ? undefined : /<([^>]+)>;\s*rel="next"/u.exec(link)?.[1];
  if (next === undefined) return null;
  let page: string | null = null;
  try { page = new URL(next).searchParams.get('page'); } catch { /* not a URL */ }
  if (page === null || !PAGE.test(page)) throw new ProviderHttpError('invalid_response', null, 'cursor_missing');
  return page;
}

export function githubClient(input: { token: string; fetch: typeof fetch; minIntervalMs?: number; pageSize?: number }): GitHubClient {
  const http = createClient(signInWith(github, 'key'), { token: input.token, fetch: input.fetch, minIntervalMs: input.minIntervalMs });
  async function paged<T>(path: string, schema: z.ZodType<T>, cursor: string | undefined, query: Record<string, string> = {}): Promise<Page<T>> {
    if (cursor !== undefined && !PAGE.test(cursor)) throw new TypeError('cursor_invalid');
    const response = await http.request(path, { query: { ...query, per_page: String(input.pageSize ?? 100), ...(cursor === undefined ? {} : { page: cursor }) } });
    return { ...parseEntries(schema, parseAnswer(z.array(z.unknown()), responseJson(github, response))), cursor: nextPage(response.headers.get('link')) };
  }
  return {
    user: async () => parseAnswer(userSchema, await http.json('/user')),
    repos: cursor => paged('/user/repos', repoSchema, cursor),
    issues: ({ owner, repo, since, cursor }) => paged(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`, issueSchema, cursor,
      { state: 'all', sort: 'created', direction: 'asc', ...(since ? { since } : {}) }),
  };
}
