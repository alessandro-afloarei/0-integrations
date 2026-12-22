import { expect, test } from 'vitest';
import { attioClient } from './attio/attio.js';
import { githubClient } from './github/github.js';
import { googleMailbox } from './google/google.js';
import { granolaClient } from './granola/granola.js';
import { graphMailbox } from './microsoft/microsoft.js';
import { fakeFetch } from './testing.js';
import { unipileClient } from './unipile/unipile.js';

test.each(['', '   ', '.', '..'])('adapters refuse the id %j before they send anything', async id => {
  const { fetch, calls } = fakeFetch([{ url: /./u, respond: () => Response.json({}) }]);
  const token = () => Promise.resolve('t');
  const window = { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z' };
  const unipile = unipileClient({ apiKey: 'k', fetch });
  const github = githubClient({ token: 't', fetch });
  const attempts = [
    () => unipile.company('acc', id), () => unipile.posts('acc', id, 1), () => unipile.thread('acc', id),
    () => unipile.events('acc', id, {}), () => unipile.deleteAccount(id),
    () => googleMailbox({ token, fetch }).thread(id, {}), () => googleMailbox({ token, fetch }).events(id, window),
    () => graphMailbox({ token, fetch }).events(id, window),
    () => granolaClient({ apiKey: 'k', fetch }).note(id),
    () => github.issues({ owner: id, repo: 'app' }), () => github.issues({ owner: 'lumen', repo: id }),
    () => attioClient({ apiKey: 'k', fetch }).records({ object: id }),
  ];
  for (const attempt of attempts) await expect(attempt(), String(attempt)).rejects.toThrow('id_invalid');
  expect(calls).toHaveLength(0);
});
