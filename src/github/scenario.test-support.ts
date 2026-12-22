import type { KitScenario } from '../kit.test-support.js';
import { githubClient, type GitHubClient, type GitHubIssue } from './github.js';

export const githubScenario: KitScenario<GitHubClient, GitHubIssue> = {
  provider: 'github', operation: 'issues',
  client: ({ apiKey, fetch }) => githubClient({ token: apiKey, fetch, minIntervalMs: 0, pageSize: 2 }),
  identify: client => client.user(),
  page: (client, { since, cursor }) => client.issues({ owner: 'octocat', repo: 'Hello-World', since, cursor }),
  id: issue => String(issue.id),
  changedAt: issue => issue.updated_at,
  since: '2026-11-03T00:00:00Z',
  retriesRateLimit: true,
};
