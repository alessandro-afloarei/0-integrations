import { afterEach, beforeEach, expect, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { gitlab } from '0-integrations/catalogue/gitlab';
import { linear } from '0-integrations/catalogue/linear';
import { slack } from '0-integrations/catalogue/slack';
import { zoominfo } from '0-integrations/catalogue/zoominfo';
import { fakeDelivery, fakeProvider, kitValues } from '0-integrations/testing';
import { browse, GOOD_KEY, openApp } from './support/derive.js';
import { openWorld, type World } from './support/world.js';

let world: World;
const apps: { close(): Promise<void> }[] = [];
beforeEach(async () => { world = await openWorld(); });
afterEach(async () => { await Promise.all([world.close(), ...apps.splice(0).map(app => app.close())]); });
const open = async (...args: Parameters<typeof openApp> extends [World, ...infer R] ? R : never) => {
  const app = await openApp(world, ...args);
  apps.push(app);
  return app;
};
const asked = (part: string) => world.seen.filter(call => call.url.includes(part) || call.body.includes(part)).length;

test('Linear over OAuth 2: connect through the authorize redirect, a call that refreshes first, then revoke', async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY, expiresIn: 30 }));
  const app = await open([linear]);
  const connected = await browse(world.fetch, `${app.url}/connect/linear`);
  expect(connected.status).toBe(201);
  const { connection, account } = await connected.json() as { connection: string; account: { id: string } };
  expect(account.id).toBe('kit-account');
  const sealed = await app.config.secrets.read(connection);
  expect(JSON.stringify(sealed)).not.toContain(GOOD_KEY);
  const teams = await app.send('POST', `/connections/${connection}/calls/teams.list`, {});
  expect([teams.status, (await teams.json() as unknown[]).length]).toEqual([200, 2]);
  // 30 seconds is inside the 15-minute margin: the call refreshed first, and the store moved on.
  expect(asked('grant_type=refresh_token')).toBe(1);
  expect((await app.config.secrets.read(connection))?.version).toBe(2);
  expect((await app.send('DELETE', `/connections/${connection}`)).status).toBe(204);
  expect(world.seen.filter(call => call.url === 'https://api.linear.app/oauth/revoke')).toHaveLength(1);
  expect((await app.send('POST', `/connections/${connection}/calls/teams.list`, {})).status).toBe(404);
});

test('a callback with another state, or from a browser without its cookie, is 400 and sends nothing to the token URL', async () => {
  world.serve(fakeProvider(linear, { key: GOOD_KEY }));
  const app = await open([linear]);
  const start = await fetch(`${app.url}/connect/linear`, { redirect: 'manual' });
  const consent = await world.fetch(start.headers.get('location') ?? '', { redirect: 'manual' });
  const back = new URL(consent.headers.get('location') ?? '');
  const cookie = start.headers.get('set-cookie')?.split(';')[0] ?? '';
  expect((await fetch(back)).status).toBe(400);
  const other = new URL(back);
  other.searchParams.set('state', 'kit-other-state');
  expect((await fetch(other, { headers: { cookie } })).status).toBe(400);
  expect(asked('grant_type=authorization_code')).toBe(0);
  expect((await fetch(back, { headers: { cookie } })).status).toBe(201);
});

test('an OAuth 2 connect goes to the host its client was registered on, never one the browser names', async () => {
  const oauth = signInWith(gitlab, 'oauth2');
  world.serve(fakeProvider(oauth, { key: GOOD_KEY, values: kitValues(oauth) }));
  const app = await open([oauth]);
  expect((await browse(world.fetch, `${app.url}/connect/gitlab?host=attacker.kit.test`)).status).toBe(201);
  expect(world.seen.filter(call => new URL(call.url).hostname === 'attacker.kit.test')).toEqual([]);
});

test("Linear's key: connect with the key, a call", async () => {
  const key = signInWith(linear, 'key');
  world.serve(fakeProvider(key, { key: GOOD_KEY }));
  const app = await open([key]);
  const connected = await app.send('POST', '/connect/linear', { secret: GOOD_KEY });
  const { connection } = await connected.json() as { connection: string };
  expect(connected.status).toBe(201);
  expect((await app.send('POST', `/connections/${connection}/calls/issues.get`, { id: 'kit-1' })).status).toBe(200);
  expect((await app.send('POST', '/connect/linear', { secret: 'kit-bad-key' })).status).toBe(401);
});

test('ZoomInfo, a token entry: connect, a call, and a new token once the one held is near its end', async () => {
  const values = kitValues(zoominfo);
  world.serve(fakeProvider(zoominfo, { key: GOOD_KEY, values, expiresIn: 30 }));
  const app = await open([zoominfo]);
  const { connection } = await (await app.send('POST', '/connect/zoominfo', { secret: GOOD_KEY, values })).json() as { connection: string };
  const search = { data: { type: 'CompanySearch', attributes: {} } };
  expect((await app.send('POST', `/connections/${connection}/calls/companies.search`, search)).status).toBe(200);
  const tokens = asked('/oauth/v1/token');
  expect((await app.send('POST', `/connections/${connection}/calls/companies.search`, search)).status).toBe(200);
  expect(asked('/oauth/v1/token')).toBe(tokens + 1);
});

test("Slack's webhook: a signed delivery is taken, a tampered one refused, and the challenge answered", async () => {
  const url = 'http://127.0.0.1/webhooks/slack';
  const { secret } = fakeDelivery(slack.webhook, { url });
  const app = await open([slack], { slack: secret });
  const post = async (challenge?: true, tamper = false) => {
    const { request } = fakeDelivery(slack.webhook, { url: `${app.url}/webhooks/slack`, body: { type: 'event_callback' }, ...(challenge ? { challenge } : {}) });
    const body = await request.text();
    return fetch(request.url, { method: 'POST', headers: request.headers, body: tamper ? body.replace('event', 'Event') : body });
  };
  expect([(await post()).status, (await post(undefined, true)).status]).toEqual([200, 401]);
  expect(await (await post(true)).json()).toEqual({ challenge: 'kit-challenge' });
  const large = await fetch(`${app.url}/webhooks/slack`, { method: 'POST', body: 'x'.repeat(1024 * 1024 + 1) });
  expect(large.status).toBe(413);
});
