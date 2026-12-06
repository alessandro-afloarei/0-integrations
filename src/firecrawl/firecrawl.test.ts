import { expect, test } from 'vitest';
import { fakeFetch, sequence } from '../testing.js';
import { fakeFirecrawl } from './fake.js';
import { firecrawlClient, type FirecrawlAction } from './firecrawl.js';

const pages = [
  { url: 'https://lumen.test/', title: 'Home', markdown: '# Home', links: ['https://lumen.test/pricing'] },
  { url: 'https://lumen.test/pricing', title: 'Pricing', markdown: '# Pricing', links: ['https://lumen.test/'] },
];
const WAIT: FirecrawlAction[] = [{ type: 'wait', milliseconds: 1500 }];
const RENDER: FirecrawlAction[] = [...WAIT, { type: 'executeJavascript', script: 'listLinks()' }];

test('Firecrawl maps, scrapes with/without actions, skips actions on documents, and falls back on render failure', async () => {
  const fake = fakeFetch(fakeFirecrawl({ pages }));
  const api = firecrawlClient({ apiKey: 'fc-1', fetch: fake.fetch });
  expect(await api.map('https://lumen.test', 60)).toEqual(['https://lumen.test/', 'https://lumen.test/pricing']);
  expect(await api.scrape('https://lumen.test/pricing', RENDER))
    .toEqual({ url: 'https://lumen.test/pricing', status: 200, title: 'Pricing', markdown: '# Pricing', scriptReturns: [['https://lumen.test/']] });
  expect(await api.scrape('https://lumen.test/gone', WAIT))
    .toEqual({ url: 'https://lumen.test/gone', status: 404, title: '', markdown: '', scriptReturns: [] });

  const docFake = fakeFetch([{ url: 'https://api.firecrawl.dev/v2/scrape', respond: sequence(
    () => Response.json({ success: true, data: { markdown: '# PDF', metadata: { title: 'Doc' } } }),
    () => Response.json({ success: false, error: 'Actions failed' }, { status: 400 }),
    () => Response.json({ success: true, data: { markdown: '# Plain', metadata: { title: ['A', 'B'] } } }),
  ) }]);
  const docApi = firecrawlClient({ apiKey: 'fc-1', fetch: docFake.fetch });
  await docApi.scrape('https://x.test/file.PDF', WAIT);
  expect('actions' in (JSON.parse(docFake.calls[0]?.body ?? '{}') as object)).toBe(false);
  expect(await docApi.scrape('https://x.test/page', WAIT)).toMatchObject({ title: 'A', markdown: '# Plain' });
});
