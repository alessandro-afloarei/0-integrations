// Sign-in and tokens on a real exchange: what each sign-in writes on the wire, and what it never writes.
import { afterEach, beforeEach, expect, test } from 'vitest';
import { defineProvider, signInWith } from '0-integrations/catalogue';
import { finishConnect } from '0-integrations/connect';
import { openWorld, type World } from '../support/world.js';

const base = 'https://api.mech.test/v1';
const tokenUrl = 'https://api.mech.test/oauth/token';
let world: World;
beforeEach(async () => { world = await openWorld(); });
afterEach(() => world.close());

test("a key sign-in and a token sign-in of one entry each send only their own secret, one after the other", async () => {
  const mech = defineProvider({ id: 'mech', name: 'Mechanism', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key', send: { header: 'api-key' } }, { kind: 'token', fields: [{ name: 'clientId', title: 'Client ID' },
      { name: 'clientSecret', title: 'Client secret', secret: true }],
    request: { url: tokenUrl, body: { grant_type: 'client_credentials', client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
    http: { baseUrl: base }, identify: { request: { path: '/me' }, id: 'id' } });
  world.serve([{ url: tokenUrl, respond: () => Response.json({ access_token: 'minted', expires_in: 3600 }) },
    { url: `${base}/me`, respond: request => (request.headers.get('authorization') === 'Bearer minted' || request.headers.get('api-key') === 'pasted'
      ? Response.json({ id: 'acct' }) : Response.json({}, { status: 401 })) }]);
  await expect(finishConnect(signInWith(mech, 'token'), { secret: { clientSecret: 'shh' }, values: { clientId: 'cid' }, fetch: world.fetch }))
    .resolves.toMatchObject({ account: { id: 'acct' } });
  await expect(finishConnect(signInWith(mech, 'key'), { secret: { apiKey: 'pasted' }, fetch: world.fetch })).resolves.toMatchObject({ account: { id: 'acct' } });
  expect(world.seen.map(call => [call.method, call.url, call.headers['content-type'], call.body, call.headers.authorization, call.headers['api-key']])).toEqual([
    ['POST', tokenUrl, 'application/x-www-form-urlencoded;charset=UTF-8', 'grant_type=client_credentials&client_id=cid&client_secret=shh', undefined, undefined],
    ['GET', `${base}/me`, undefined, '', 'Bearer minted', undefined],
    ['GET', `${base}/me`, undefined, '', undefined, 'pasted']]);
  const wire = JSON.stringify(world.seen);
  expect([wire.split('shh').length - 1, wire.split('pasted').length - 1]).toEqual([1, 1]);
});
