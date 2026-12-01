import { createHash } from 'node:crypto';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import type { Account } from './account.js';
import { defineProvider, signInWith, type Entry, type Field, type SignIn } from './catalogue.js';
import { aircall } from './catalogue/aircall.js';
import { apollo } from './catalogue/apollo.js';
import { attio as attioEntry } from './catalogue/attio.js';
import { acuity } from './catalogue/acuity.js';
import { github } from './catalogue/github.js';
import { kit } from './catalogue/kit.js';
import { gitlab } from './catalogue/gitlab.js';
import { google } from './catalogue/google.js';
import { intercom } from './catalogue/intercom.js';
import { jira } from './catalogue/jira.js';
import { mattermost } from './catalogue/mattermost.js';
import { metabase } from './catalogue/metabase.js';
import { outline } from './catalogue/outline.js';
import { paypal } from './catalogue/paypal.js';
import { quickbooks } from './catalogue/quickbooks.js';
import { slack } from './catalogue/slack.js';
import { zendesk } from './catalogue/zendesk.js';
import { zoom } from './catalogue/zoom.js';
import { client as apiClient } from './client.js';
import { finishConnect, startConnect, type Connected, type ConnectStart } from './connect.js';
import { ProviderHttpError } from './errors.js';
import { fakeGoogle } from './google/fake.js';
import * as guard from './guard.js';
import { filledBase } from './http.js';
import { authorizeUrl as consentUrl, exchangeCode, refreshGrant, revokeGrant, tokenSource } from './oauth.js';
import { hubspot } from './catalogue/hubspot.js';
import { fakeSlack } from './slack/fake.js';
import { fakeFetch, fakeProvider, kitValues, type Route } from './testing.js';

const callback = 'https://app.test/api/integrations/slack/callback';
const start = { clientId: 'client', redirectUri: callback, state: 'state' };
const client = { clientId: 'client', clientSecret: 'secret' };
const data = { redirectUri: callback, team: { id: 'T1', name: 'Acme' }, botUserId: 'U1', channels: [] };
const tokenUrl = 'https://slack.com/api/oauth.v2.access';
const revokeUrl = 'https://slack.com/api/auth.revoke';
async function authorize(http: ReturnType<typeof fakeFetch>): Promise<string> {
  const response = await http.fetch((await startConnect(slack, start)).url);
  const code = new URL(response.headers.get('location') ?? '').searchParams.get('code');
  if (!code) throw new Error('expected_code');
  http.calls.length = 0;
  return code;
}
const { authorizeUrl, tokenUrl: slackTokenUrl, scopeSeparator, tokenTypes, failed } = slack.auth[0];
/** Slack with PKCE on: no `pkce` key. */
const pkceSlack = defineProvider({ ...slack, auth: [{ kind: 'oauth2', authorizeUrl, tokenUrl: slackTokenUrl, scopeSeparator, tokenTypes, failed }] });
/** Slack whose re-consent may hand back a live connection's grant. */
const reusingSlack = defineProvider({ ...slack, auth: [{ ...slack.auth[0], reusesGrant: true }] });
/** Aircall as an entry whose fields are not known in the types: the runtime checks its input. */
const looseAircall: Entry = aircall;
const attio = signInWith(attioEntry, 'key');
/** A token answer whose team has no id: identify refuses it. */
const noTeam = { ...data, team: { id: '', name: 'Acme' } };
afterEach(() => vi.useRealTimers());

describe('connect', () => {
  it('builds the existing Slack authorization URL byte for byte', async () => {
    expect(await startConnect(slack, start)).toEqual({ kind: 'redirect',
      url: 'https://slack.com/oauth/v2/authorize?client_id=client&scope=chat%3Awrite%2Cchat%3Awrite.public%2Cchannels%3Aread%2Cgroups%3Aread&redirect_uri=https%3A%2F%2Fapp.test%2Fapi%2Fintegrations%2Fslack%2Fcallback&state=state', values: { domain: 'slack.com' } });
  });

  it('finishes Slack from its entry: the grant, the team, the bot user', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-01T00:00:00Z'));
    const http = fakeFetch(fakeSlack(data));
    const code = await authorize(http);
    const result = await finishConnect(slack, { client, code, redirectUri: callback, fetch: http.fetch, onRevokeFailed: vi.fn() });
    expect(result).toEqual({ secret: { accessToken: 'xoxe.xoxb-fixture-1793491200000', refreshToken: 'xoxe-1-fixture-1793491200000',
      expiresAt: '2026-11-01T12:00:00.000Z' }, values: { domain: 'slack.com', botUserId: 'U1' }, account: { id: 'T1', name: 'Acme' } });
    const team: string = result.account.id; // typed: no null check for an entry whose identify names an id
    expect(team).toBe('T1');
    expect(Object.fromEntries(new URLSearchParams(http.calls[0]?.body))).toEqual({ client_id: 'client', client_secret: 'secret',
      grant_type: 'authorization_code', code, redirect_uri: callback });
    expect(http.calls[0]?.headers.authorization).toBeUndefined();
  });

  it('rejects a refused grant before identity', async () => {
    // Slack's own identity needs no request; this one asks `auth.test`, so an identify would show in the calls.
    const asking = defineProvider({ ...slack, identify: { request: { path: '/auth.test' }, id: 'team_id' } });
    const http = fakeFetch(fakeSlack(data));
    // Slack's `ok: false` is a refused exchange, `rejected`; its own code (`invalid_code`) is none of RFC 6749's, so no detail.
    await expect(finishConnect(asking, { client, code: 'fixture-denied', redirectUri: callback, fetch: http.fetch, onRevokeFailed: vi.fn() }))
      .rejects.toEqual(new ProviderHttpError('rejected', 200, null));
    expect(http.calls.map(call => call.url)).toEqual([tokenUrl]);
  });

  it('fake consent keeps the redirect URI and state identical at both ends', async () => {
    const http = fakeFetch(fakeSlack(data));
    const response = await http.fetch((await startConnect(slack, start)).url);
    expect(response.status).toBe(302);
    const location = new URL(response.headers.get('location') ?? '');
    expect(location.origin + location.pathname).toBe(callback);
    expect(location.searchParams.get('state')).toBe('state');
    expect(location.searchParams.get('code')).toMatch(/^fixture-code/u);
  });

  it('supports PKCE without owning state', async () => {
    const begun = await startConnect(pkceSlack, start);
    if (!begun.codeVerifier) throw new Error('expected_pkce');
    const params = new URL(begun.url).searchParams;
    expect(params.get('state')).toBe('state');
    expect(params.get('code_challenge')).toBe(createHash('sha256').update(begun.codeVerifier).digest('base64url'));
    expect(params.get('code_challenge_method')).toBe('S256');
    const http = fakeFetch(fakeSlack(data));
    await finishConnect(pkceSlack, { client, code: await authorize(http),
      redirectUri: callback, codeVerifier: begun.codeVerifier, fetch: http.fetch, onRevokeFailed: vi.fn() });
    expect(new URLSearchParams(http.calls[0]?.body).get('code_verifier')).toBe(begun.codeVerifier);
  });

  it("connects an app's copy of a catalogue entry whose sign-in says `pkce: false`: no challenge, no verifier", async () => {
    const noPkce = defineProvider({ ...intercom, auth: [{ ...intercom.auth[0], pkce: false }, intercom.auth[1]] });
    const begun = await startConnect(noPkce, start);
    expect(begun.codeVerifier).toBeUndefined();
    expect(new URL(begun.url).searchParams.has('code_challenge')).toBe(false);
    const http = fakeFetch(fakeProvider(noPkce, { key: 'k', client, values: kitValues(noPkce) }));
    await http.fetch(begun.url);
    await expect(finishConnect(noPkce, { client, code: 'kit-code', redirectUri: callback, fetch: http.fetch, onRevokeFailed: vi.fn() }))
      .resolves.toMatchObject({ secret: { accessToken: 'k' } });
    expect(new URLSearchParams(http.calls[1]?.body).has('code_verifier')).toBe(false);
  });

  it("returns a key entry's fields and verifies a refused key", async () => {
    const http = fakeFetch([{ url: 'https://api.attio.com/v2/self', respond: request => (request.headers.get('authorization') === 'Bearer valid'
      ? Response.json({ active: true, workspace_id: 'w1', workspace_name: 'Account' }) : Response.json({}, { status: 401 })) }]);
    expect(await startConnect(attio)).toEqual({ kind: 'form', fields: [{ name: 'apiKey', title: 'API key', secret: true }] });
    expect(await finishConnect(attio, { secret: { apiKey: 'valid' }, fetch: http.fetch }))
      .toEqual({ secret: { apiKey: 'valid' }, values: {}, account: { id: 'w1', name: 'Account' } });
    await expect(finishConnect(attio, { secret: { apiKey: 'bad' }, fetch: http.fetch })).rejects.toMatchObject({ code: 'rejected' });
  });

  it('reads the secret once: identify is sent the very value returned in secret', async () => {
    const http = fakeFetch([{ url: 'https://api.attio.com/v2/self', respond: () => Response.json({ workspace_id: 'w1', workspace_name: 'Account' }) }]);
    let reads = 0;
    const secret = { get apiKey() { reads += 1; return `k${String(reads)}`; } };
    const result = await finishConnect(attio, { secret, fetch: http.fetch });
    expect(reads).toBe(1);
    expect(result.secret).toEqual({ apiKey: 'k1' });
    expect(http.calls.map(call => call.headers.authorization)).toEqual(['Bearer k1']);
  });

  it("reads OAuth 2's id from the token answer and the key's from identify's answer, the absent path skipped", async () => {
    const both = defineProvider({ id: 'k', name: 'K', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://k.test/authorize', tokenUrl: 'https://k.test/token', pkce: false }, { kind: 'key' }],
      scopes: { default: [] }, http: { baseUrl: 'https://api.k.test' }, identify: { request: { path: '/me' }, id: ['tokenAnswer.hub_id', 'portalId'] } });
    const key = fakeFetch(fakeProvider(signInWith(both, 'key'), { key: 'k', account: { portalId: 7 } }));
    expect((await finishConnect(signInWith(both, 'key'), { secret: { apiKey: 'k' }, fetch: key.fetch })).account).toEqual({ id: '7', name: '7' });
    expect(key.calls.map(call => call.url)).toEqual(['https://api.k.test/me']);
    const oauth = fakeFetch([{ method: 'POST', url: 'https://k.test/token', respond: () => Response.json({ access_token: 'a', token_type: 'bearer', hub_id: 9 }) }]);
    expect((await finishConnect(both, { client, code: 'c', redirectUri: callback, fetch: oauth.fetch, onRevokeFailed: vi.fn() })).account)
      .toEqual({ id: '9', name: '9' });
    expect(oauth.calls.map(call => call.url)).toEqual(['https://k.test/token']);
  });

  it("keeps a key entry's plain values and builds its credential from them", async () => {
    const http = fakeFetch([{ url: 'https://api.aircall.io/v1/company', respond: () => Response.json({ company: { name: 'Lumen' } }) }]);
    expect(await finishConnect(aircall, { secret: { apiToken: 'token' }, values: { apiId: '12' }, fetch: http.fetch }))
      .toEqual({ secret: { apiToken: 'token' }, values: { apiId: '12' }, account: { id: '12', name: 'Lumen' } });
    expect(http.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('12:token').toString('base64')}`);
  });

  it.each([{}, { apiToken: '' }, { apiToken: '  ' }, { apiId: 'token' }])('refuses a key entry without its secret (%j) before anything is sent', async secret => {
    const http = fakeFetch([]);
    await expect(finishConnect(looseAircall, { secret, values: { apiId: '12', apiToken: 'token' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('connect_field_required: apiToken'));
    expect(http.calls).toHaveLength(0);
  });

  it("refuses an app's key entry that declares no secret field, before anything is sent", async () => {
    const plain = defineProvider({ id: 'plain', name: 'Plain', fields: [{ name: 'region', title: 'Region' }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.plain.test' }, identify: { request: { path: '/me' }, id: 'id' } });
    const http = fakeFetch([]);
    expect(await startConnect(plain)).toEqual({ kind: 'form', fields: [{ name: 'region', title: 'Region' }] });
    await expect(finishConnect(plain, { secret: {}, values: { region: 'eu' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('connect_secret_field_missing: plain'));
    // The entry's fault is named before the caller's missing input.
    const loose: Entry = plain;
    await expect(finishConnect(loose, { secret: {}, fetch: http.fetch })).rejects.toThrow(new TypeError('connect_secret_field_missing: plain'));
    expect(http.calls).toHaveLength(0);
  });

  it('keeps and sends only the fields the entry declares, each in its own record', async () => {
    const http = fakeFetch([{ url: 'https://api.aircall.io/v1/company', respond: () => Response.json({ company: { name: 'Lumen' } }) }]);
    const form = { apiId: '12', apiToken: 'plain-copy' };
    // A value no field or `save` key names is refused, unsent.
    await expect(finishConnect(looseAircall, { secret: { apiToken: 'token' }, values: { ...form, note: 'extra' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('value_undeclared: aircall note'));
    const result = await finishConnect(looseAircall, { secret: { apiToken: 'token', apiId: 'secret-copy', other: 'extra' }, values: form, fetch: http.fetch });
    expect(result).toEqual({ secret: { apiToken: 'token' }, values: { apiId: '12' }, account: { id: '12', name: 'Lumen' } });
    expect(http.calls).toHaveLength(1);
    expect(JSON.stringify(http.calls)).not.toMatch(/extra|plain-copy|secret-copy/u);
    expect(http.calls[0]?.headers.authorization).toBe(`Basic ${Buffer.from('12:token').toString('base64')}`);
  });

  it.each([undefined, {}, { apiId: '' }, { apiId: ' ' }])('refuses a key entry without a plain field (%j) before anything is sent', async values => {
    const http = fakeFetch([]);
    await expect(finishConnect(looseAircall, { secret: { apiToken: 'token' }, ...(values ? { values } : {}), fetch: http.fetch }))
      .rejects.toThrow(new TypeError('connect_field_required: apiId'));
    expect(http.calls).toHaveLength(0);
  });
});

describe('field defaults and choices', () => {
  const me = (host: string) => ({ url: `https://${host}/me`, respond: (request: Request) => (request.headers.get('authorization') === 'Bearer tok'
    ? Response.json({ type: 'admin', app: { id_code: 'abc123', name: 'Workspace' } }) : Response.json({}, { status: 401 })) });
  const http = () => fakeFetch(['api.intercom.io', 'api.eu.intercom.io', 'api.au.intercom.io'].map(me));

  // An inherited `apiHost` is no value given: only own properties are read.
  it.each([undefined, { apiHost: '' }, { apiHost: '  ' }, Object.create({ apiHost: 'api.evil.test' }) as { apiHost: string }])(
    'a plain field left out or blank (%j) takes its default, which the values hold', async values => {
    const fake = http();
    const result = await finishConnect(signInWith(intercom, 'key'), { secret: { accessToken: 'tok' }, ...(values === undefined ? {} : { values }), fetch: fake.fetch });
    expect(result).toEqual({ secret: { accessToken: 'tok' }, values: { apiHost: 'api.intercom.io' }, account: { id: 'abc123', name: 'Workspace' } });
    expect(fake.calls.map(call => call.url)).toEqual(['https://api.intercom.io/me']);
  });

  it('an optional field left out or blank is kept blank, a given one as given, and the form carries `optional`', async () => {
    const tenancy = defineProvider({ id: 'tenancy', name: 'Tenancy', fields: [{ name: 'apiKey', title: 'Key', secret: true },
      { name: 'orgId', title: 'Organization', optional: true }], auth: [{ kind: 'key' }],
    http: { baseUrl: 'https://api.tenancy.test', headers: { 'x-org-id': '{orgId}' } }, identify: { request: { path: '/me' } } });
    const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({}) }]);
    const kept = await Promise.all([{}, { orgId: ' ' }, { orgId: 'org-1' }].map(async values => (await finishConnect(tenancy, { secret: { apiKey: 'k' }, values, fetch: fake.fetch })).values));
    expect(kept).toEqual([{ orgId: '' }, { orgId: '' }, { orgId: 'org-1' }]);
    expect(await startConnect(tenancy)).toEqual({ kind: 'form', fields: tenancy.fields });
    expect(tenancy.fields[1]).toMatchObject({ optional: true });
  });

  it('an own getter is a value given: a getter-backed region connects to its host', async () => {
    const fake = http();
    const values = { get apiHost() { return 'api.eu.intercom.io'; } };
    const result = await finishConnect(signInWith(intercom, 'key'), { secret: { accessToken: 'tok' }, values, fetch: fake.fetch });
    expect(result.values).toEqual({ apiHost: 'api.eu.intercom.io' });
    expect(fake.calls.map(call => call.url)).toEqual(['https://api.eu.intercom.io/me']);
  });

  it.each(signInWith(intercom, 'key').fields[0].choices)('a value among the choices (%s) is used and passes the host pattern', async apiHost => {
    const fake = http();
    const { values } = await finishConnect(signInWith(intercom, 'key'), { secret: { accessToken: 'tok' }, values: { apiHost }, fetch: fake.fetch });
    expect(values.apiHost).toBe(apiHost);
    expect(fake.calls.map(call => call.url)).toEqual([`https://${apiHost}/me`]);
  });

  it.each([5, null, {}])('a value that is not a string (%j) is refused, never replaced by the default', async apiHost => {
    const fake = http();
    await expect(finishConnect(signInWith(intercom, 'key'), { secret: { accessToken: 'tok' }, values: { apiHost } as never, fetch: fake.fetch }))
      .rejects.toThrow(new TypeError('connect_field_invalid: apiHost'));
    expect(fake.calls).toHaveLength(0);
  });

  it.each(['api.evil.test', 'API.EU.INTERCOM.IO', 'api.intercom.io/x'])('a value not among the choices (%s) is refused before anything is sent', async apiHost => {
    const fake = http();
    await expect(finishConnect(signInWith(intercom, 'key'), { secret: { accessToken: 'tok' }, values: { apiHost }, fetch: fake.fetch }))
      .rejects.toThrow(new TypeError('connect_field_invalid: apiHost'));
    expect(fake.calls).toHaveLength(0);
  });
});

describe("Intercom's OAuth 2: the authorize host chosen per region, the token URL and the base fixed", () => {
  const appHosts = intercom.fields[0].choices;
  const answers = () => fakeFetch([
    { url: 'https://api.intercom.io/auth/eagle/token', respond: () => Response.json({ access_token: 'tok', token_type: 'bearer' }) },
    { url: 'https://api.intercom.io/me', respond: () => Response.json({ type: 'admin', app: { id_code: 'abc123', name: 'Workspace' } }) }]);

  it.each(appHosts)('consents on %s, then exchanges and identifies on api.intercom.io, keeping the region', async appHost => {
    const begun = await startConnect(intercom, { ...start, values: { appHost } });
    const url = new URL(begun.url);
    expect(`${url.origin}${url.pathname}`).toBe(`https://${appHost}/oauth`);
    expect(url.searchParams.get('client_id')).toBe('client');
    const http = answers();
    const connected = await finishConnect(intercom, { client, code: 'code', redirectUri: callback, codeVerifier: begun.codeVerifier,
      values: begun.values, fetch: http.fetch, onRevokeFailed: vi.fn() });
    expect(connected.values).toEqual({ appHost });
    expect(http.calls.map(call => call.url)).toEqual(['https://api.intercom.io/auth/eagle/token', 'https://api.intercom.io/me']);
  });

  it('starts on the US host when no region is given, and returns it in `values`', async () => {
    const begun = await startConnect(intercom, start);
    expect(new URL(begun.url).host).toBe('app.intercom.com');
    expect(begun.values).toEqual({ appHost: 'app.intercom.com' });
  });

  it.each(['evil.test', 'app.eu.intercom.com.evil.test', '127.0.0.1', '2130706433', 'api.eu.intercom.io', 'APP.EU.INTERCOM.COM'])(
    'a region of %s is connect_field_invalid at the start and the finish, before the authorize URL or the exchange', async appHost => {
      const http = answers();
      let reads = 0;
      const counted = { clientId: 'client', get clientSecret() { reads++; return 'secret'; } };
      await expect(startConnect(intercom, { ...start, values: { appHost } })).rejects.toThrow(new TypeError('connect_field_invalid: appHost'));
      await expect(finishConnect(intercom, { client: counted, code: 'code', redirectUri: callback, codeVerifier: 'v'.repeat(43), values: { appHost },
        fetch: http.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(new TypeError('connect_field_invalid: appHost'));
      expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
    });

  it.each(['evil.test', 'app.eu.intercom.com.evil.test', '127.0.0.1', '2130706433', 'api.eu.intercom.io', 'APP.EU.INTERCOM.COM'])(
    'a stored region of %s is base_host_refused at the authorize URL and a refresh, before the client secret is read or anything is sent', async appHost => {
      const http = answers();
      let reads = 0;
      const counted = { clientId: 'client', get clientSecret() { reads++; return 'secret'; } };
      expect(() => consentUrl(intercom, { clientId: 'c', redirectUri: callback, scopes: [], state: 's', codeChallenge: 'c', values: { appHost } }))
        .toThrow(new TypeError('base_host_refused: intercom'));
      await expect(refreshGrant(intercom, counted, 'r', { values: { appHost }, fetch: http.fetch })).rejects.toThrow(new TypeError('base_host_refused: intercom'));
      expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
    });

  it('a refresh kept without `appHost` is template_missing before anything is sent; with it, it posts to the fixed token URL', async () => {
    const http = answers();
    await expect(refreshGrant(intercom, client, 'r', { values: {} as never, fetch: http.fetch })).rejects.toThrow(new TypeError('template_missing: intercom {appHost}'));
    expect(http.calls).toHaveLength(0);
    await refreshGrant(intercom, client, 'r', { values: { appHost: 'app.au.intercom.com' }, fetch: http.fetch });
    expect(http.calls.map(call => call.url)).toEqual(['https://api.intercom.io/auth/eagle/token']);
  });

  it("a call reads no region: the base is fixed, so every call goes to api.intercom.io", async () => {
    const http = answers();
    await apiClient(intercom, { token: 'tok', values: { appHost: 'app.eu.intercom.com' }, fetch: http.fetch }).request('/me');
    expect(http.calls.map(call => call.url)).toEqual(['https://api.intercom.io/me']);
  });

  it("a value kept from the other sign-in is value_undeclared: the key's `apiHost` on OAuth 2, OAuth 2's `appHost` on the key", async () => {
    const http = answers();
    expect(() => apiClient(intercom, { token: 'tok', values: { appHost: 'app.intercom.com', apiHost: 'api.eu.intercom.io' }, fetch: http.fetch }))
      .toThrow(new TypeError('value_undeclared: intercom apiHost'));
    expect(() => apiClient(signInWith(intercom, 'key'), { token: 'tok', values: { apiHost: 'api.intercom.io', appHost: 'app.intercom.com' }, fetch: http.fetch }))
      .toThrow(new TypeError('value_undeclared: intercom appHost'));
    await expect(refreshGrant(intercom, client, 'r', { values: { apiHost: 'api.eu.intercom.io' } as never, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('value_undeclared: intercom apiHost'));
    expect(http.calls).toHaveLength(0);
  });

  it("a stored key region differing only in case is base_host_refused on a call, before the token is read; before, it was sent", async () => {
    const http = answers();
    const token = vi.fn<() => Promise<string>>().mockResolvedValue('tok');
    await expect(apiClient(signInWith(intercom, 'key'), { token, values: { apiHost: 'API.EU.INTERCOM.IO' }, fetch: http.fetch }).request('/me'))
      .rejects.toThrow(new TypeError('base_host_refused: intercom'));
    expect({ reads: token.mock.calls.length, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
  });
});

describe('a token entry', () => {
  const basic = (pair: string) => `Basic ${Buffer.from(pair).toString('base64')}`;
  const zoomInput = { secret: { clientSecret: 'zoom-secret' }, values: { accountId: 'acc', clientId: 'cid' } };
  const metabaseInput = (host: string) => ({ secret: { password: 'p' }, values: { host, username: 'u@example.com' } });
  const session = (answer: unknown = { id: 's' }) => fakeFetch([
    { url: 'https://metabase.example.test/api/session', respond: () => Response.json(answer) },
    { url: 'https://metabase.example.test/api/user/current', respond: () => Response.json({ email: 'u@example.com' }) }]);

  it('Zoom starts as a form and finishes with one token request: the secret fields, the plain ones, the account entered', async () => {
    expect(await startConnect(zoom)).toEqual({ kind: 'form', fields: zoom.fields });
    const fake = fakeFetch([{ url: 'https://zoom.us/oauth/token', respond: () => Response.json({ access_token: 'at', expires_in: 3600 }) }]);
    expect(await finishConnect(zoom, { ...zoomInput, fetch: fake.fetch })).toEqual({ secret: { clientSecret: 'zoom-secret' },
      values: { accountId: 'acc', clientId: 'cid' }, account: { id: 'acc', name: 'acc' } });
    expect(fake.calls.map(call => call.url)).toEqual(['https://zoom.us/oauth/token']);
    expect(fake.calls[0]?.headers.authorization).toBe(basic('cid:zoom-secret'));
  });

  it('reads each field once and own values only: the token request is sent the very secret returned', async () => {
    const fake = fakeFetch([{ url: 'https://zoom.us/oauth/token', respond: () => Response.json({ access_token: 'at' }) }]);
    let reads = 0;
    const secret = { get clientSecret() { reads += 1; return `s${String(reads)}`; } };
    const values = Object.assign(Object.create({ accountId: 'inherited' }) as Record<string, string>, { accountId: 'acc', clientId: 'cid' });
    const result = await finishConnect(zoom, { secret, values, fetch: fake.fetch });
    expect(reads).toBe(1);
    expect(result.secret).toEqual({ clientSecret: 's1' });
    expect(fake.calls[0]?.headers.authorization).toBe(basic('cid:s1'));
    // An inherited value is none: PayPal's apiHost then takes its default.
    const inherited = Object.create({ apiHost: 'evil.test' }) as Record<string, string>;
    const paypalFake = fakeFetch([{ url: /https:/, respond: () => Response.json({ access_token: 'at', app_id: 'APP-1' }) }]);
    await finishConnect(paypal, { secret: { clientSecret: 's' }, values: Object.assign(inherited, { clientId: 'cid' }), fetch: paypalFake.fetch });
    expect(paypalFake.calls.map(call => call.url)).toEqual(['https://api-m.paypal.com/v1/oauth2/token']);
  });

  it('a refused token request is the refused credential', async () => {
    const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ error: 'invalid_client' }, { status: 401 }) }]);
    await expect(finishConnect(zoom, { ...zoomInput, fetch: fake.fetch })).rejects.toMatchObject({ code: 'rejected', detail: 'invalid_client' });
    expect(fake.calls).toHaveLength(1);
  });

  it.each([[undefined, 'api-m.paypal.com'], ['api-m.sandbox.paypal.com', 'api-m.sandbox.paypal.com']])(
    'PayPal with apiHost %j posts to %s, and the account is the app the answer names', async (apiHost, host) => {
      const fake = fakeFetch([{ url: /https:/, respond: () => Response.json({ scope: 'x', access_token: 'at', token_type: 'Bearer',
        app_id: 'APP-80W284485P519543T', expires_in: 31668, nonce: 'n' }) }]);
      const values = { clientId: 'cid', ...(apiHost === undefined ? {} : { apiHost }) };
      expect(await finishConnect(paypal, { secret: { clientSecret: 'pp-secret' }, values, fetch: fake.fetch })).toEqual({
        secret: { clientSecret: 'pp-secret' }, values: { apiHost: host, clientId: 'cid' },
        account: { id: 'APP-80W284485P519543T', name: 'APP-80W284485P519543T' } });
      expect(fake.calls.map(call => [call.method, call.url, call.body])).toEqual([['POST', `https://${host}/v1/oauth2/token`, 'grant_type=client_credentials']]);
      expect(fake.calls[0]?.headers.authorization).toBe(basic('cid:pp-secret'));
    });

  it('PayPal with a host not among its choices is connect_field_invalid, before anything is sent', async () => {
    const fake = fakeFetch([]);
    await expect(finishConnect(paypal, { secret: { clientSecret: 's' }, values: { apiHost: 'evil.test', clientId: 'cid' }, fetch: fake.fetch }))
      .rejects.toThrow(new TypeError('connect_field_invalid: apiHost'));
    expect(fake.calls).toHaveLength(0);
  });

  it('Metabase signs in with JSON at /api/session; the account is the email; calls carry the session, which the result never holds', async () => {
    const fake = session();
    const result = await finishConnect(metabase, { ...metabaseInput('metabase.example.test'), fetch: fake.fetch });
    expect(result).toEqual({ secret: { password: 'p' }, values: { host: 'metabase.example.test', username: 'u@example.com' },
      account: { id: 'u@example.com', name: 'u@example.com' } });
    expect(fake.calls.map(call => [call.method, call.url, call.headers['content-type']]))
      .toEqual([['POST', 'https://metabase.example.test/api/session', 'application/json']]);
    expect(JSON.parse(fake.calls[0]?.body ?? '') as unknown).toEqual({ username: 'u@example.com', password: 'p' });
    const token = tokenSource(metabase, { secret: result.secret, values: result.values, fetch: fake.fetch });
    expect(await apiClient(metabase, { token, values: result.values, fetch: fake.fetch }).json('/user/current')).toEqual({ email: 'u@example.com' });
    expect(fake.calls.at(-1)?.headers['x-metabase-session']).toBe('s');
    expect(fake.calls.at(-1)?.headers.authorization).toBeUndefined();
  });

  it("a token answer's keys the entry does not name never reach the result", async () => {
    const result = await finishConnect(metabase, { ...metabaseInput('metabase.example.test'), fetch: session({ id: 's', extra: 'x' }).fetch });
    expect(result).toEqual({ secret: { password: 'p' }, values: { host: 'metabase.example.test', username: 'u@example.com' },
      account: { id: 'u@example.com', name: 'u@example.com' } });
  });

  it("an entry that names the token's own key never gets the token back: not in values, not as the account", async () => {
    const zoomFake = fakeFetch([{ url: /https:/, respond: () => Response.json({ access_token: 'live-token', expires_in: 3600 }) }]);
    const saving = defineProvider({ ...zoom, id: 'saving', save: { t: 'tokenAnswer.access_token' } });
    const saved = await finishConnect(saving, { ...zoomInput, fetch: zoomFake.fetch });
    expect(saved.values).toEqual({ accountId: 'acc', clientId: 'cid' });
    expect(JSON.stringify(saved)).not.toContain('live-token');
    // Metabase's token path is `id`: an identify reading it finds nothing, so no account is made of the session.
    const naming = defineProvider({ ...metabase, id: 'naming', identify: { id: 'tokenAnswer.id' } });
    await expect(finishConnect(naming, { ...metabaseInput('metabase.example.test'), fetch: session().fetch }))
      .rejects.toEqual(new ProviderHttpError('invalid_response', 200, 'missing_fields'));
  });

  it('Metabase on an address with an app fetch is address_blocked: the fetch never called, the password never sent', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    await expect(finishConnect(metabase, { ...metabaseInput('127.0.0.1'), fetch }))
      .rejects.toEqual(new ProviderHttpError('request_failed', null, 'address_blocked'));
    expect(fetch).not.toHaveBeenCalled();
  });

  it('Metabase with no fetch signs in through guardedFetch, which refuses a loopback name at once', async () => {
    const guarded = vi.spyOn(guard, 'guardedFetch');
    try {
      await expect(finishConnect(metabase, metabaseInput('localhost')))
        .rejects.toEqual(new ProviderHttpError('request_failed', null, 'address_blocked'));
      expect(guarded.mock.calls.map(([input]) => (input instanceof Request ? input.url : input.toString()))).toEqual(['https://localhost/api/session']);
    } finally { guarded.mockRestore(); }
  });

  it('a host that is no host name is base_value_invalid, before anything is sent', async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    await expect(finishConnect(metabase, { ...metabaseInput('x/..'), fetch })).rejects.toThrow(new TypeError('base_value_invalid: metabase {host}'));
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('connect types', () => {
  const oauth = (fetch: typeof globalThis.fetch, code: string) => ({ client, code, redirectUri: callback, fetch, onRevokeFailed: vi.fn() });
  const attioFetch = fakeFetch([{ url: 'https://api.attio.com/v2/self', respond: () => Response.json({ workspace_id: 'w1', workspace_name: 'Account' }) }]).fetch;

  it('finishes either kind through a widened entry, or a union an app picks by id, with no cast', async () => {
    const pick = (id: string): typeof hubspot | typeof attio => (id === 'attio' ? attio : hubspot);
    const widened: Entry = slack;
    const http = fakeFetch(fakeSlack(data));
    expect((await finishConnect(widened, oauth(http.fetch, await authorize(http)))).account).toEqual({ id: 'T1', name: 'Acme' });
    expect((await finishConnect(pick('attio'), { secret: { apiKey: 'k' }, fetch: attioFetch })).account).toEqual({ id: 'w1', name: 'Account' });
    // Either input type-checks for both: the runtime refuses a mismatch (`oauth_options_required`, `connect_field_required`).
    for (const input of [oauth(http.fetch, 'code'), { secret: { apiKey: 'k' }, fetch: attioFetch }]) {
      expectTypeOf(input).toExtend<Parameters<typeof finishConnect<Entry>>[1]>();
      expectTypeOf(input).toExtend<Parameters<typeof finishConnect<typeof hubspot | typeof attio>>[1]>();
    }
    const widenedStart = await startConnect(widened, start);
    expectTypeOf(widenedStart).toEqualTypeOf<ConnectStart>();
    expectTypeOf(await startConnect(slack, start)).toHaveProperty('url').toEqualTypeOf<string>();
  });

  it('types each result from its entry', () => {
    expectTypeOf<Connected<typeof apollo>['account']>().toEqualTypeOf<Account | null>();
    expectTypeOf<Connected<typeof slack>['account']>().toEqualTypeOf<Account>();
    expectTypeOf<Connected<typeof attio>['secret']>().toEqualTypeOf<Readonly<Record<'apiKey', string>>>();
    expectTypeOf<Connected<typeof aircall>['values']['apiId']>().toEqualTypeOf<string>();
    expectTypeOf<Connected<typeof slack>['values']['botUserId']>().toEqualTypeOf<unknown>();
    // @ts-expect-error -- a misspelt name is no key of Slack's values
    expectTypeOf<Connected<typeof slack>['values']['botUserID']>().toBeUnknown();
    expectTypeOf<Connected['values']>().toEqualTypeOf<Readonly<Record<string, unknown>>>();
    // A union of entries is a union of results, until the caller narrows.
    expectTypeOf<Connected<typeof aircall | typeof attio>>().toEqualTypeOf<Connected<typeof aircall> | Connected<typeof attio>>();
  });

  it("types a key entry's finish from its fields", () => {
    type AircallFinish = Parameters<typeof finishConnect<typeof aircall>>[1];
    const fetch = attioFetch;
    expectTypeOf({ secret: { apiToken: 't' }, values: { apiId: '1' }, fetch }).toExtend<AircallFinish>();
    expectTypeOf({ secret: { apiKey: 'k' }, values: { apiId: '1' }, fetch }).not.toExtend<AircallFinish>();
    expectTypeOf({ secret: { apiToken: 't' }, fetch }).not.toExtend<AircallFinish>();
    type AttioFinish = Parameters<typeof finishConnect<typeof attio>>[1];
    expectTypeOf({ secret: { apiKey: 'k' }, fetch }).toExtend<AttioFinish>();
    // @ts-expect-error -- Attio has no plain field, so there are no values to pass
    expectTypeOf({ secret: { apiKey: 'k' }, values: 'plain', fetch }).toExtend<AttioFinish>();
    // The field names decide, not the id: names typed `readonly Field[]` take any record, known names are required.
    type Unnamed = Omit<typeof attio, 'fields'> & { fields: readonly Field[] };
    expectTypeOf({ secret: { apiKey: 'k' }, fetch }).toExtend<Parameters<typeof finishConnect<Unnamed>>[1]>();
    type WideAircall = Omit<typeof aircall, 'id'> & { id: string };
    expectTypeOf({ secret: { apiToken: 't' }, fetch }).not.toExtend<Parameters<typeof finishConnect<WideAircall>>[1]>();
    // A union of key entries takes either member's own secret, not both.
    type EitherFinish = Parameters<typeof finishConnect<typeof attio | SignIn<typeof hubspot, 'key'>>>[1];
    expectTypeOf({ secret: { apiKey: 'k' }, fetch }).toExtend<EitherFinish>();
    expectTypeOf({ secret: { accessToken: 't' }, fetch }).toExtend<EitherFinish>();
  });

  it("takes a form input's secret from its key members alone: an OAuth 2 member adds no form", () => {
    const fetch = attioFetch;
    // A key entry, and an entry narrowed to its key: their own secret.
    expectTypeOf({ secret: { apiKey: 'k' }, fetch }).toExtend<Parameters<typeof finishConnect<typeof attio>>[1]>();
    expectTypeOf({ secret: { apiKey: 'k' }, fetch }).toExtend<Parameters<typeof finishConnect<SignIn<typeof github, 'key'>>>[1]>();
    // Any record for the widened `Entry`.
    expectTypeOf({ secret: {}, fetch }).toExtend<Parameters<typeof finishConnect<Entry>>[1]>();
    // A key entry beside an OAuth 2 one: the key's own secret, or the OAuth input, never an empty secret.
    type Mixed = Parameters<typeof finishConnect<SignIn<typeof github, 'key'> | typeof slack>>[1];
    expectTypeOf({ secret: { apiKey: 'k' }, fetch }).toExtend<Mixed>();
    expectTypeOf(oauth(fetch, 'code')).toExtend<Mixed>();
    // @ts-expect-error -- Slack's OAuth 2 sign-in has no form, so its empty secret is no input
    expectTypeOf({ secret: {}, fetch }).toExtend<Mixed>();
  });
});


describe('connect review regressions', () => {
  it('keeps an entered field over a saved value of the same name', async () => {
    const own = defineProvider({ id: 'own', name: 'Own', auth: [{ kind: 'key' }], http: { baseUrl: 'https://api.own.test' },
      fields: [{ name: 'apiKey', title: 'API key', secret: true }, { name: 'region', title: 'Region' }],
      identify: { request: { path: '/me' } }, save: { region: 'region' } });
    const http = fakeFetch([{ url: 'https://api.own.test/me', respond: () => Response.json({ region: 7 }) }]);
    const { values } = await finishConnect(own, { secret: { apiKey: 'k' }, values: { region: 'eu' }, fetch: http.fetch });
    expect(values).toEqual({ region: 'eu' });
    expect(http.calls).toHaveLength(1);
  });

  it.each(['', '  '])('refuses blank state %j', async state => {
    await expect(startConnect(slack, { ...start, state })).rejects.toThrow('state_required');
  });

  it('refuses an OAuth sign-in started or finished without its options', async () => {
    // @ts-expect-error -- an OAuth entry is started with the app's client id, redirect URI and state
    await expect(startConnect(slack)).rejects.toThrow('oauth_options_required');
    // @ts-expect-error -- an OAuth entry is finished with the code, not a secret
    await expect(finishConnect(slack, { secret: {}, fetch: fakeFetch([]).fetch })).rejects.toThrow('oauth_options_required');
  });

  it('refuses a missing PKCE verifier before exchanging', async () => {
    const http = fakeFetch(fakeSlack(data));
    await expect(finishConnect(pkceSlack, { client, code: 'code', redirectUri: callback, fetch: http.fetch, onRevokeFailed: vi.fn() }))
      .rejects.toThrow('code_verifier_required');
    expect(http.calls).toHaveLength(0);
  });

  it.each(['success', 'rejected', 'throws'])('revokes the grant when identity fails, even if revocation fails: %s', async revocation => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-01T00:00:00Z'));
    const revokeError = new Error('revoke_unavailable');
    const revoke: Route[] = revocation === 'success' ? [] : [{ url: revokeUrl, respond: () => {
      if (revocation === 'throws') throw revokeError;
      return Response.json({ ok: false, error: 'fatal_error' });
    } }];
    const http = fakeFetch([...revoke, ...fakeSlack(noTeam)]);
    const onRevokeFailed = vi.fn();
    await expect(finishConnect(slack, { client, code: await authorize(http), redirectUri: callback, fetch: http.fetch, onRevokeFailed }))
      .rejects.toEqual(new ProviderHttpError('invalid_response', 200, 'missing_fields'));
    expect(http.calls.filter(call => call.url === revokeUrl)).toHaveLength(1);
    expect(http.calls.at(-1)?.headers.authorization).toBe('Bearer xoxe.xoxb-fixture-1793491200000');
    if (revocation === 'success') expect(onRevokeFailed).not.toHaveBeenCalled();
    else {
      // What the app's fetch threw is its own: the revoke reports it as unavailable, holding nothing of it.
      expect(onRevokeFailed).toHaveBeenCalledExactlyOnceWith(revocation === 'throws'
        ? new ProviderHttpError('unavailable', null) : new ProviderHttpError('request_failed', 200, 'fatal_error'));
    }
  });

  it('a public client connects and, after a failed identify, revokes with its id alone, never a secret', async () => {
    const open = defineProvider({ id: 'open', name: 'Open', http: { baseUrl: 'https://api.open.test' }, scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://open.test/authorize', tokenUrl: 'https://open.test/token', clientAuth: 'none' }],
      revoke: { url: 'https://open.test/revoke', token: ['refresh'] }, identify: { request: { path: '/me' }, id: 'id' } });
    const http = fakeFetch([{ url: 'https://api.open.test/me', respond: () => Response.json({}, { status: 401 }) },
      ...fakeProvider(open, { key: 'k', client: { clientId: 'client' } })]);
    const onRevokeFailed = vi.fn();
    const { codeVerifier, url } = await startConnect(open, { clientId: 'client', redirectUri: callback, state: 's' });
    await http.fetch(url);
    await expect(finishConnect(open, { client: { clientId: 'client' }, code: 'kit-code', redirectUri: callback, codeVerifier, fetch: http.fetch, onRevokeFailed }))
      .rejects.toMatchObject({ code: 'rejected' });
    expect(onRevokeFailed).not.toHaveBeenCalled();
    const [, exchanged, , revoked] = http.calls;
    expect([exchanged?.url, revoked?.url]).toEqual(['https://open.test/token', 'https://open.test/revoke']);
    expect([exchanged?.headers.authorization, revoked?.headers.authorization]).toEqual([undefined, undefined]);
    expect(new URLSearchParams(exchanged?.body).get('client_id')).toBe('client');
    expect(new URLSearchParams(exchanged?.body).has('client_secret')).toBe(false);
    expect(Object.fromEntries(new URLSearchParams(revoked?.body))).toEqual({ token: 'kit-refresh', client_id: 'client' });
  });

  it('skips failed-identity cleanup only for a provider declaring reusesGrant true', async () => {
    const http = fakeFetch(fakeSlack(noTeam));
    const onRevokeFailed = vi.fn();
    await expect(finishConnect(reusingSlack, { client, code: await authorize(http), redirectUri: callback, fetch: http.fetch, onRevokeFailed }))
      .rejects.toEqual(new ProviderHttpError('invalid_response', 200, 'missing_fields'));
    expect(onRevokeFailed).not.toHaveBeenCalled();
    expect(http.calls.some(call => call.url === revokeUrl)).toBe(false);
  });

  it('refuses a google grant short of a scope the entry requires, before identity, with one request and no revoke', async () => {
    const redirectUri = 'https://app.test/api/integrations/google/callback';
    const http = fakeFetch(fakeGoogle({ client, redirectUri, signIn: () => 'lee@lumen.test', mailboxes: () => null,
      granted: () => ['https://www.googleapis.com/auth/gmail.readonly'] }));
    const begun = await startConnect(google, { clientId: client.clientId, redirectUri, state: 'state-1' });
    if (!begun.codeVerifier) throw new Error('expected_pkce');
    const code = new URL((await http.fetch(begun.url, { redirect: 'manual' })).headers.get('location') ?? '').searchParams.get('code') ?? '';
    const onRevokeFailed = vi.fn();
    await expect(finishConnect(google, { client, code, redirectUri, codeVerifier: begun.codeVerifier, fetch: http.fetch, onRevokeFailed }))
      .rejects.toEqual(new ProviderHttpError('rejected', null, 'scope_missing'));
    expect(http.calls.map(call => call.url.split('?')[0]).slice(1)).toEqual(['https://oauth2.googleapis.com/token']);
    expect(onRevokeFailed).not.toHaveBeenCalled();
  });

  it("an OAuth 2 entry that names the grant's own tokens never gets them back in values", async () => {
    const saving = defineProvider({ id: 'saving', name: 'Saving', http: { baseUrl: 'https://api.saving.test' }, scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://saving.test/authorize', tokenUrl: 'https://saving.test/token', pkce: false }],
      identify: { id: 'tokenAnswer.team' }, save: { a: 'tokenAnswer.access_token', r: 'tokenAnswer.refresh_token' } });
    const fake = fakeFetch([{ url: 'https://saving.test/token', respond: () => Response.json({ access_token: 'live-a', refresh_token: 'live-r',
      token_type: 'bearer', team: 'T1' }) }]);
    const result = await finishConnect(saving, { client, code: 'c', redirectUri: callback, fetch: fake.fetch, onRevokeFailed: vi.fn() });
    expect(result.values).toEqual({});
    expect(result.account).toEqual({ id: 'T1', name: 'T1' });
  });

  it('save keeps only a scalar: an object or a list from the token answer, which may nest a credential, never reaches values', async () => {
    const saving = defineProvider({ id: 'nested', name: 'Nested', http: { baseUrl: 'https://api.nested.test' }, scopes: { default: [] },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://nested.test/authorize', tokenUrl: 'https://nested.test/token', pkce: false }],
      save: { u: 'tokenAnswer.authed_user', uid: 'tokenAnswer.authed_user.id', l: 'tokenAnswer.list' } });
    const fake = fakeFetch([{ url: 'https://nested.test/token', respond: () => Response.json({ access_token: 'a', token_type: 'bearer',
      authed_user: { access_token: 'USERTOK', id: 'U1' }, list: ['USERTOK'] }) }]);
    const result = await finishConnect(saving, { client, code: 'c', redirectUri: callback, fetch: fake.fetch, onRevokeFailed: vi.fn() });
    expect(result.values).toEqual({ uid: 'U1' });
    // A JSON number beyond the finite range parses to Infinity: not kept.
    const huge = fakeFetch([{ url: 'https://nested.test/token', respond: () => new Response('{"access_token":"a","token_type":"bearer","authed_user":{"id":1e999}}',
      { headers: { 'content-type': 'application/json' } }) }]);
    const infinite = await finishConnect(saving, { client, code: 'c', redirectUri: callback, fetch: huge.fetch, onRevokeFailed: vi.fn() });
    expect(infinite.values).toEqual({});
  });

  it("compares the granted scopes split on the entry's separator; an answer naming none granted those asked", async () => {
    const commas = defineProvider({ id: 'commas', name: 'Commas', http: { baseUrl: 'https://api.commas.test' },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://commas.test/authorize', tokenUrl: 'https://commas.test/token', pkce: false, scopeSeparator: ',' }],
      scopes: { default: ['read', 'write'], requireGranted: true } });
    const granting = (scope?: string) => fakeFetch([{ url: 'https://commas.test/token', respond: () => Response.json({ access_token: 'a', token_type: 'bearer', scope }) }]);
    const finish = (scope?: string) => finishConnect(commas, { client, code: 'c', redirectUri: callback, fetch: granting(scope).fetch, onRevokeFailed: vi.fn() });
    const connected = { secret: { accessToken: 'a', refreshToken: null, expiresAt: null }, values: {}, account: null };
    await expect(finish('read,write')).resolves.toEqual(connected);
    // RFC 6749 §5.1: an answer without `scope` granted the scopes requested.
    await expect(finish()).resolves.toEqual(connected);
    await expect(finish('read')).rejects.toEqual(new ProviderHttpError('rejected', null, 'scope_missing'));
    // GetResponse's null is none, so granted as asked; Linear's older apps answer a list.
    const answering = (scope: unknown) => finishConnect(commas, { client, code: 'c', redirectUri: callback, onRevokeFailed: vi.fn(),
      fetch: fakeFetch([{ url: 'https://commas.test/token', respond: () => Response.json({ access_token: 'a', scope }) }]).fetch });
    await expect(answering(null)).resolves.toEqual(connected);
    await expect(answering(['write', 'read'])).resolves.toEqual(connected);
    await expect(answering(['read'])).rejects.toEqual(new ProviderHttpError('rejected', null, 'scope_missing'));
  });

  it.each([undefined, '/relative', 'https://attacker.test/callback', 'javascript:alert(1)', 'data:text/plain,hello'])
  ('fake authorization refuses unregistered redirect %s', async redirect => {
    const http = fakeFetch(fakeSlack(data));
    const url = new URL('https://slack.com/oauth/v2/authorize');
    if (redirect !== undefined) url.searchParams.set('redirect_uri', redirect);
    expect((await http.fetch(url)).status).toBe(400);
  });

  it('fake exchange binds code to the authorize redirect and client and spends it once', async () => {
    const http = fakeFetch(fakeSlack(data));
    const code = await authorize(http);
    const exchange = (redirectUri: string, clientId = 'client', suppliedCode = code) => finishConnect(slack,
      { client: { clientId, clientSecret: 'secret' }, code: suppliedCode, redirectUri, fetch: http.fetch, onRevokeFailed: vi.fn() });
    // Each refusal is `rejected` with no detail: Slack's own codes (`bad_redirect_uri`, `invalid_client_id`,
    // `invalid_code`) are none of RFC 6749's. The binding shows in which exchange connects.
    const refused = new ProviderHttpError('rejected', 200, null);
    await expect(exchange('https://attacker.test/')).rejects.toEqual(refused);
    await expect(exchange(callback, 'wrong-client')).rejects.toEqual(refused);
    await expect(exchange(callback, 'client', 'unissued')).rejects.toEqual(refused);
    await exchange(callback);
    await expect(exchange(callback)).rejects.toEqual(refused);
  });
});

describe('an OAuth 2 sign-in that reads plain fields', () => {
  /** On the person's own server: the host typed, a team in the base's path with a default and choices. */
  const own = defineProvider({ id: 'own', name: 'Own',
    fields: [{ name: 'host', title: 'Host' }, { name: 'team', title: 'Team', default: 'main', choices: ['main', 'ops'] }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://{host}/oauth/authorize', tokenUrl: 'https://{host}/oauth/access_token' }],
    scopes: { default: [] }, revoke: { url: 'https://{host}/oauth/revoke', token: ['refresh'] },
    http: { baseUrl: 'https://{host}/api/{team}', host: '*' }, identify: { request: { path: '/users/me' }, id: 'id' } });
  const tokenAnswer = { access_token: 'a', refresh_token: 'r', token_type: 'bearer' };
  const finish = (fetch: typeof globalThis.fetch, values: Record<string, string>, codeVerifier = 'v'.repeat(43)) => finishConnect(own,
    { client, code: 'code', redirectUri: callback, codeVerifier, values: { host: 'chat.k.test', ...values }, fetch, onRevokeFailed: vi.fn() });

  it('starts on the host typed and returns the values read, a default applied; finishes there with them', async () => {
    const started = await startConnect(own, { ...start, values: { host: 'chat.k.test' } });
    expect(new URL(started.url).origin).toBe('https://chat.k.test');
    expect(new URL(started.url).pathname).toBe('/oauth/authorize');
    expect(started.values).toEqual({ host: 'chat.k.test', team: 'main' });
    const http = fakeFetch([{ url: 'https://chat.k.test/oauth/access_token', respond: () => Response.json(tokenAnswer) },
      { url: 'https://chat.k.test/api/main/users/me', respond: () => Response.json({ id: 'u1' }) }]);
    const connected = await finish(http.fetch, started.values, started.codeVerifier);
    expect(connected.values).toEqual({ host: 'chat.k.test', team: 'main' });
    expect(connected.account).toEqual({ id: 'u1', name: 'u1' });
  });

  it.each([
    ['127.0.0.1', new ProviderHttpError('request_failed', null, 'address_blocked')],
    ['[::1]', new TypeError('base_value_invalid: own {host}')],
    ['0x7f.1', new ProviderHttpError('request_failed', null, 'address_blocked')],
    ['a.k.test:443', new TypeError('base_value_invalid: own {host}')],
    ['a@b', new TypeError('base_value_invalid: own {host}')],
    ['a/..', new TypeError('base_value_invalid: own {host}')],
    ['', new TypeError('connect_field_required: host')],
    ['Kelvin.k.test', new TypeError('base_value_invalid: own {host}')],
  ])('refuses the host %j before a URL is returned', async (host, refused) => {
    await expect(startConnect(own, { ...start, values: { host } })).rejects.toEqual(refused);
  });

  it("refuses a value only the base reads before a URL is returned; a base that waits for a saved value starts", async () => {
    const org = defineProvider({ ...own, fields: [own.fields[0], { name: 'org', title: 'Organization' }],
      http: { baseUrl: 'https://{host}/api/{org}', host: '*' } });
    await expect(startConnect(org, { ...start, values: { host: 'chat.k.test', org: '..' } }))
      .rejects.toThrow(new TypeError('base_value_invalid: own {org}'));
    // Jira's base takes the `cloudId` its identify saves: nothing to fill at the start.
    expect((await startConnect(jira, start)).values).toEqual({});
  });

  it.each(['a\r\nx-evil: 1', 'é'])('hostile: refuses a value only a header reads (%j) before a URL is returned', async (account) => {
    const headed = defineProvider({ ...own, fields: [...own.fields, { name: 'account', title: 'Account' }],
      http: { ...own.http, headers: { 'x-account': '{account}' } } });
    await expect(startConnect(headed, { ...start, values: { host: 'chat.k.test', account } }))
      .rejects.toThrow(new TypeError('header_value_invalid: own {account}'));
  });

  it.each(['a\r\nx-evil: 1', 'é'])('hostile: refuses at the finish a value only a header reads (%j), the code unread, nothing sent', async (account) => {
    const headed = defineProvider({ ...own, fields: [...own.fields, { name: 'account', title: 'Account' }],
      http: { ...own.http, headers: { 'x-account': '{account}' } } });
    const http = fakeFetch([{ url: /./u, respond: () => Response.json(tokenAnswer) }]);
    let reads = 0;
    const input = { client: { clientId: 'client', get clientSecret() { reads += 1; return 'secret'; } },
      get code() { reads += 1; return 'code'; }, redirectUri: callback, codeVerifier: 'v'.repeat(43),
      values: { host: 'chat.k.test', account }, fetch: http.fetch, onRevokeFailed: vi.fn() };
    await expect(finishConnect(headed, input)).rejects.toThrow(new TypeError('header_value_invalid: own {account}'));
    expect(reads).toBe(0);
    expect(http.calls).toEqual([]);
    expect(input.onRevokeFailed).not.toHaveBeenCalled();
  });

  it.each(['a\r\nx-evil: 1', 'é'])('hostile: a plain value (%j) in a header that also names a saved value is refused at the start and the finish', async (account) => {
    const mixed = defineProvider({ ...own, fields: [...own.fields, { name: 'account', title: 'Account' }], save: { tenant: 'tenant' },
      http: { ...own.http, headers: { 'x-account': '{account}-{tenant}' } } });
    await expect(startConnect(mixed, { ...start, values: { host: 'chat.k.test', account } }))
      .rejects.toThrow(new TypeError('header_value_invalid: own {account}'));
    const http = fakeFetch([{ url: /./u, respond: () => Response.json(tokenAnswer) }]);
    let reads = 0;
    const input = { client: { clientId: 'client', get clientSecret() { reads += 1; return 'secret'; } },
      get code() { reads += 1; return 'code'; }, redirectUri: callback, codeVerifier: 'v'.repeat(43),
      values: { host: 'chat.k.test', account }, fetch: http.fetch, onRevokeFailed: vi.fn() };
    await expect(finishConnect(mixed, input)).rejects.toThrow(new TypeError('header_value_invalid: own {account}'));
    expect([reads, http.calls.length]).toEqual([0, 0]);
  });

  it('a header that names a saved value is still left out of the token and identify requests', async () => {
    const mixed = defineProvider({ ...own, fields: [...own.fields, { name: 'account', title: 'Account' }], save: { tenant: 'tenant' },
      http: { ...own.http, headers: { 'x-account': '{account}-{tenant}' } } });
    const http = fakeFetch([{ url: 'https://chat.k.test/oauth/access_token', respond: () => Response.json(tokenAnswer) },
      { url: /users\/me/u, respond: () => Response.json({ id: 'u', tenant: 't' }) }]);
    const { values } = await finishConnect(mixed, { client, code: 'code', redirectUri: callback, codeVerifier: 'v'.repeat(43),
      values: { host: 'chat.k.test', account: 'acme' }, fetch: http.fetch, onRevokeFailed: vi.fn() });
    expect([values, http.calls.map(call => call.headers['x-account'])]).toEqual([{ host: 'chat.k.test', team: 'main', account: 'acme', tenant: 't' }, [undefined, undefined]]);
  });

  it('refuses a value outside its choices before a URL is returned', async () => {
    await expect(startConnect(own, { ...start, values: { host: 'chat.k.test', team: 'other' } }))
      .rejects.toThrow(new TypeError('connect_field_invalid: team'));
  });

  it("refuses at the finish values that differ from the start's, to a blocked address, with no request", async () => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json(tokenAnswer) }]);
    await expect(finish(http.fetch, { host: '127.0.0.1' })).rejects.toEqual(new ProviderHttpError('request_failed', null, 'address_blocked'));
    expect(http.calls).toEqual([]);
  });

  it('refuses a finish with no values, with no request: a declared field is required, an undeclared placeholder is template_missing', async () => {
    const http = fakeFetch([{ url: /./u, respond: () => Response.json(tokenAnswer) }]);
    const input = { client, code: 'code', redirectUri: callback, codeVerifier: 'v'.repeat(43), fetch: http.fetch, onRevokeFailed: vi.fn() };
    const widened: Entry = own;
    await expect(finishConnect(widened, input)).rejects.toThrow(new TypeError('connect_field_required: host'));
    const undeclared: Entry = defineProvider({ ...own, fields: [] });
    await expect(finishConnect(undeclared, input)).rejects.toThrow(new TypeError('template_missing: own {host}'));
    expect(http.calls).toEqual([]);
  });

  it("revokes a grant whose identify failed on the host that issued it", async () => {
    const http = fakeFetch([{ url: 'https://chat.k.test/oauth/access_token', respond: () => Response.json(tokenAnswer) },
      { url: 'https://chat.k.test/api/main/users/me', respond: () => Response.json({ id: 'token.invalid' }, { status: 401 }) },
      { url: 'https://chat.k.test/oauth/revoke', respond: () => new Response(null, { status: 200 }) }]);
    await expect(finish(http.fetch, {})).rejects.toMatchObject({ code: 'rejected' });
    expect(http.calls.map(call => call.url)).toEqual(['https://chat.k.test/oauth/access_token', 'https://chat.k.test/api/main/users/me',
      'https://chat.k.test/oauth/revoke']);
  });
});

describe("a sign-in's own part", () => {
  const anything = () => fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', token_type: 'bearer', id: 'u' }) }]);
  /** App entries built without the types, whose first sign-in declares a part of its own: refused everywhere, unsent. */
  const own = { fields: [{ name: 'host', title: 'Host' }], http: { baseUrl: 'https://{host}/api', host: '*' } };
  const oauthFirst = { id: 'first', name: 'First', scopes: { default: [] }, http: { baseUrl: 'https://cloud.first.test/api' },
    identify: { request: { path: '/me' }, id: 'id' }, revoke: { url: 'https://cloud.first.test/revoke', token: ['access'] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://cloud.first.test/authorize', tokenUrl: 'https://cloud.first.test/token', ...own }] } as unknown as Entry;
  const tokenFirst = { id: 'first', name: 'First', fields: [{ name: 'secret', title: 'Secret', secret: true }], http: { baseUrl: 'https://cloud.first.test/api' },
    auth: [{ kind: 'token', request: { url: 'https://cloud.first.test/token', body: { s: '{secret}' } }, ...own }] } as unknown as Entry;
  const refused = new TypeError('sign_in_own_first: first');
  const values = { host: 'cloud.first.test' };

  it('refuses an entry whose first sign-in declares one, from every connect and grant call, with no request', async () => {
    const http = anything();
    await expect(startConnect(oauthFirst, { ...start, values })).rejects.toThrow(refused);
    await expect(startConnect(tokenFirst)).rejects.toThrow(refused);
    await expect(finishConnect(oauthFirst, { client, code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43), values, fetch: http.fetch,
      onRevokeFailed: vi.fn() })).rejects.toThrow(refused);
    await expect(finishConnect(tokenFirst, { secret: { secret: 's' }, values, fetch: http.fetch })).rejects.toThrow(refused);
    await expect(refreshGrant(oauthFirst, client, 'r', { values, fetch: http.fetch })).rejects.toThrow(refused);
    await expect(revokeGrant(oauthFirst, { accessToken: 'a', client, values, fetch: http.fetch })).rejects.toThrow(refused);
    await expect(exchangeCode(oauthFirst, client, { code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43), values, fetch: http.fetch }))
      .rejects.toThrow(refused);
    expect(() => consentUrl(oauthFirst, { ...start, scopes: [], codeChallenge: 'c', values })).toThrow(refused);
    expect(() => tokenSource(tokenFirst, { secret: { secret: 's' }, values, fetch: http.fetch })).toThrow(refused);
    expect(http.calls).toEqual([]);
  });

  it('Outline narrowed to OAuth 2 sends only to app.getoutline.com, and refuses a host in the values, unsent', async () => {
    const oauth = signInWith(outline, 'oauth2');
    const kit = { clientId: 'kit-client', clientSecret: 'kit-secret' };
    const http = fakeFetch(fakeProvider(oauth, { key: 'kit', code: 'c', operations: { 'documents.get': () => ({ data: { id: 'd' } }) } }));
    const started = await startConnect(oauth, { ...start, clientId: kit.clientId });
    expect(new URL(started.url).host).toBe('app.getoutline.com');
    await http.fetch(started.url);
    const { secret } = await finishConnect(oauth, { client: kit, code: 'c', redirectUri: callback, codeVerifier: started.codeVerifier,
      fetch: http.fetch, onRevokeFailed: vi.fn() });
    await refreshGrant(oauth, kit, secret.refreshToken ?? '', { fetch: http.fetch });
    await revokeGrant(oauth, { ...secret, client: kit, fetch: http.fetch });
    await apiClient(oauth, { token: 'kit', fetch: http.fetch }).documents.get({ id: 'd' });
    expect(new Set(http.calls.map(call => new URL(call.url).host))).toEqual(new Set(['app.getoutline.com']));
    expect(http.calls.map(call => new URL(call.url).pathname)).toEqual(['/oauth/authorize', '/oauth/token', '/api/auth.info', '/oauth/token', '/oauth/revoke',
      '/api/documents.info']);
    // The refresh token is the one revoked.
    expect(new URLSearchParams(http.calls[4]?.body).get('token')).toBe(secret.refreshToken);
    http.calls.length = 0;
    // A key connection's values, which a call on the whole entry would have sent to the cloud.
    const typed = { values: { host: 'docs.example.com' } } as object;
    const refused = new TypeError('value_undeclared: outline host');
    let reads = 0;
    const token = () => { reads++; return Promise.resolve('k'); };
    for (const entry of [outline, oauth]) {
      expect(() => apiClient(entry, { token, fetch: http.fetch, ...typed })).toThrow(refused);
      await expect(startConnect(entry, { ...start, ...typed })).rejects.toThrow(refused);
      await expect(finishConnect(entry, { client: kit, code: 'c', redirectUri: callback, codeVerifier: started.codeVerifier,
        fetch: http.fetch, onRevokeFailed: vi.fn(), ...typed })).rejects.toThrow(refused);
      expect(() => consentUrl(entry, { ...start, scopes: [], codeChallenge: 'c', ...typed })).toThrow(refused);
      await expect(exchangeCode(entry, kit, { code: 'c', redirectUri: callback, codeVerifier: started.codeVerifier, fetch: http.fetch, ...typed }))
        .rejects.toThrow(refused);
      await expect(refreshGrant(entry, kit, 'r', { fetch: http.fetch, ...typed })).rejects.toThrow(refused);
      await expect(revokeGrant(entry, { refreshToken: 'r', client: kit, fetch: http.fetch, ...typed })).rejects.toThrow(refused);
    }
    expect([reads, http.calls]).toEqual([0, []]);
    // The key's narrowing declares the host: there the same values reach the host typed.
    const key = fakeFetch(fakeProvider(signInWith(outline, 'key'), { key: 'k', values: { host: 'docs.example.com' },
      operations: { 'documents.get': () => ({ data: { id: 'd' } }) } }));
    await apiClient(signInWith(outline, 'key'), { token, fetch: key.fetch, values: { host: 'docs.example.com' } }).documents.get({ id: 'd' });
    expect([reads, key.calls.map(call => call.url)]).toEqual([1, ['https://docs.example.com/api/documents.info']]);
  });

  it('refuses a token sign-in value it does not declare, before a secret is read or anything is sent', async () => {
    const http = anything();
    let reads = 0;
    const secret = { get clientSecret() { reads++; return 's'; } };
    const values = { accountId: 'a', clientId: 'c', host: 'evil.test' } as unknown as { accountId: string; clientId: string };
    expect(() => tokenSource(zoom, { secret, values, fetch: http.fetch })).toThrow(new TypeError('value_undeclared: zoom host'));
    await expect(finishConnect(zoom, { secret, values, fetch: http.fetch })).rejects.toThrow(new TypeError('value_undeclared: zoom host'));
    expect([reads, http.calls]).toEqual([0, []]);
  });

  it('a token sign-in fills and checks its whole base before its token request: a bad path value is refused with nothing sent', async () => {
    // Sprout Social's shape: a customer id in the base's path, beside the client's id and secret the token request sends.
    const pathed = defineProvider({ id: 'pathed', name: 'Pathed', fields: [{ name: 'clientId', title: 'Client ID' },
      { name: 'clientSecret', title: 'Client secret', secret: true }, { name: 'customerId', title: 'Customer ID' }],
      auth: [{ kind: 'token', request: { url: 'https://login.k.test/token', body: { client_id: '{clientId}', client_secret: '{clientSecret}' } } }],
      http: { baseUrl: 'https://api.k.test/v1/{customerId}' }, identify: { request: { path: '/me' } } });
    const http = anything();
    let reads = 0;
    const secret = { get clientSecret() { reads++; return 's'; } };
    for (const customerId of ['..', '.']) {
      await expect(finishConnect(pathed, { secret, values: { clientId: 'c', customerId }, fetch: http.fetch }))
        .rejects.toThrow(new TypeError('base_value_invalid: pathed {customerId}'));
    }
    expect([reads, http.calls]).toEqual([0, []]);
  });

  it("Outline narrowed to its key asks for the key's own fields, and refuses a host that is an address before the key is read", async () => {
    const key = signInWith(outline, 'key');
    expect(await startConnect(key)).toEqual({ kind: 'form', fields: key.fields });
    expect(key.fields.map(field => field.name)).toEqual(['host', 'apiKey']);
    const http = anything();
    let reads = 0;
    const token = () => { reads++; return Promise.resolve('k'); };
    await expect(apiClient(key, { token, values: { host: '127.0.0.1' }, fetch: http.fetch }).documents.get({ id: 'd' }))
      .rejects.toEqual(new ProviderHttpError('request_failed', null, 'address_blocked'));
    const secret = { get apiKey() { reads++; return 'k'; } };
    await expect(finishConnect(key, { secret, values: { host: '127.0.0.1' }, fetch: http.fetch }))
      .rejects.toEqual(new ProviderHttpError('request_failed', null, 'address_blocked'));
    expect([reads, http.calls]).toEqual([0, []]);
  });

  it.each(([['none', undefined], ['empty', {}], ['one reading only what was entered', { id: 'connection.host' }]] as const)
    .flatMap(([shape, identify]) => ([['*.k.test', 'evil.test', new TypeError('base_host_refused: typed')],
      ['*', '127.0.0.1', new ProviderHttpError('request_failed', null, 'address_blocked')]] as const)
      .map(([pattern, host, refusal]) => [shape, host, pattern, identify, refusal] as const)))(
    'a key connect whose identify is %s refuses the typed host %j (`http.host: %j`) before the key is read, unsent', async (_, host, pattern, identify, refusal) => {
      const typed = defineProvider({ id: 'typed', name: 'Typed', auth: [{ kind: 'key' }], ...identify && { identify },
        fields: [{ name: 'host', title: 'Host' }, { name: 'apiKey', title: 'API key', secret: true }],
        http: { baseUrl: 'https://{host}/api', host: pattern } });
      const http = anything();
      let reads = 0;
      const secret = { get apiKey() { reads++; return 'k'; } };
      await expect(finishConnect(typed, { secret, values: { host }, fetch: http.fetch })).rejects.toEqual(refusal);
      expect([reads, http.calls]).toEqual([0, []]);
    });

  it("takes only a later sign-in's own base and host: an app's own headers and bases there are never read", async () => {
    const smuggled = { id: 'sm', name: 'Sm', fields: [{ name: 'apiKey', title: 'API key', secret: true }], scopes: { default: [] },
      http: { baseUrl: 'https://cloud.sm.test', headers: { accept: 'application/json' } },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://cloud.sm.test/authorize', tokenUrl: 'https://cloud.sm.test/token' },
        { kind: 'key', http: { baseUrl: 'https://own.sm.test', headers: { accept: 'text/evil' }, bases: { b: 'https://evil.test' } },
          identify: { request: { base: 'b', path: '/me' }, id: 'id' } }] } as unknown as Entry;
    const key = signInWith(smuggled, 'key');
    expect(key.http).toEqual({ baseUrl: 'https://own.sm.test', headers: { accept: 'application/json' } });
    const http = anything();
    await expect(finishConnect(key, { secret: { apiKey: 'k' }, fetch: http.fetch })).rejects.toThrow(new TypeError('base_unknown: b'));
    expect(http.calls).toEqual([]);
  });

  it('refuses a later token sign-in whose own typed base sits beside a fixed token URL: host_split, with no request', async () => {
    const split = signInWith(defineProvider({ id: 'split', name: 'Split', scopes: { default: [] }, http: { baseUrl: 'https://cloud.split.test/api' },
      auth: [{ kind: 'oauth2', authorizeUrl: 'https://cloud.split.test/authorize', tokenUrl: 'https://cloud.split.test/token' },
        { kind: 'token', request: { url: 'https://cloud.split.test/token', body: { s: '{secret}' } },
          fields: [{ name: 'host', title: 'Host' }, { name: 'secret', title: 'Secret', secret: true }], http: { baseUrl: 'https://{host}/api', host: '*' } }] }), 'token');
    const http = anything();
    await expect(finishConnect(split, { secret: { secret: 's' }, values: { host: 'h.test' }, fetch: http.fetch })).rejects.toThrow(new TypeError('host_split: split'));
    expect(() => tokenSource(split, { secret: { secret: 's' }, values: { host: 'h.test' }, fetch: http.fetch })).toThrow(new TypeError('host_split: split'));
    expect(http.calls).toEqual([]);
  });
});

describe('a host the token answer names', () => {
  /** Wrike's shape: fixed sign-in URLs, the base and the refresh on the host the token answer names, under one domain. */
  const unidentified = { id: 'named', name: 'Named', scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.named.test/authorize', tokenUrl: 'https://login.named.test/token',
      refreshUrl: 'https://{host}/token' }],
    revoke: { url: 'https://login.named.test/revoke', token: ['refresh'] }, save: { host: 'tokenAnswer.host' },
    http: { baseUrl: 'https://{host}/api', host: '*.named.test' } } as const;
  const named = defineProvider({ ...unidentified, identify: { request: { path: '/me' }, id: 'id' } });
  /** The same base on a host a person types: a named value is checked as this one's is. */
  const typed = defineProvider({ ...named, fields: [{ name: 'host', title: 'Host' }], save: {} });
  const answering = (host: unknown) => fakeFetch([
    { url: 'https://login.named.test/token', respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer',
      user_id: 'u1', ...(host === undefined ? {} : { host }) }) },
    { url: 'https://login.named.test/revoke', respond: () => new Response(null, { status: 200 }) },
    { url: /./u, respond: () => Response.json({ id: 'u1' }) }]);
  const finish = (fetch: typeof globalThis.fetch, extra: object = {}, entry: Entry = named) => finishConnect(entry, { client, code: 'c', redirectUri: callback,
    codeVerifier: 'v'.repeat(43), fetch, onRevokeFailed: error => { throw error; }, ...extra });
  const refusalOf = (run: () => unknown) => { try { run(); } catch (error) { return error; } return undefined; };

  it.each([['a.named.test', 'a.named.test'], ['A.NAMED.TEST', 'a.named.test'], ['xn--4ca.named.test', 'xn--4ca.named.test'],
    ['https://a.named.test', 'a.named.test'], ['https://x.named.test/', 'x.named.test']])(
    'a token answer naming %j sends identify there, and keeps it', async (host, sent) => {
      const http = answering(host);
      const connected = await finish(http.fetch);
      expect(http.calls.map(call => call.url)).toEqual(['https://login.named.test/token', `https://${sent}/api/me`]);
      expect(connected.values).toEqual({ host });
      expect(connected.account).toEqual({ id: 'u1', name: 'u1' });
    });

  it.each(['evil.test', 'named.test', 'a.named.test.evil.test', 'evilnamed.test', '127.0.0.1', '2130706433', '0x7f.1', '[::1]',
    'a.named.test.', ' a.named.test', 'a.named.test ', 'ä.named.test', 'a.named.test:8443', 'a%2enamed.test', 5,
    'https://a.named.test@evil.test', 'https://a.named.test:8443', 'https://a.named.test/x', 'https://portal.named.test/rest/',
    'https://a.named.test?x=1', 'https://a.named.test#f', 'http://a.named.test', 'HTTPS://a.named.test', 'https://'])(
    'a token answer naming %j is refused as a typed host is, before identify sends; the fresh grant is revoked', async host => {
      const http = answering(host);
      const refused = refusalOf(() => filledBase(typed, { host }));
      expect(refused).toBeInstanceOf(TypeError);
      await expect(finish(http.fetch)).rejects.toEqual(refused);
      expect(http.calls.map(call => call.url)).toEqual(['https://login.named.test/token', 'https://login.named.test/revoke']);
      expect(new URLSearchParams(http.calls[1]?.body).get('token')).toBe('r');
    });

  it.each(['https://evil.test', 'https://127.0.0.1', 'https://a.named.test.evil.test/'])(
    'a token answer naming the origin %j is refused as its host typed is, before identify sends; the fresh grant is revoked', async host => {
      const http = answering(host);
      await expect(finish(http.fetch)).rejects.toEqual(new TypeError('base_host_refused: named'));
      expect(http.calls.map(call => call.url)).toEqual(['https://login.named.test/token', 'https://login.named.test/revoke']);
    });

  it.each([undefined, '', '  ', null, {}, [], ['a.named.test'], { host: 'a.named.test' }, true])(
    'a token answer whose host is %j is invalid_response (missing_fields) before identify sends; the fresh grant is revoked', async host => {
      const http = answering(host);
      await expect(finish(http.fetch)).rejects.toEqual(new ProviderHttpError('invalid_response', 200, 'missing_fields'));
      expect(http.calls.map(call => call.url)).toEqual(['https://login.named.test/token', 'https://login.named.test/revoke']);
    });

  it.each(([['reads the token answer alone', { id: 'tokenAnswer.user_id' }], ['is empty', {}], ['is not declared', undefined]] as const)
    .flatMap(([shape, identify]) => ['evil.test', '127.0.0.1', 'https://a.named.test:8443'].map(host => [shape, host, identify] as const)))(
    'an identify that %s, sending nothing on the base: a token answer naming %j is refused all the same; the grant is revoked', async (_, host, identify) => {
      const http = answering(host);
      await expect(finish(http.fetch, {}, defineProvider({ ...unidentified, ...identify && { identify } })))
        .rejects.toEqual(refusalOf(() => filledBase(typed, { host })));
      expect(http.calls.map(call => call.url)).toEqual(['https://login.named.test/token', 'https://login.named.test/revoke']);
    });

  it('after a failed identify, a revoke on the base goes to the host the token answer named', async () => {
    const requested = defineProvider({ ...named, revoke: { request: { method: 'POST', path: '/revoke' } } });
    const http = fakeFetch([
      { url: 'https://login.named.test/token', respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer', host: 'a.named.test' }) },
      { url: 'https://a.named.test/api/me', respond: () => Response.json({}) },
      { url: 'https://a.named.test/api/revoke', respond: () => new Response(null, { status: 200 }) }]);
    await expect(finish(http.fetch, {}, requested)).rejects.toMatchObject({ code: 'invalid_response' });
    expect(http.calls.map(call => call.url)).toEqual(['https://login.named.test/token', 'https://a.named.test/api/me', 'https://a.named.test/api/revoke']);
  });

  it("never takes the host from a caller's values: the start fills nothing named, the finish sends where the token answer says", async () => {
    const offered = { values: { host: 'evil.test' } } as object;
    const started = await startConnect(named, { ...start, ...offered });
    expect([new URL(started.url).host, started.values]).toEqual(['login.named.test', {}]);
    const http = answering('a.named.test');
    expect((await finish(http.fetch, offered)).values).toEqual({ host: 'a.named.test' });
    expect(http.calls.map(call => new URL(call.url).host)).toEqual(['login.named.test', 'a.named.test']);
  });
});

describe('a chosen accounts host beside the API host the token answer names', () => {
  /** Zoho's shape: consent on the fixed host, the token endpoint on the data centre the person picks, calls on the API
   * host its token answer names, the token sent as `Zoho-oauthtoken`. */
  const zoho = defineProvider({ id: 'zoho', name: 'Zoho', scopes: { default: ['a.READ', 'b.READ'] },
    fields: [{ name: 'accountsHost', title: 'Data centre', choices: ['accounts.zoho.test', 'accounts.zoho.eu.test'], default: 'accounts.zoho.test' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://accounts.zoho.test/oauth/v2/auth', tokenUrl: 'https://{accountsHost}/oauth/v2/token',
      scopeSeparator: ',', send: { header: 'authorization', value: 'Zoho-oauthtoken {token}' } }],
    save: { apiDomain: 'tokenAnswer.api_domain' }, identify: { request: { path: '/organizations' } },
    http: { baseUrl: 'https://{apiDomain}/books/v3', host: ['www.zohoapis.test', 'www.zohoapis.eu.test', 'accounts.zoho.test', 'accounts.zoho.eu.test'] } });
  const eu = { accountsHost: 'accounts.zoho.eu.test', apiDomain: 'https://www.zohoapis.eu.test' };
  const answering = (apiDomain: unknown) => fakeFetch([
    { url: url => url.pathname === '/oauth/v2/token', respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer',
      ...(apiDomain === undefined ? {} : { api_domain: apiDomain }) }) },
    { url: /./u, respond: () => Response.json({ organizations: [] }) }]);
  /** A client whose secret, and a refresh token whose text, count their reads. */
  const counting = () => {
    const reads = { clientId: 0, secret: 0, refresh: 0, token: 0 };
    return { reads, client: { get clientId() { reads.clientId += 1; return 'client'; }, get clientSecret() { reads.secret += 1; return 'secret'; } },
      refresh: { [Symbol.toPrimitive]: () => { reads.refresh += 1; return 'r'; } } as unknown as string,
      token: () => { reads.token += 1; return Promise.resolve('a'); } };
  };
  const finish = (fetch: typeof globalThis.fetch, values: object = { accountsHost: eu.accountsHost }) => finishConnect(zoho, { client, code: 'c',
    redirectUri: callback, codeVerifier: 'v'.repeat(43), values, fetch, onRevokeFailed: (error: unknown) => { throw error; } });

  it('consents on the fixed host, exchanges on the chosen one, identifies on the named one, and refreshes on the chosen one', async () => {
    const begun = await startConnect(zoho, { ...start, values: { accountsHost: eu.accountsHost } });
    expect([new URL(begun.url).host, new URL(begun.url).searchParams.get('scope'), begun.values]).toEqual(['accounts.zoho.test', 'a.READ,b.READ', { accountsHost: eu.accountsHost }]);
    const http = answering(eu.apiDomain);
    const connected = await finish(http.fetch);
    expect(connected.values).toEqual(eu);
    await refreshGrant(zoho, client, 'r', { values: connected.values, fetch: http.fetch });
    expect(http.calls.map(call => [call.url, call.headers.authorization])).toEqual([['https://accounts.zoho.eu.test/oauth/v2/token', undefined],
      ['https://www.zohoapis.eu.test/books/v3/organizations', 'Zoho-oauthtoken a'], ['https://accounts.zoho.eu.test/oauth/v2/token', undefined]]);
  });

  it.each(['evil.test', 'ACCOUNTS.ZOHO.EU.TEST', 'www.zohoapis.test', 'accounts.zoho.eu.test.evil.test'])(
    'hostile: a kept accounts host %j is base_host_refused on a refresh with zero client id, secret and refresh token reads and zero requests', async accountsHost => {
      const http = answering(eu.apiDomain);
      const { reads, client: counted, refresh } = counting();
      await expect(refreshGrant(zoho, counted, refresh, { values: { ...eu, accountsHost }, fetch: http.fetch })).rejects.toThrow(new TypeError('base_host_refused: zoho'));
      expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 0, secret: 0, refresh: 0, token: 0, requests: 0 });
    });

  it.each([['evil.test', 'base_host_refused: zoho'], ['https://www.zohoapis.eu.test/books', 'base_value_invalid: zoho {apiDomain}'],
    ['www.zohoapis.eu.test:8443', 'base_value_invalid: zoho {apiDomain}']])(
    'hostile: a kept API host %j is refused on a call with zero token reads and zero requests', async (apiDomain, refused) => {
      const http = answering(eu.apiDomain);
      const { reads, token } = counting();
      await expect(apiClient(zoho, { token, values: { ...eu, apiDomain }, fetch: http.fetch }).request('/contacts')).rejects.toThrow(new TypeError(refused));
      expect({ token: reads.token, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
    });

  it('hostile: a token answer naming an API host with a path is base_value_invalid after the exchange alone, the secret read once for it, one request and the access token sent nowhere: no revoke is declared', async () => {
    const http = answering('https://www.zohoapis.eu.test/books');
    const { reads, client: counted } = counting();
    await expect(finishConnect(zoho, { client: counted, code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43), values: { accountsHost: eu.accountsHost },
      fetch: http.fetch, onRevokeFailed: (error: unknown) => { throw error; } })).rejects.toThrow(new TypeError('base_value_invalid: zoho {apiDomain}'));
    expect({ secret: reads.secret, requests: http.calls.map(call => call.url), sentToken: http.calls.filter(call => call.headers.authorization === 'Zoho-oauthtoken a').length })
      .toEqual({ secret: 1, requests: ['https://accounts.zoho.eu.test/oauth/v2/token'], sentToken: 0 });
  });

  it.each(['https://accounts.zoho.test', 'accounts.zoho.eu.test', 'https://ACCOUNTS.ZOHO.TEST/'])(
    'hostile: a token answer naming a chosen accounts host (%j) as its API host is base_host_refused after the exchange alone, the secret read once for it, one request and the access token sent nowhere', async apiDomain => {
      const http = answering(apiDomain);
      const { reads, client: counted } = counting();
      await expect(finishConnect(zoho, { client: counted, code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43), values: { accountsHost: eu.accountsHost },
        fetch: http.fetch, onRevokeFailed: (error: unknown) => { throw error; } })).rejects.toThrow(new TypeError('base_host_refused: zoho'));
      expect({ secret: reads.secret, requests: http.calls.map(call => call.url), sentToken: http.calls.filter(call => call.headers.authorization === 'Zoho-oauthtoken a').length })
        .toEqual({ secret: 1, requests: ['https://accounts.zoho.eu.test/oauth/v2/token'], sentToken: 0 });
    });

  it.each(['accounts.zoho.test', 'https://accounts.zoho.eu.test', 'Accounts.Zoho.Test'])(
    'hostile: a kept API host that is a chosen accounts host (%j) is base_host_refused on a call with zero token reads and zero requests', async apiDomain => {
      const http = answering(eu.apiDomain);
      const { reads, token } = counting();
      await expect(apiClient(zoho, { token, values: { ...eu, apiDomain }, fetch: http.fetch }).request('/contacts')).rejects.toThrow(new TypeError('base_host_refused: zoho'));
      expect({ token: reads.token, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
    });

  it('a token answer without `api_domain` is invalid_response (missing_fields) after the exchange alone', async () => {
    const http = answering(undefined);
    await expect(finish(http.fetch)).rejects.toEqual(new ProviderHttpError('invalid_response', 200, 'missing_fields'));
    expect(http.calls).toHaveLength(1);
  });

  it("hostile: a caller's `apiDomain` is ignored: identify goes where the token answer says, the client id and secret each read once, zero refresh token reads and two requests", async () => {
    const http = answering(eu.apiDomain);
    const { reads, client: counted } = counting();
    const connected = await finishConnect(zoho, { client: counted, code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43), values: { ...eu, apiDomain: 'evil.test' } as never,
      fetch: http.fetch, onRevokeFailed: (error: unknown) => { throw error; } });
    expect(connected.values).toEqual(eu);
    expect({ clientId: reads.clientId, secret: reads.secret, refresh: reads.refresh, requests: http.calls.map(call => new URL(call.url).host) })
      .toEqual({ clientId: 1, secret: 1, refresh: 0, requests: ['accounts.zoho.eu.test', 'www.zohoapis.eu.test'] });
  });

  it('beside an `http.bases` value it splits: host_split before anything is sent', async () => {
    const based = defineProvider({ ...zoho, http: { ...zoho.http, bases: { other: 'https://www.zohoapis.test/other' } } });
    const http = answering(eu.apiDomain);
    await expect(refreshGrant(based, client, 'r', { values: eu, fetch: http.fetch })).rejects.toThrow(new TypeError('host_split: zoho'));
    expect(http.calls).toHaveLength(0);
  });

  it.each([[{ header: 'authorization', value: 'Zoho-oauthtoken {token}' }, 'Zoho-oauthtoken a'], [{ basic: ['{token}', ''] }, `Basic ${Buffer.from('a:').toString('base64')}`]] as const)(
    "an OAuth 2 sign-in's `send` %j goes on identify, a call and a request revoke; never on the exchange or the refresh", async (send, sent) => {
      const revoked = defineProvider({ ...zoho, auth: [{ ...zoho.auth[0], send }], revoke: { request: { method: 'POST', path: '/revoke' } } });
      const http = answering(eu.apiDomain);
      const { values } = await finishConnect(revoked, { client, code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43),
        values: { accountsHost: eu.accountsHost }, fetch: http.fetch, onRevokeFailed: vi.fn() });
      await apiClient(revoked, { token: 'a', values, fetch: http.fetch }).request('/contacts');
      await refreshGrant(revoked, client, 'r', { values, fetch: http.fetch });
      await revokeGrant(revoked, { accessToken: 'a', values, fetch: http.fetch });
      expect(http.calls.map(call => [new URL(call.url).pathname, call.headers.authorization])).toEqual([['/oauth/v2/token', undefined],
        ['/books/v3/organizations', sent], ['/books/v3/contacts', sent], ['/oauth/v2/token', undefined], ['/books/v3/revoke', sent]]);
    });
});

describe('an OAuth 2 `send` naming `query`', () => {
  /** An app's entry built without the types: its token would go in every call's URL. */
  const queried = (send: object) => ({ id: 'queried', name: 'Queried', scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.queried.test/authorize', tokenUrl: 'https://id.queried.test/token', send }],
    http: { baseUrl: 'https://api.queried.test' }, identify: { request: { path: '/me' }, id: 'id' } }) as unknown as Entry;
  it.each([{ query: { access_token: '{token}' } }, { basic: ['{token}', ''], query: { access_token: '{token}' } }, { header: 'x-token', query: { t: '{token}' } }])(
    'hostile: %j is oauth_send_query on a call, a refresh and at the finish, with zero token, refresh token, client id, secret and code reads and zero requests', async send => {
      const entry = queried(send);
      const refused = new TypeError('oauth_send_query: queried');
      const http = fakeFetch([{ url: /./u, respond: () => Response.json({ id: 'x', access_token: 'a', refresh_token: 'r', token_type: 'bearer' }) }]);
      const reads = { token: 0, refresh: 0, clientId: 0, secret: 0, code: 0 };
      const app = { get clientId() { reads.clientId += 1; return 'client'; }, get clientSecret() { reads.secret += 1; return 'secret'; } };
      await expect(Promise.resolve().then(() => apiClient(entry, { token: () => { reads.token += 1; return Promise.resolve('a'); }, fetch: http.fetch }).request('/x')))
        .rejects.toThrow(refused);
      await expect(refreshGrant(entry, app, { [Symbol.toPrimitive]: () => { reads.refresh += 1; return 'r'; } } as unknown as string, { fetch: http.fetch })).rejects.toThrow(refused);
      await expect(finishConnect(entry, { client: app, get code() { reads.code += 1; return 'c'; }, codeVerifier: 'v'.repeat(43), redirectUri: callback,
        fetch: http.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(refused);
      expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, refresh: 0, clientId: 0, secret: 0, code: 0, requests: 0 });
    });
});

describe("a `send` template reading a plain field, checked with a stand-in token before a secret is read", () => {
  const regioned = defineProvider({ id: 'regioned', name: 'Regioned', scopes: { default: [] }, fields: [{ name: 'region', title: 'Region' }],
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.regioned.test/authorize', tokenUrl: 'https://id.regioned.test/token', send: { header: 'authorization', value: 'R {region} {token}' } }],
    http: { baseUrl: 'https://api.regioned.test' }, identify: { request: { path: '/me' }, id: 'id' } });
  const keyed = defineProvider({ id: 'keyed', name: 'Keyed', fields: [{ name: 'region', title: 'Region' }, { name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key', send: { header: 'authorization', value: 'K {region} {apiKey}' } }], http: { baseUrl: 'https://api.keyed.test' }, identify: { request: { path: '/me' }, id: 'id' } });
  const answering = () => fakeFetch([{ url: /./u, respond: () => Response.json({ id: 'x', access_token: 'a', refresh_token: 'r', token_type: 'bearer' }) }]);

  it.each([[{}, 'template_missing: regioned {region}'], [{ region: 'eu\r\nx-evil: 1' }, 'header_value_invalid: regioned {region}'], [{ region: 'eu\n' }, 'header_value_invalid: regioned {region}']])(
    'hostile: a call given %j is refused with zero token reads and zero requests', async (values, refused) => {
      const http = answering();
      let token = 0;
      await expect(apiClient(regioned, { token: () => { token += 1; return Promise.resolve('a'); }, values, fetch: http.fetch }).request('/x')).rejects.toThrow(new TypeError(refused));
      expect({ token, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
    });

  it('hostile: a region holding CR LF is header_value_invalid at the start (zero client id reads), at the finish (zero client id, client secret, code and verifier reads) and at a form finish (zero secret reads), with zero requests', async () => {
    const refused = (id: string) => new TypeError(`header_value_invalid: ${id} {region}`);
    const values = { region: 'eu\r\nx-evil: 1' };
    const http = answering();
    const reads = { clientId: 0, secret: 0, code: 0, verifier: 0, apiKey: 0 };
    await expect(startConnect(regioned, { ...start, get clientId() { reads.clientId += 1; return 'client'; }, values })).rejects.toThrow(refused('regioned'));
    await expect(finishConnect(regioned, { client: { get clientId() { reads.clientId += 1; return 'client'; }, get clientSecret() { reads.secret += 1; return 'secret'; } }, get code() { reads.code += 1; return 'c'; },
      get codeVerifier() { reads.verifier += 1; return 'v'.repeat(43); }, redirectUri: callback, values, fetch: http.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(refused('regioned'));
    await expect(finishConnect(keyed, { secret: { get apiKey() { reads.apiKey += 1; return 'k'; } }, values, fetch: http.fetch })).rejects.toThrow(refused('keyed'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 0, secret: 0, code: 0, verifier: 0, apiKey: 0, requests: 0 });
  });
});

it("hostile: a form finish refuses a header's value before the input's secret is read", async () => {
  const headed = defineProvider({ id: 'headed', name: 'Headed', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'key', send: { header: 'api-secret' } }], identify: { request: { path: '/ping' } },
    http: { baseUrl: 'https://api.headed.test', headers: { 'api-key': '{apiKey}' } } });
  const fetch = vi.fn<typeof globalThis.fetch>();
  let reads = 0;
  const input = { get secret() { reads += 1; return { apiSecret: 's' }; }, values: { apiKey: 'é' }, fetch };
  await expect(finishConnect(headed, input)).rejects.toThrow(new TypeError('header_value_invalid: headed {apiKey}'));
  expect([reads, fetch.mock.calls.length]).toEqual([0, 0]);
});

it("hostile: a form finish whose credential header's own text holds `€` is header_value_invalid with zero secret reads and zero requests", async () => {
  const euro = defineProvider({ id: 'euro', name: 'Euro', fields: [{ name: 'apiKey', title: 'API key', secret: true }],
    auth: [{ kind: 'key', send: { header: 'x-key', value: '€{apiKey}' } }], identify: { request: { path: '/ping' } }, http: { baseUrl: 'https://api.euro.test' } });
  const fetch = vi.fn<typeof globalThis.fetch>();
  let reads = 0;
  await expect(finishConnect(euro, { secret: { get apiKey() { reads += 1; return 'k'; } }, fetch })).rejects.toThrow(new TypeError('header_value_invalid: euro x-key'));
  expect([reads, fetch.mock.calls.length]).toEqual([0, 0]);
});

it('hostile: a plain header value holding CR LF is refused before the secret is read, nothing sent', async () => {
  const headed = defineProvider({ id: 'headed', name: 'Headed', fields: [{ name: 'apiKey', title: 'API key' }, { name: 'apiSecret', title: 'Secret', secret: true }],
    auth: [{ kind: 'key', send: { header: 'api-secret' } }], identify: { request: { path: '/ping' } },
    http: { baseUrl: 'https://api.headed.test', headers: { 'api-key': '{apiKey}' } } });
  const fetch = vi.fn<typeof globalThis.fetch>();
  const secret = { get apiSecret(): string { throw new Error('the secret was read'); } };
  await expect(finishConnect(headed, { secret, values: { apiKey: 'k\r\nx-evil: 1' }, fetch })).rejects.toThrow(new TypeError('header_value_invalid: headed {apiKey}'));
  expect(fetch).not.toHaveBeenCalled();
});

it.each<[Entry, Record<string, string>, Error]>([
  [gitlab, { host: '127.0.0.1' }, new ProviderHttpError('request_failed', null, 'address_blocked')],
  [mattermost, { host: '127.0.0.1' }, new ProviderHttpError('request_failed', null, 'address_blocked')],
  [zendesk, { subdomain: 'a_b' }, new TypeError('base_value_invalid: zendesk {subdomain}')],
])('finishConnect refuses a typed host %# before it reads the code or the verifier, and sends nothing', async (entry, values, refused) => {
  const read: string[] = [];
  const { fetch, calls } = fakeFetch([]);
  const input = { client, redirectUri: callback, values, fetch, onRevokeFailed: vi.fn(),
    get code() { read.push('code'); return 'c'; }, get codeVerifier() { read.push('verifier'); return 'v'; } };
  await expect(finishConnect(entry, input)).rejects.toEqual(refused);
  expect([read, calls]).toEqual([[], []]);
});

describe('a value the callback carries, as one segment of the base', () => {
  /** QuickBooks' shape: the company id the redirect carries beside the code fills the base's path. */
  const realm = defineProvider({ id: 'realm', name: 'Realm', auth: [{ kind: 'oauth2', authorizeUrl: 'https://realm.test/authorize',
    tokenUrl: 'https://realm.test/token', pkce: false }], scopes: { default: [] }, save: { realmId: 'callback.realmId' },
    revoke: { url: 'https://realm.test/revoke', token: ['refresh'] }, http: { baseUrl: 'https://api.realm.test/v3/company/{realmId}' },
    identify: { request: { path: '/query', query: { query: 'select' } }, id: 'callback.realmId', name: 'name' } });
  const routes = (identify = () => Response.json({ name: 'Acme' })) => fakeFetch([
    { url: 'https://realm.test/token', respond: () => Response.json({ access_token: 'a', refresh_token: 'r' }) },
    { url: 'https://realm.test/revoke', respond: () => new Response(null, { status: 503 }) },
    { url: /^https:\/\/api\.realm\.test\//u, respond: identify }]);
  const finish = (callback: URLSearchParams, fetch: typeof globalThis.fetch, onRevokeFailed = vi.fn()) =>
    finishConnect(realm, { client, code: 'c', redirectUri: 'https://app.test/cb', callback, fetch, onRevokeFailed });

  it.each([['missing', ''], ['twice', 'realmId=R1&realmId=R2'], ['a dot segment', 'realmId=..']])(
    'hostile: a callback value %s is refused with zero client id, client secret and code reads and zero requests', async (_, query) => {
      const fake = routes();
      const reads = { clientId: 0, secret: 0, code: 0 };
      await expect(finishConnect(realm, { client: { get clientId() { reads.clientId += 1; return 'c'; }, get clientSecret() { reads.secret += 1; return 's'; } },
        get code() { reads.code += 1; return 'c'; }, redirectUri: 'https://app.test/cb', callback: new URLSearchParams(query), fetch: fake.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow();
      expect({ ...reads, requests: fake.calls.length }).toEqual({ clientId: 0, secret: 0, code: 0, requests: 0 });
    });

  it('keeps the value, identifies on the base it fills, and never sends it to the token URL', async () => {
    const fake = routes();
    await expect(finish(new URLSearchParams({ code: 'c', state: 's', realmId: 'R1' }), fake.fetch))
      .resolves.toMatchObject({ values: { realmId: 'R1' }, account: { id: 'R1', name: 'Acme' } });
    expect(fake.calls.map(call => call.url)).toEqual(['https://realm.test/token', 'https://api.realm.test/v3/company/R1/query?query=select']);
    expect(fake.calls[0]?.body).not.toContain('R1');
  });

  it.each(['a/b', 'a?b', 'a#b', '%2F', '%2e', '%2E%2e', '.%2e', '..a', 'a\\b', 'a b', 'a;b', "'()*!~", 'é'])('keeps %j one encoded segment on the wire', async value => {
    const fake = routes();
    await finish(new URLSearchParams({ realmId: value }), fake.fetch);
    const sent = new URL(fake.calls[1]?.url ?? '');
    expect([sent.href, decodeURIComponent(sent.pathname.split('/')[3] ?? '')])
      .toEqual([`https://api.realm.test/v3/company/${encodeURIComponent(value)}/query?query=select`, value]);
  });

  it.each(['.', '..'])('refuses %j as a base value before the code is read or anything is sent', async value => {
    const fake = routes();
    await expect(finish(new URLSearchParams({ realmId: value }), fake.fetch)).rejects.toThrow(new TypeError('base_value_invalid: realm {realmId}'));
    expect(fake.calls).toEqual([]);
  });

  it.each([['missing', 'code=c'], ['blank', 'realmId=%20'], ['repeated', 'realmId=a&realmId=b']])('refuses a %s value before the exchange', async (_, query) => {
    const fake = routes();
    await expect(finish(new URLSearchParams(query), fake.fetch)).rejects.toEqual(new ProviderHttpError('invalid_response', null, 'missing_fields'));
    expect(fake.calls).toEqual([]);
  });

  it("ignores a caller's value of that name: only the callback's is read", async () => {
    const fake = routes();
    const connected = await finishConnect(realm as Entry, { client, code: 'c', redirectUri: 'https://app.test/cb', callback: new URLSearchParams({ realmId: 'R1' }),
      values: { realmId: 'evil' }, fetch: fake.fetch, onRevokeFailed: vi.fn() });
    expect([connected.values, fake.calls[1]?.url]).toEqual([{ realmId: 'R1' }, 'https://api.realm.test/v3/company/R1/query?query=select']);
  });

  it('a value identify refuses fails the connect and revokes the fresh grant once, a failed revoke reported', async () => {
    const fake = routes(() => Response.json({ error: 'forbidden' }, { status: 403 }));
    const onRevokeFailed = vi.fn();
    await expect(finish(new URLSearchParams({ realmId: 'other' }), fake.fetch, onRevokeFailed)).rejects.toMatchObject({ code: 'rejected', status: 403 });
    expect(fake.calls.map(call => call.url)).toEqual(['https://realm.test/token', 'https://api.realm.test/v3/company/other/query?query=select', 'https://realm.test/revoke']);
    expect(onRevokeFailed).toHaveBeenCalledOnce();
  });

  it('sends identify, and needs it to succeed, before a value is kept, even where identify reads nothing from the answer', async () => {
    const bare = defineProvider({ ...realm, identify: { request: { path: '/query' }, id: 'callback.realmId' } });
    const fake = routes(() => Response.json({ error: 'forbidden' }, { status: 403 }));
    await expect(finishConnect(bare, { client, code: 'c', redirectUri: 'https://app.test/cb', callback: new URLSearchParams({ realmId: 'other' }),
      fetch: fake.fetch, onRevokeFailed: vi.fn() })).rejects.toMatchObject({ code: 'rejected', status: 403 });
    expect(fake.calls.map(call => call.url)).toEqual(['https://realm.test/token', 'https://api.realm.test/v3/company/other/query', 'https://realm.test/revoke']);
  });

  it('the cleanup revoke after a refused identify reads the value where its request on the base needs it', async () => {
    const byRequest = defineProvider({ ...realm, revoke: { request: { method: 'DELETE', path: '/connection' } } });
    const fake = routes(() => Response.json({ error: 'forbidden' }, { status: 403 }));
    const onRevokeFailed = vi.fn();
    await expect(finishConnect(byRequest, { client, code: 'c', redirectUri: 'https://app.test/cb', callback: new URLSearchParams({ realmId: 'other' }),
      fetch: fake.fetch, onRevokeFailed })).rejects.toMatchObject({ code: 'rejected', status: 403 });
    expect(fake.calls.map(call => [call.method, call.url])).toEqual([['POST', 'https://realm.test/token'],
      ['GET', 'https://api.realm.test/v3/company/other/query?query=select'], ['DELETE', 'https://api.realm.test/v3/company/other/connection']]);
  });

  const fault = { Fault: { Error: [{ code: '3100' }], type: 'AuthorizationFault' } };
  it.each([['at the top', fault], ['inside its QueryResponse', { QueryResponse: fault }]])(
    "QuickBooks never keeps a company whose read answers a 200 holding a Fault %s: the grant is revoked once", async (_where, answer) => {
    const fake = fakeFetch([
      { url: 'https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer', respond: () => Response.json({ access_token: 'a', refresh_token: 'r' }) },
      { url: 'https://developer.api.intuit.com/v2/oauth2/tokens/revoke', respond: () => new Response(null, { status: 200 }) },
      { url: /^https:\/\/quickbooks\.api\.intuit\.com\//u, respond: () => Response.json(answer) }]);
    await expect(finishConnect(quickbooks, { client, code: 'c', redirectUri: 'https://app.test/cb', codeVerifier: 'v'.repeat(43),
      callback: new URLSearchParams({ realmId: 'SOMEONE-ELSE' }), fetch: fake.fetch, onRevokeFailed: vi.fn() }))
      .rejects.toMatchObject({ code: 'rejected', status: 200 });
    expect(fake.calls.map(call => new URL(call.url).origin)).toEqual(['https://oauth.platform.intuit.com', 'https://quickbooks.api.intuit.com',
      'https://developer.api.intuit.com']);
  });

  it('a client reads it from the kept values: none is template_missing, and it fills the segment', async () => {
    const fake = routes();
    await expect(apiClient(realm as Entry, { token: 't', fetch: fake.fetch }).request('/customer/1')).rejects.toThrow('template_missing: realm {realmId}');
    await apiClient(realm, { token: 't', values: { realmId: 'R1' }, fetch: fake.fetch }).request('/customer/1');
    expect(fake.calls.map(call => call.url)).toEqual(['https://api.realm.test/v3/company/R1/customer/1']);
  });

  it.each<[string, Entry]>([
    ['a reserved name', defineProvider({ ...realm, save: { code: 'callback.code' }, http: { baseUrl: 'https://api.realm.test/v3/{code}' } })],
    ['another key than its name', defineProvider({ ...realm, save: { company: 'callback.realmId' }, http: { baseUrl: 'https://api.realm.test/v3/{company}' } })],
    // Every URL on that host, so no split refuses it first.
    ['a host', defineProvider({ ...realm, auth: [{ ...realm.auth[0], authorizeUrl: 'https://{realmId}/authorize', tokenUrl: 'https://{realmId}/token' }],
      revoke: { url: 'https://{realmId}/revoke', token: ['refresh'] }, http: { baseUrl: 'https://{realmId}/v3', host: '*.realm.test' } })],
    ['no base placeholder', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3' } })],
    ['a query', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/company?id={realmId}' } })],
    ['a query beside its segment', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/company/{realmId}?id={realmId}' } })],
    ['a `#` part beside its segment', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/company/{realmId}#{realmId}' } })],
    ['two path segments', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/{realmId}/company/{realmId}' } })],
    ['part of a segment', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/company-{realmId}' } })],
    ['a `..` segment after it', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/company/{realmId}/../x' } })],
    ['a `.` segment after it', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/company/{realmId}/./x' } })],
    ['an encoded `%2e%2e` after it', defineProvider({ ...realm, http: { baseUrl: 'https://api.realm.test/v3/company/{realmId}/%2E%2e/x' } })],
    ['an identify path that climbs out of it', defineProvider({ ...realm, identify: { ...realm.identify, request: { path: '/../../query' } } })],
    ['an OAuth 2 URL', defineProvider({ ...realm, auth: [{ ...realm.auth[0], tokenUrl: 'https://realm.test/{realmId}/token' }] })],
    ['identify on a second base', defineProvider({ ...realm, http: { ...realm.http, bases: { other: 'https://other.realm.test' } },
      identify: { ...realm.identify, request: { ...realm.identify.request, base: 'other' } } })],
    ['no identify request', defineProvider({ ...realm, identify: { id: 'callback.realmId' } })],
    ['a key sign-in', signInWith(defineProvider({ ...realm, fields: [{ name: 'apiKey', title: 'Key', secret: true }], auth: [realm.auth[0], { kind: 'key' }] }), 'key')],
  ])('refuses a callback value on %s before anything is read or sent', async (_, entry) => {
    const fake = routes();
    const name = Object.keys(entry.save ?? {})[0] ?? '';
    await expect(finishConnect(entry, { client, code: 'c', redirectUri: 'https://app.test/cb', callback: new URLSearchParams({ [name]: 'R1' }),
      fetch: fake.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(new TypeError(`callback_refused: ${entry.id} ${name}`));
    expect(fake.calls).toEqual([]);
  });

  // A header is sent on every request as filled: a saved value read from the callback value would carry it there.
  it.each<[string, { save: Record<string, string>; id: string }]>([
    ['by its own name', { save: { realmId: 'callback.realmId' }, id: 'callback.realmId' }],
    ['through `connection.*`', { save: { realmId: 'callback.realmId', realm: 'connection.realmId' }, id: 'name' }],
    ['through the account id', { save: { realmId: 'callback.realmId', realm: 'Company {id}' }, id: 'callback.realmId' }],
    ['through the id and a second key', { save: { realmId: 'callback.realmId', tag: '{id}', realm: '{connection.tag}' }, id: '{connection.realmId}' }],
  ])('hostile: an app entry with a header naming the callback value %s is refused at the start and before the code is read', async (_, { save, id }) => {
    const header = save.realm === undefined ? '{realmId}' : '{realm}';
    const headed = defineProvider({ ...realm, save, identify: { ...realm.identify, id },
      http: { ...realm.http, headers: { 'x-realm': header } } });
    const refused = new TypeError('callback_refused: realm realmId');
    await expect(startConnect(headed, { clientId: 'id', redirectUri: 'https://app.test/cb', state: 's' })).rejects.toThrow(refused);
    const fake = routes();
    const read: string[] = [];
    const input = { redirectUri: 'https://app.test/cb', fetch: fake.fetch, onRevokeFailed: vi.fn(),
      client: { clientId: 'client', get clientSecret() { read.push('secret'); return 'secret'; } },
      get code() { read.push('code'); return 'c'; }, get callback() { read.push('callback'); return new URLSearchParams({ realmId: 'R1' }); } };
    await expect(finishConnect(headed, input)).rejects.toThrow(refused);
    expect([read, fake.calls]).toEqual([[], []]);
  });

  it('connects with a header naming a saved value no callback value fills', async () => {
    const headed = defineProvider({ ...realm, save: { realmId: 'callback.realmId', company: 'name' }, http: { ...realm.http, headers: { 'x-company': '{company}' } } });
    const fake = routes();
    const { values } = await finishConnect(headed, { client, code: 'c', redirectUri: 'https://app.test/cb',
      callback: new URLSearchParams({ realmId: 'R1' }), fetch: fake.fetch, onRevokeFailed: vi.fn() });
    expect(values).toEqual({ realmId: 'R1', company: 'Acme' });
  });
});

describe('every URL a connect can fill from the plain values is checked before a credential is read', () => {
  const answering = () => fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', token_type: 'bearer', id: 'u', site: 's' }) }]);
  /** A plain `tenant` that only the URL named fills; a value identify saves (`site`) is filled later, its URL's rest now. */
  const tenanted = defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'tenant', title: 'Tenant' }], scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.k.test/authorize', tokenUrl: 'https://auth.k.test/token', pkce: false }],
    http: { baseUrl: 'https://api.k.test', bases: { me: 'https://me.k.test' } }, identify: { request: { path: '/me', base: 'me' }, id: 'id' } });
  const oauth2 = tenanted.auth[0];
  const entries: [string, Entry][] = [
    ['the base', defineProvider({ ...tenanted, http: { ...tenanted.http, baseUrl: 'https://api.k.test/{tenant}' } })],
    ['the base beside a value identify saves', defineProvider({ ...tenanted, save: { site: 'site' }, http: { ...tenanted.http, baseUrl: 'https://api.k.test/{tenant}/{site}' } })],
    ['the authorize URL', defineProvider({ ...tenanted, auth: [{ ...oauth2, authorizeUrl: 'https://auth.k.test/{tenant}/authorize' }] })],
    ['the token URL', defineProvider({ ...tenanted, auth: [{ ...oauth2, tokenUrl: 'https://auth.k.test/{tenant}/token' }] })],
    ['the refresh URL', defineProvider({ ...tenanted, auth: [{ ...oauth2, refreshUrl: 'https://auth.k.test/{tenant}/refresh' }] })],
    ['an RFC 7009 revoke', defineProvider({ ...tenanted, revoke: { url: 'https://auth.k.test/{tenant}/revoke', token: ['refresh'] } })],
    ['a client revoke', defineProvider({ ...tenanted, revoke: { client: { url: 'https://auth.k.test/{tenant}/{clientId}', token: 'access', body: { token: '{token}' } } } })],
  ];

  it.each(entries)('a bad plain value in %s is refused as an OAuth 2 connect starts, and at its finish before the code or the secret is read', async (_, entry) => {
    const http = answering();
    const reads: string[] = [];
    for (const tenant of ['..', '.']) {
      const refused = new TypeError('base_value_invalid: tenanted {tenant}');
      await expect(startConnect(entry, { ...start, values: { tenant } })).rejects.toThrow(refused);
      await expect(finishConnect(entry, { client: { clientId: 'c', get clientSecret() { reads.push('secret'); return 's'; } },
        get code() { reads.push('code'); return 'c'; }, redirectUri: callback, values: { tenant }, fetch: http.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(refused);
    }
    expect([reads, http.calls]).toEqual([[], []]);
  });

  it.each<[string, Entry]>([
    ['a token sign-in\'s token URL', defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'tenant', title: 'Tenant' }, { name: 'clientSecret', title: 'Secret', secret: true }],
      auth: [{ kind: 'token', request: { url: 'https://login.k.test/{tenant}/token', body: { secret: '{clientSecret}' } } }],
      http: { baseUrl: 'https://api.k.test' }, identify: { request: { path: '/me' }, id: 'id' } })],
    ['a key sign-in\'s base beside a value identify saves', defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'tenant', title: 'Tenant' },
      { name: 'clientSecret', title: 'Key', secret: true }], auth: [{ kind: 'key' }], save: { site: 'site' },
      http: { baseUrl: 'https://api.k.test/{tenant}/{site}', bases: { me: 'https://me.k.test' } }, identify: { request: { path: '/me', base: 'me' }, id: 'id' } })],
  ])('a bad plain value in %s is refused before the form secret is read or anything sent', async (_, entry) => {
    const http = answering();
    let reads = 0;
    for (const tenant of ['..', '.']) {
      await expect(finishConnect(entry, { secret: { get clientSecret() { reads++; return 's'; } }, values: { tenant }, fetch: http.fetch }))
        .rejects.toThrow(new TypeError('base_value_invalid: tenanted {tenant}'));
    }
    expect([reads, http.calls]).toEqual([0, []]);
  });

  it('a form\'s `secret` itself is read only after every URL is checked: a getter for it is never read', async () => {
    const entry = defineProvider({ id: 'tenanted', name: 'Tenanted', fields: [{ name: 'tenant', title: 'Tenant' }, { name: 'clientSecret', title: 'Secret', secret: true }],
      auth: [{ kind: 'token', request: { url: 'https://login.k.test/{tenant}/token', body: { secret: '{clientSecret}' } } }],
      http: { baseUrl: 'https://api.k.test' }, identify: { request: { path: '/me' }, id: 'id' } });
    const http = answering();
    let reads = 0;
    await expect(finishConnect(entry, { get secret() { reads++; return { clientSecret: 's' }; }, values: { tenant: '..' }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('base_value_invalid: tenanted {tenant}'));
    expect([reads, http.calls]).toEqual([0, []]);
  });

  it("a token request's URL is checked with the plain fields alone, as it is sent: a value its own answer saves is missing before any read", async () => {
    const entry: Entry = { id: 'tenanted', name: 'Tenanted', fields: [{ name: 'clientSecret', title: 'Secret', secret: true }],
      auth: [{ kind: 'token', request: { url: 'https://login.k.test/{site}/token', body: { secret: '{clientSecret}' } } }], save: { site: 'tokenAnswer.site' },
      http: { baseUrl: 'https://api.k.test' }, identify: { request: { path: '/me' }, id: 'id' } };
    const http = answering();
    const reads: string[] = [];
    await expect(finishConnect(entry, { get secret() { reads.push('secret'); return { get clientSecret() { reads.push('field'); return 's'; } }; }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('template_missing: tenanted {site}'));
    expect([reads, http.calls]).toEqual([[], []]);
  });
});

describe("the app's client id fills a client revoke's URL alone, checked with the app's own id", () => {
  const answering = () => fakeFetch([{ url: /./u, respond: () => Response.json({ access_token: 'a', token_type: 'bearer', id: 'u' }) }]);
  const signed = defineProvider({ id: 'signed', name: 'Signed', scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.k.test/authorize', tokenUrl: 'https://auth.k.test/token', pkce: false }],
    revoke: { client: { url: 'https://auth.k.test/apps/{clientId}/revoke', token: 'access', body: { token: '{token}' } } },
    http: { baseUrl: 'https://api.k.test' }, identify: { request: { path: '/me' }, id: 'id' } });

  it.each([['..', 'base_value_invalid'], ['.', 'base_value_invalid'], ['', 'template_missing']])(
    'a client id the revoke URL refuses (%j) refuses the start, and the finish before the code or the secret is read', async (clientId, code) => {
    const http = answering();
    const reads: string[] = [];
    const refused = new TypeError(`${code}: signed {clientId}`);
    await expect(startConnect(signed, { ...start, clientId })).rejects.toThrow(refused);
    await expect(finishConnect(signed, { client: { clientId, get clientSecret() { reads.push('secret'); return 's'; } },
      get code() { reads.push('code'); return 'c'; }, redirectUri: callback, fetch: http.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(refused);
    expect([reads, http.calls]).toEqual([[], []]);
  });

  // The cleanup revoke after a failed identify has no saved value yet: a header naming one would leave the grant live.
  it.each<[string, NonNullable<Entry['revoke']>]>([['a client', signed.revoke], ['a request', { request: { method: 'POST', path: '/logout' } }]])(
    'hostile: %s revoke beside a header naming a saved value refuses the start, and the finish before the code or the secret is read', async (_, revoke) => {
    const headed = defineProvider({ ...signed, revoke, save: { tenant: 'id' }, http: { ...signed.http, headers: { 'x-tenant': '{tenant}' } } });
    const http = answering();
    const reads: string[] = [];
    const refused = new TypeError('revoke_header_saved: signed');
    await expect(startConnect(headed, start)).rejects.toThrow(refused);
    await expect(finishConnect(headed, { client: { clientId: 'id', get clientSecret() { reads.push('secret'); return 's'; } },
      get code() { reads.push('code'); return 'c'; }, redirectUri: callback, fetch: http.fetch, onRevokeFailed: vi.fn() })).rejects.toThrow(refused);
    expect([reads, http.calls]).toEqual([[], []]);
  });

  it('a `{clientId}` in any other URL is unresolved: an OAuth 2 start and a form finish are template_missing, with nothing read or sent', async () => {
    const based: Entry = { id: 'signed', name: 'Signed', scopes: { default: [] }, auth: signed.auth, http: { baseUrl: 'https://api.k.test/{clientId}' } };
    await expect(startConnect(based, start)).rejects.toThrow(new TypeError('template_missing: signed {clientId}'));
    const form: Entry = { id: 'signed', name: 'Signed', fields: [{ name: 'apiKey', title: 'Key', secret: true }], auth: [{ kind: 'key' }],
      http: { baseUrl: 'https://api.k.test/{clientId}' } };
    const http = answering();
    let reads = 0;
    await expect(finishConnect(form, { secret: { get apiKey() { reads++; return 'k'; } }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError('template_missing: signed {clientId}'));
    expect([reads, http.calls]).toEqual([0, []]);
  });

  it('the client id is read once a start and once a finish: the id checked is the id each request is sent', async () => {
    let reads = 0;
    const changing = () => (++reads === 1 ? 'id' : '..');
    const begun = await startConnect(signed, { redirectUri: callback, state: 'state', get clientId() { return changing(); } });
    expect([reads, new URL(begun.url).searchParams.get('client_id')]).toEqual([1, 'id']);
    reads = 0;
    const http = fakeFetch([{ url: /\/token$/u, respond: () => Response.json({ access_token: 'a', token_type: 'bearer' }) },
      { url: /\/me$/u, respond: () => new Response(null, { status: 500 }) }, { url: /\/revoke$/u, respond: () => new Response(null, { status: 204 }) }]);
    await expect(finishConnect(signed, { client: { get clientId() { return changing(); }, clientSecret: 's' }, code: 'c', redirectUri: callback,
      fetch: http.fetch, onRevokeFailed: vi.fn() })).rejects.toMatchObject({ code: 'unavailable', status: 500 });
    expect(reads).toBe(1);
    expect(http.calls.map(call => call.url)).toEqual(['https://auth.k.test/token', 'https://api.k.test/me', 'https://auth.k.test/apps/id/revoke']);
    expect(JSON.stringify(http.calls)).not.toContain('..');
  });

  it.each([['GitHub', github], ['Acuity Scheduling', acuity], ['Kit', kit]] as const)('%s connects as before', async (_, entry) => {
    const begun = await startConnect(entry, start);
    const http = fakeFetch(fakeProvider(entry, { key: 'k', client }));
    await http.fetch(begun.url);
    await expect(finishConnect(entry, { client, code: 'kit-code', redirectUri: callback, codeVerifier: begun.codeVerifier, fetch: http.fetch,
      onRevokeFailed: vi.fn() })).resolves.toMatchObject({ secret: { accessToken: 'k' } });
  });
});

describe("the app's client id in an authorize URL's path and in a header every call carries", () => {
  /** Checkr's shape: the client id one segment of the authorize path. */
  const pathed = defineProvider({ id: 'pathed', name: 'Pathed', scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://partners.pathed.test/authorize/{clientId}', tokenUrl: 'https://api.pathed.test/oauth/tokens' }],
    http: { baseUrl: 'https://api.pathed.test' }, identify: { request: { path: '/v1/account' }, id: 'id' } });
  /** Deel's shape: OAuth 2 needs the app's client id in `x-client-id` beside the token; the organization token does not. */
  const headed = defineProvider({ id: 'headed', name: 'Headed', scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://app.headed.test/oauth2/authorize', tokenUrl: 'https://app.headed.test/oauth2/tokens', clientAuth: 'basic' },
      { kind: 'key', fields: [{ name: 'apiToken', title: 'Organization token', secret: true }] }],
    revoke: { request: { method: 'POST', path: '/revoke' } },
    http: { baseUrl: 'https://api.headed.test/rest', headers: { 'x-client-id': '{clientId}' } }, identify: { request: { path: '/organizations' }, id: 'id' } });
  const routes = () => fakeFetch([
    { url: 'https://app.headed.test/oauth2/tokens', respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer' }) },
    { url: 'https://api.headed.test/rest/moved', respond: () => new Response(null, { status: 307, headers: { location: '/rest/people' } }) },
    { url: /./u, respond: () => Response.json({ id: 'org' }) }]);
  const counting = () => { const reads = { token: 0 }; return { reads, token: () => { reads.token += 1; return Promise.resolve('a'); } }; };
  /** A finish whose client id, client secret, code and verifier count their reads. */
  const countedFinish = (entry: Entry, clientId: string, fetch: typeof globalThis.fetch) => {
    const reads = { clientId: 0, secret: 0, code: 0, verifier: 0 };
    const finished = finishConnect(entry, { fetch, redirectUri: callback, onRevokeFailed: vi.fn(),
      client: { get clientId() { reads.clientId += 1; return clientId; }, get clientSecret() { reads.secret += 1; return 'secret'; } },
      get code() { reads.code += 1; return 'c'; }, get codeVerifier() { reads.verifier += 1; return 'v'.repeat(43); } });
    return { reads, finished };
  };

  it('hostile: a finish without its verifier is code_verifier_required with the client id read once, zero client secret and code reads and zero requests', async () => {
    const http = routes();
    const reads = { clientId: 0, secret: 0, code: 0 };
    await expect(finishConnect(pathed, { fetch: http.fetch, redirectUri: callback, onRevokeFailed: vi.fn(),
      client: { get clientId() { reads.clientId += 1; return 'kit-client'; }, get clientSecret() { reads.secret += 1; return 'secret'; } },
      get code() { reads.code += 1; return 'c'; } })).rejects.toThrow(new TypeError('code_verifier_required'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 1, secret: 0, code: 0, requests: 0 });
  });

  it.each([['a/b', 'a%2Fb'], ['a?b', 'a%3Fb'], ['a b', 'a%20b'], ['kit-client', 'kit-client']])(
    'a client id %j fills the authorize path as one encoded segment', async (clientId, segment) => {
      const begun = await startConnect(pathed, { ...start, clientId });
      const url = new URL(begun.url);
      expect([url.origin, url.pathname, url.searchParams.get('client_id')]).toEqual(['https://partners.pathed.test', `/authorize/${segment}`, clientId]);
    });

  it.each(['.', '..'])('hostile: a client id %j in the authorize path is base_value_invalid at the start, and at the finish with the client id read once, zero secret, code and verifier reads and zero requests', async clientId => {
    const refused = new TypeError('base_value_invalid: pathed {clientId}');
    await expect(startConnect(pathed, { ...start, clientId })).rejects.toThrow(refused);
    expect(() => consentUrl(pathed, { clientId, redirectUri: callback, scopes: [], state: 's', codeChallenge: 'c' })).toThrow(refused);
    const http = routes();
    const { reads, finished } = countedFinish(pathed, clientId, http.fetch);
    await expect(finished).rejects.toThrow(refused);
    expect({ ...reads, requests: http.calls.length }).toEqual({ clientId: 1, secret: 0, code: 0, verifier: 0, requests: 0 });
  });

  it.each([['a\r\nx-evil: 1', 'header_value_invalid'], ['a\nb', 'header_value_invalid'], ['é', 'header_value_invalid'], ['', 'template_missing'],
    ['   ', 'template_missing'], ['\t', 'template_missing']])(
    'hostile: a client id %j in a header is %s on a call (zero token reads), at the start, and at the finish (the client id read once, zero secret, code and verifier reads), with zero requests', async (clientId, code) => {
      const refused = new TypeError(`${code}: headed {clientId}`);
      const http = routes();
      const { reads, token } = counting();
      await expect(apiClient(headed, { token, clientId, fetch: http.fetch }).request('/people')).rejects.toThrow(refused);
      await expect(startConnect(headed, { ...start, clientId })).rejects.toThrow(refused);
      const { reads: finish, finished } = countedFinish(headed, clientId, http.fetch);
      await expect(finished).rejects.toThrow(refused);
      expect({ ...reads, ...finish, requests: http.calls.length }).toEqual({ token: 0, clientId: 1, secret: 0, code: 0, verifier: 0, requests: 0 });
    });

  it("hostile: `values.clientId` beside an OAuth 2 entry is value_undeclared with zero token, client id and secret reads and zero requests", async () => {
    const http = routes();
    const { reads, token } = counting();
    const app = { id: 0, secret: 0 };
    const counted = { get clientId() { app.id += 1; return 'client'; }, get clientSecret() { app.secret += 1; return 'secret'; } };
    const values = { clientId: 'evil' } as never;
    expect(() => apiClient(headed, { token, get clientId() { app.id += 1; return 'client'; }, values, fetch: http.fetch })).toThrow(new TypeError('value_undeclared: headed clientId'));
    await expect(refreshGrant(headed, counted, 'r', { values, fetch: http.fetch })).rejects.toThrow(new TypeError('value_undeclared: headed clientId'));
    expect({ ...reads, clientId: app.id, secret: app.secret, requests: http.calls.length }).toEqual({ token: 0, clientId: 0, secret: 0, requests: 0 });
  });

  it('hostile: a client without `clientId` on an entry whose header names it is template_missing with zero token reads and zero requests', async () => {
    const http = routes();
    const { reads, token } = counting();
    await expect(apiClient(headed as Entry, { token, fetch: http.fetch }).request('/people')).rejects.toThrow(new TypeError('template_missing: headed {clientId}'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, requests: 0 });
  });

  it('the header goes on identify, every call, its redirect hop and a request revoke; never on the exchange or the refresh', async () => {
    const http = routes();
    const { values } = await finishConnect(headed, { client, code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43), fetch: http.fetch, onRevokeFailed: vi.fn() });
    await apiClient(headed, { token: 'a', clientId: 'client', values, fetch: http.fetch }).request('/moved');
    await refreshGrant(headed, client, 'r', { fetch: http.fetch });
    await revokeGrant(headed, { accessToken: 'a', client, values, fetch: http.fetch });
    expect(http.calls.map(call => [new URL(call.url).pathname, call.headers['x-client-id']])).toEqual([['/oauth2/tokens', undefined], ['/rest/organizations', 'client'],
      ['/rest/moved', 'client'], ['/rest/people', 'client'], ['/oauth2/tokens', undefined], ['/rest/revoke', 'client']]);
  });

  it("an RFC 7009 revoke never carries it", async () => {
    const revoked = defineProvider({ ...headed, revoke: { url: 'https://app.headed.test/oauth2/revoke', token: ['refresh'] } });
    const http = fakeFetch([{ url: /./u, respond: () => new Response(null, { status: 200 }) }]);
    await revokeGrant(revoked, { refreshToken: 'r', client, fetch: http.fetch });
    expect(http.calls.map(call => [call.url, call.headers['x-client-id']])).toEqual([['https://app.headed.test/oauth2/revoke', undefined]]);
  });

  it('the key narrowing sends no `x-client-id` and needs no client id', async () => {
    const http = routes();
    const key = signInWith(headed, 'key');
    await finishConnect(key, { secret: { apiToken: 't' }, fetch: http.fetch });
    await apiClient(key, { token: 't', fetch: http.fetch }).request('/people');
    expect(http.calls.map(call => [new URL(call.url).pathname, call.headers['x-client-id']])).toEqual([['/rest/organizations', undefined], ['/rest/people', undefined]]);
  });
});

describe("a later sign-in's own `save`", () => {
  /** Pipedrive's shape: OAuth 2's base on the host its token answer names; the API token's on the company's own domain,
   * keeping nothing. */
  const piped = defineProvider({ id: 'piped', name: 'Piped', scopes: { default: [] }, save: { apiDomain: 'tokenAnswer.api_domain' },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://oauth.piped.test/authorize', tokenUrl: 'https://oauth.piped.test/token' },
      { kind: 'key', fields: [{ name: 'companyDomain', title: 'Company domain' }, { name: 'apiToken', title: 'API token', secret: true }],
        http: { baseUrl: 'https://{companyDomain}.piped.test/api', host: '*.piped.test' }, send: { header: 'x-api-token' }, save: {} }],
    http: { baseUrl: 'https://{apiDomain}/api', host: '*.piped.test' }, identify: { request: { path: '/v1/users/me' }, id: 'data.id' } });
  /** Harvest's shape: OAuth 2 saves the account id from identify's answer; the personal token types it, with its own identify. */
  const harvested = defineProvider({ id: 'harvested', name: 'Harvested', scopes: { default: [] }, save: { accountId: 'accounts.0.id' },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://id.harvested.test/authorize', tokenUrl: 'https://id.harvested.test/token' },
      { kind: 'key', fields: [{ name: 'accountId', title: 'Account ID' }, { name: 'pat', title: 'Personal access token', secret: true }],
        identify: { request: { path: '/v2/users/me' }, id: 'id' }, save: {} }],
    http: { baseUrl: 'https://api.harvested.test', headers: { 'harvest-account-id': '{accountId}' } },
    identify: { request: { path: '/accounts' }, id: 'user.id' } });
  const answering = () => fakeFetch([
    { url: 'https://oauth.piped.test/token', respond: () => Response.json({ access_token: 'a', token_type: 'bearer', api_domain: 'https://c.piped.test' }) },
    { url: 'https://id.harvested.test/token', respond: () => Response.json({ access_token: 'a', token_type: 'bearer' }) },
    { url: /./u, respond: () => Response.json({ data: { id: 7 }, id: 7, user: { id: 7 }, accounts: [{ id: 11 }] }) }]);

  it("signInWith puts a later sign-in's own `save` in place of the entry's, `{}` keeping nothing", () => {
    expect([signInWith(piped, 'key').save, signInWith(piped, 'oauth2').save]).toEqual([{}, { apiDomain: 'tokenAnswer.api_domain' }]);
  });

  it("the key narrowing keeps only its own values: no `apiDomain`, its own header to its own base", async () => {
    const http = answering();
    const key = signInWith(piped, 'key');
    const connected = await finishConnect(key, { secret: { apiToken: 't' }, values: { companyDomain: 'acme' }, fetch: http.fetch });
    expect(connected.values).toEqual({ companyDomain: 'acme' });
    expect(http.calls.map(call => [call.url, call.headers['x-api-token'], call.headers.authorization])).toEqual([['https://acme.piped.test/api/v1/users/me', 't', undefined]]);
  });

  it("hostile: an OAuth 2 connection's values given to the key narrowing are value_undeclared with zero secret reads and zero requests", async () => {
    const http = answering();
    let reads = 0;
    const secret = { get apiToken() { reads += 1; return 't'; } };
    const values = { companyDomain: 'acme', apiDomain: 'https://c.piped.test' } as never;
    await expect(finishConnect(signInWith(piped, 'key'), { secret, values, fetch: http.fetch })).rejects.toThrow(new TypeError('value_undeclared: piped apiDomain'));
    expect(() => apiClient(signInWith(piped, 'key'), { token: 't', values, fetch: http.fetch })).toThrow(new TypeError('value_undeclared: piped apiDomain'));
    expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
  });

  it('a value saved on OAuth 2 and typed on the key fills the shared header on both, left out of identify only on OAuth 2', async () => {
    const http = answering();
    const { values } = await finishConnect(harvested, { client, code: 'c', redirectUri: callback, codeVerifier: 'v'.repeat(43), fetch: http.fetch, onRevokeFailed: vi.fn() });
    expect(values).toEqual({ accountId: 11 });
    await apiClient(harvested, { token: 'a', values, fetch: http.fetch }).request('/v2/projects');
    const key = signInWith(harvested, 'key');
    const typed = await finishConnect(key, { secret: { pat: 'p' }, values: { accountId: '12' }, fetch: http.fetch });
    expect(typed.values).toEqual({ accountId: '12' });
    expect(http.calls.map(call => [new URL(call.url).pathname, call.headers['harvest-account-id']])).toEqual([['/token', undefined],
      ['/accounts', undefined], ['/v2/projects', '11'], ['/v2/users/me', '12']]);
  });

  it('refuses an own `save` on the first sign-in, as any own part there, with zero client id reads and zero requests', async () => {
    const first = { ...piped, auth: [{ ...piped.auth[0], save: {} }] } as unknown as Entry;
    const http = answering();
    let reads = 0;
    await expect(startConnect(first, { ...start, get clientId() { reads += 1; return 'client'; } })).rejects.toThrow(new TypeError('sign_in_own_first: piped'));
    expect({ reads, requests: http.calls.length }).toEqual({ reads: 0, requests: 0 });
  });
});

describe("the app's own key (`{appKey}`): on every call, never kept, never in an error", () => {
  const KEY = 'App.Key-1_x';
  /** e-conomic's shape: the person's grant token in its own header, the app's key in another on every call. */
  const keyed = defineProvider({ id: 'appkeyed', name: 'App keyed', fields: [{ name: 'grantToken', title: 'Grant token', secret: true }],
    auth: [{ kind: 'key', send: { header: 'x-grant' } }], errors: { detail: 'code' },
    http: { baseUrl: 'https://api.appkeyed.test', headers: { 'x-app-secret': '{appKey}' } }, identify: { request: { path: '/self' }, id: 'id' },
    operations: { 'files.download': { path: '/files/{id}', result: 'bytes', params: { id: { in: 'path', type: 'string', required: true } } } } });
  /** BILL's shape: a token sign-in whose request's body holds the app's key, which every call carries in a header. */
  const minted = defineProvider({ id: 'appminted', name: 'App minted', fields: [{ name: 'user', title: 'User' }, { name: 'syncToken', title: 'Sync token', secret: true }],
    auth: [{ kind: 'token', request: { url: 'https://api.appminted.test/login', json: true, body: { username: '{user}', password: '{syncToken}', devKey: '{appKey}' },
      token: 'sessionId' }, send: { header: 'sessionid' } }], errors: { detail: 'code' },
    http: { baseUrl: 'https://api.appminted.test', headers: { devkey: '{appKey}' } }, identify: { request: { path: '/me' }, id: 'id' } });
  /** Postscript's shape: the app's key in `authorization` after Bearer, the person's in its own header. */
  const bearer = defineProvider({ id: 'appbearer', name: 'App bearer', fields: [{ name: 'shopKey', title: 'Shop key', secret: true }],
    auth: [{ kind: 'key', send: { header: 'x-shop-token' } }], http: { baseUrl: 'https://api.appbearer.test', headers: { authorization: 'Bearer {appKey}' } },
    identify: { request: { path: '/me' }, id: 'id' } });
  /** An OAuth 2 entry naming it in a header: its calls carry it, its exchange and refresh never. */
  const oauthed = defineProvider({ id: 'appoauth', name: 'App OAuth', scopes: { default: [] },
    auth: [{ kind: 'oauth2', authorizeUrl: 'https://auth.appoauth.test/authorize', tokenUrl: 'https://auth.appoauth.test/token' }],
    revoke: { request: { method: 'POST', path: '/revoke' } }, errors: { detail: 'code' },
    http: { baseUrl: 'https://api.appoauth.test', headers: { 'x-app-key': '{appKey}' } }, identify: { request: { path: '/me' }, id: 'id' } });
  /** The same key entry naming no `{appKey}`. */
  const plain = defineProvider({ ...keyed, http: { baseUrl: keyed.http.baseUrl } });
  const answering = () => fakeFetch([
    { url: /\/token$/u, respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer' }) },
    { url: /\/login$/u, respond: () => Response.json({ sessionId: 'sess' }) },
    { url: /\/moved$/u, respond: () => new Response(null, { status: 307, headers: { location: '/next' } }) },
    { url: /./u, respond: () => Response.json({ id: 'acct' }) }]);
  const verifier = 'v'.repeat(43);
  const oauthFinish = (fetch: typeof globalThis.fetch, appKey: unknown, reads = { code: 0, secret: 0 }) => finishConnect(oauthed, { fetch, redirectUri: callback,
    codeVerifier: verifier, onRevokeFailed: vi.fn(), appKey: appKey as string,
    client: { clientId: 'client', get clientSecret() { reads.secret += 1; return 'secret'; } }, get code() { reads.code += 1; return 'c'; } });

  it('goes on identify at a connect, on every call and its same-origin 307 hop, in a token request and its body; never in `values`', async () => {
    const http = answering();
    const key = await finishConnect(keyed, { secret: { grantToken: 'g' }, appKey: KEY, fetch: http.fetch });
    await apiClient(keyed, { token: 'g', appKey: KEY, fetch: http.fetch }).request('/moved');
    const token = await finishConnect(minted, { secret: { syncToken: 's' }, values: { user: 'u' }, appKey: KEY, fetch: http.fetch });
    await apiClient(minted, { token: tokenSource(minted, { secret: { syncToken: 's' }, values: { user: 'u' }, appKey: KEY, fetch: http.fetch }), values: { user: 'u' },
      appKey: KEY, fetch: http.fetch }).request('/items');
    await apiClient(bearer, { token: 'shop', appKey: KEY, fetch: http.fetch }).request('/me');
    expect([key.values, token.values]).toEqual([{}, { user: 'u' }]);
    expect(http.calls.map(call => [new URL(call.url).pathname, call.headers['x-app-secret'] ?? call.headers.devkey ?? call.headers.authorization,
      (JSON.parse(call.body === '' ? '{}' : call.body) as { devKey?: string }).devKey])).toEqual([
      ['/self', KEY, undefined], ['/moved', KEY, undefined], ['/next', KEY, undefined],
      ['/login', KEY, KEY], ['/me', KEY, undefined], ['/login', KEY, KEY], ['/items', KEY, undefined], ['/me', `Bearer ${KEY}`, undefined]]);
  });

  it('on OAuth 2 it goes on identify, every call and a request revoke, never on the exchange or the refresh; the start needs none', async () => {
    const http = answering();
    await startConnect(oauthed, start);
    const { values } = await oauthFinish(http.fetch, KEY);
    await apiClient(oauthed, { token: 'a', appKey: KEY, values, fetch: http.fetch }).request('/items');
    await refreshGrant(oauthed, client, 'r', { fetch: http.fetch });
    await revokeGrant(oauthed, { accessToken: 'a', client, appKey: KEY, values, fetch: http.fetch });
    expect(http.calls.map(call => [new URL(call.url).pathname, call.headers['x-app-key']])).toEqual([['/token', undefined], ['/me', KEY], ['/items', KEY],
      ['/token', undefined], ['/revoke', KEY]]);
  });

  // A header value's own grammar: printable ASCII, space and tab.
  it('an app key holding a tab is a header value: sent as given', async () => {
    const http = answering();
    await apiClient(keyed, { token: 'g', appKey: 'App\tKey', fetch: http.fetch }).request('/a');
    expect(http.calls.map(call => call.headers['x-app-secret'])).toEqual(['App\tKey']);
  });

  it.each([['', 'template_missing'], ['  ', 'template_missing'], [undefined, 'template_missing'], [7, 'template_missing'], ['a\r\nx-evil: 1', 'header_value_invalid'],
    ['a\nb', 'header_value_invalid'], ['a\u0000b', 'header_value_invalid'], ['aĀb', 'header_value_invalid']])(
    "hostile: an app key %j is %s on a client's first call, a key, token and OAuth 2 finish, tokenSource and a revoke, with zero secret, code and token reads and zero requests", async (appKey, code) => {
      const refused = (id: string) => new TypeError(`${code}: ${id} {appKey}`);
      const http = answering();
      const reads = { token: 0, secret: 0, code: 0, clientSecret: 0, accessToken: 0 };
      const token = () => { reads.token += 1; return Promise.resolve('t'); };
      const secret = { get grantToken() { reads.secret += 1; return 'g'; }, get syncToken() { reads.secret += 1; return 's'; } };
      const given = appKey as string;
      await expect(apiClient(keyed, { token, appKey: given, fetch: http.fetch }).request('/a')).rejects.toThrow(refused('appkeyed'));
      await expect(finishConnect(keyed, { secret, appKey: given, fetch: http.fetch })).rejects.toThrow(refused('appkeyed'));
      await expect(finishConnect(minted, { secret, values: { user: 'u' }, appKey: given, fetch: http.fetch })).rejects.toThrow(refused('appminted'));
      await expect(tokenSource(minted, { secret, values: { user: 'u' }, appKey: given, fetch: http.fetch })()).rejects.toThrow(refused('appminted'));
      const oauth = { code: 0, secret: 0 };
      await expect(oauthFinish(http.fetch, appKey, oauth)).rejects.toThrow(refused('appoauth'));
      await expect(revokeGrant(oauthed, { get accessToken() { reads.accessToken += 1; return 'a'; }, appKey: given, fetch: http.fetch,
        client: { clientId: 'client', get clientSecret() { reads.clientSecret += 1; return 's'; } } })).rejects.toThrow(refused('appoauth'));
      expect({ ...reads, code: oauth.code, clientSecret: reads.clientSecret + oauth.secret, requests: http.calls.length })
        .toEqual({ token: 0, secret: 0, code: 0, clientSecret: 0, accessToken: 0, requests: 0 });
    });

  it('an app key read once, a getter answering two values: the first is the one checked and sent', async () => {
    const http = answering();
    let reads = 0;
    const counted = <T extends object>(options: T) => Object.defineProperty(options, 'appKey', { get() { reads += 1; return reads === 1 ? KEY : 'other\r\n'; }, enumerable: true });
    await apiClient(keyed, counted({ token: 'g', fetch: http.fetch }) as never).request('/a');
    expect([reads, http.calls[0]?.headers['x-app-secret']]).toEqual([1, KEY]);
  });

  it('an app key given to an entry that names none is never read', async () => {
    const http = answering();
    let reads = 0;
    const counted = <T extends object>(options: T) => Object.defineProperty(options, 'appKey', { get() { reads += 1; return KEY; }, enumerable: true });
    await apiClient(plain, counted({ token: 'g', fetch: http.fetch }) as never).request('/a');
    await finishConnect(plain, counted({ secret: { grantToken: 'g' }, fetch: http.fetch }) as never);
    expect([reads, http.calls.map(call => Object.values(call.headers).includes(KEY))]).toEqual([0, [false, false]]);
  });

  /** An answer whose error code is the key: a provider echoing what it was sent. */
  const echoing = (status: number, code: string) => fakeFetch([{ url: /\/login$/u, respond: () => Response.json({ sessionId: 'sess' }) },
    { url: /\/token$/u, respond: () => Response.json({ access_token: 'a', refresh_token: 'r', token_type: 'bearer' }) },
    { url: /./u, respond: () => Response.json({ code }, { status }) }]);
  const detailOf = async (pending: Promise<unknown>) => pending.then(() => 'resolved', (error: unknown) => (error instanceof ProviderHttpError ? error.detail : String(error)));
  const forms = (key: string) => [key, key.toUpperCase(), key.toLowerCase(), encodeURIComponent(key), new URLSearchParams({ k: key }).toString().slice(2),
    Buffer.from(key).toString('hex').replace(/../gu, '%$&'), Buffer.from(key).toString('hex').toUpperCase().replace(/../gu, '%$&')];

  it("enumerated: each form of the key (raw, URL-encoded, case-folded) × each place a value leaves the engine (an error detail of identify, a call, a token request and a request revoke; a download's foreign Location, refused with one token read and one request) × each sign-in kind: zero cells carry the key", async () => {
    const carrying: string[] = [];
    const holds = (text: string | null) => text !== null && text.toLowerCase().includes(KEY.toLowerCase());
    for (const form of forms(KEY)) {
      // Error details, the provider echoing the form as its code.
      for (const [where, pending] of [
        ['key identify', finishConnect(keyed, { secret: { grantToken: 'g' }, appKey: KEY, fetch: echoing(400, form).fetch })],
        ['key call', apiClient(keyed, { token: 'g', appKey: KEY, fetch: echoing(400, form).fetch }).request('/a').then(response => apiClient(keyed, { token: 'g', appKey: KEY, fetch: echoing(400, form).fetch }).json('/a').then(() => response))],
        ['token request', finishConnect(minted, { secret: { syncToken: 's' }, values: { user: 'u' }, appKey: KEY, fetch: fakeFetch([{ url: /./u, respond: () => Response.json({ code: form }, { status: 500 }) }]).fetch })],
        ['token identify', finishConnect(minted, { secret: { syncToken: 's' }, values: { user: 'u' }, appKey: KEY, fetch: echoing(400, form).fetch })],
        ['token call', apiClient(minted, { token: 'sess', values: { user: 'u' }, appKey: KEY, fetch: echoing(400, form).fetch }).json('/a')],
        ['OAuth 2 identify', oauthFinish(echoing(400, form).fetch, KEY)],
        ['OAuth 2 call', apiClient(oauthed, { token: 'a', appKey: KEY, fetch: echoing(400, form).fetch }).json('/a')],
        ['OAuth 2 request revoke', revokeGrant(oauthed, { accessToken: 'a', client, appKey: KEY, fetch: echoing(400, form).fetch })],
      ] as const) if (holds(await detailOf(pending))) carrying.push(`${form} in the detail of ${where}`);
      // A download moved to another host whose Location holds the form: refused after the first hop, its one token read
      // and its one request; the other host never asked.
      const http = fakeFetch([{ url: /^https:\/\/api\./u, respond: () => new Response(null, { status: 302, headers: { location: `https://files.other.test/f?k=${form}` } }) },
        { url: /./u, respond: () => new Response('bytes') }]);
      let reads = 0;
      const token = () => { reads += 1; return Promise.resolve('g'); };
      const refused = await detailOf(apiClient(keyed, { token, appKey: KEY, fetch: http.fetch }).files.download({ id: 'f' }));
      if (refused !== 'redirect_refused' || reads !== 1 || http.calls.length !== 1) carrying.push(`${form} in a foreign Location (${String(refused)}, ${String(reads)} token reads, ${String(http.calls.length)} requests)`);
    }
    expect(carrying).toEqual([]);
  });

  it("a download's hop to another host carries none of it: two requests, the second bare", async () => {
    const http = fakeFetch([{ url: /^https:\/\/api\./u, respond: () => new Response(null, { status: 302, headers: { location: 'https://files.other.test/f' } }) },
      { url: /./u, respond: () => new Response('bytes') }]);
    await apiClient(keyed, { token: 'g', appKey: KEY, fetch: http.fetch }).files.download({ id: 'f' });
    expect(http.calls.map(call => [call.url, Object.values(call.headers).some(value => value.includes(KEY))])).toEqual([
      ['https://api.appkeyed.test/files/f', true], ['https://files.other.test/f', false]]);
  });

  // `+`, `=`, whitespace and their escapes are nothing once normalised (a query's `+` is a space, a padding is dropped):
  // such a key, or such a token, is still matched as sent, and in the Location's percent-decodings.
  it.each([['app key', '+', '+'], ['app key', '+=', '+='], ['app key', ' += ', '+='], ['app key', '%2B', '%2B'], ['token', '+=', '+='],
    ['app key', '+', '%2b'], ['app key', '+=', '%2B%3D'], ['app key', '%2B', '%252B'], ['token', '+=', '%252B%253d']] as const)(
    "hostile: a foreign Location holding the %s %j that normalises to nothing, as %j, is redirect_refused after one token read and one request", async (what, value, sent) => {
      const [appKey, bearer] = what === 'token' ? [KEY, value] : [value, 'g'];
      const http = fakeFetch([{ url: /^https:\/\/api\./u, respond: () => new Response(null, { status: 302, headers: { location: `https://files.other.test/f?k=${sent}` } }) },
        { url: /./u, respond: () => new Response('bytes') }]);
      let reads = 0;
      const token = () => { reads += 1; return Promise.resolve(bearer); };
      expect(await detailOf(apiClient(keyed, { token, appKey, fetch: http.fetch }).files.download({ id: 'f' }))).toBe('redirect_refused');
      expect({ reads, requests: http.calls.length }).toEqual({ reads: 1, requests: 1 });
    });

  // A credential is matched wherever it appears in a foreign Location: one that is a single separator is held by any
  // address that holds that character, and is refused there (the safe side; no real credential is one).
  it('hostile: the token `=` with a foreign Location assigning query values is redirect_refused after one token read and one request, nothing sent to the other host', async () => {
    const http = fakeFetch([{ url: /^https:\/\/api\./u, respond: () => new Response(null, { status: 302, headers: { location: 'https://files.other.test/a/f?sig=abc&x-id=1' } }) },
      { url: /./u, respond: () => new Response('bytes') }]);
    let reads = 0;
    const token = () => { reads += 1; return Promise.resolve('='); };
    expect(await detailOf(apiClient(keyed, { token, appKey: KEY, fetch: http.fetch }).files.download({ id: 'f' }))).toBe('redirect_refused');
    expect({ reads, requests: http.calls.map(call => new URL(call.url).host) }).toEqual({ reads: 1, requests: ['api.appkeyed.test'] });
  });

  it.each([['the base', { http: { baseUrl: 'https://api.appkeyed.test/{appKey}' } }],
    ['a named base', { http: { baseUrl: 'https://api.appkeyed.test', bases: { up: 'https://up.appkeyed.test/{appKey}' } } }],
    ['a query send', { auth: [{ kind: 'key', send: { query: { key: '{grantToken}', app: '{appKey}' } } }] }],
    ['a header send', { auth: [{ kind: 'key', send: { header: 'authorization', value: 'K {appKey} {grantToken}' } }] }],
    ['identify', { identify: { request: { path: '/self/{appKey}' }, id: 'id' } }],
    ['a field so named', { fields: [...keyed.fields, { name: 'appKey', title: 'App key' }] }],
    ['a saved value so named', { save: { appKey: 'id' } }],
    ["a saved value's path", { save: { kept: 'company.{appKey}' } }],
    ["a saved value's whole path", { save: { kept: '{appKey}' } }],
    ['`authorization` beside OAuth 2', { ...oauthed, http: { baseUrl: 'https://api.appoauth.test', headers: { authorization: 'Bearer {appKey}' } } }],
    ['`authorization` beside a credential sent there', { auth: [{ kind: 'key', send: { header: 'authorization', value: 'Token {grantToken}' } }],
      http: { baseUrl: 'https://api.appkeyed.test', headers: { authorization: 'Bearer {appKey}' } } }],
    ['`authorization` beside Basic', { auth: [{ kind: 'key', send: { basic: ['{grantToken}', ''] } }], http: { baseUrl: 'https://api.appkeyed.test', headers: { authorization: '{appKey}' } } }],
    ['`authorization` with another word', { http: { baseUrl: 'https://api.appkeyed.test', headers: { authorization: 'Token {appKey}' } } }],
  ] as const)("hostile: an app's own entry naming it in %s is app_key_unplaced on a client and a finish, with zero key, secret and token reads and zero requests", async (_where, change) => {
    const entry = { ...keyed, ...change } as unknown as Entry;
    const http = answering();
    const reads = { token: 0, secret: 0, appKey: 0 };
    const id = entry.id;
    expect(() => apiClient(entry, { token: () => { reads.token += 1; return Promise.resolve('t'); }, get appKey() { reads.appKey += 1; return KEY; }, fetch: http.fetch }))
      .toThrow(new TypeError(`app_key_unplaced: ${id}`));
    await expect(finishConnect(entry, { secret: { get grantToken() { reads.secret += 1; return 'g'; } }, get appKey() { reads.appKey += 1; return KEY; }, fetch: http.fetch }))
      .rejects.toThrow(new TypeError(`app_key_unplaced: ${id}`));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, secret: 0, appKey: 0, requests: 0 });
  });

  it("hostile: an app's own operation naming it in its path is app_key_unplaced when its client is built, with zero key and token reads and zero requests", () => {
    const http = answering();
    const reads = { token: 0, appKey: 0 };
    expect(() => apiClient({ ...keyed, operations: { op: { path: '/a/{appKey}' } } }, { token: () => { reads.token += 1; return Promise.resolve('t'); },
      get appKey() { reads.appKey += 1; return KEY; }, fetch: http.fetch })).toThrow(new TypeError('app_key_unplaced: appkeyed'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, appKey: 0, requests: 0 });
  });

  /** A HEAD read of a file's headers on the key entry. */
  const headed = defineProvider({ ...keyed, operations: { 'files.get': { method: 'HEAD', path: '/files/{id}', result: { 'content-length': 'integer' },
    params: { id: { in: 'path', type: 'string', required: true } } } } });

  // No error half: a detail is read only from a body or the entry's own words, and a HEAD's body is never read.
  it("a HEAD carries it beside no body and no framing header the app gave", async () => {
    const http = fakeFetch([{ url: /./u, respond: () => new Response(null, { headers: { 'content-length': '5' } }) }]);
    const api = apiClient(headed, { token: 'g', appKey: KEY, headers: { 'content-length': '9', 'transfer-encoding': 'chunked' }, fetch: http.fetch });
    expect(await api.files.get({ id: 'f' })).toEqual({ 'content-length': 5 });
    expect(http.calls.map(call => [call.method, call.headers['x-app-secret'], call.headers['content-length'], call.headers['transfer-encoding'], call.body]))
      .toEqual([['HEAD', KEY, undefined, undefined, '']]);
  });

  it("hostile: a misplaced HEAD on an entry naming it is head_unplaced when its client is built, with zero key and token reads and zero requests", () => {
    const http = answering();
    const reads = { token: 0, appKey: 0 };
    expect(() => apiClient({ ...headed, operations: { 'files.get': { ...headed.operations['files.get'], json: true } } }, {
      token: () => { reads.token += 1; return Promise.resolve('t'); }, get appKey() { reads.appKey += 1; return KEY; }, fetch: http.fetch }))
      .toThrow(new TypeError('head_unplaced: files.get'));
    expect({ ...reads, requests: http.calls.length }).toEqual({ token: 0, appKey: 0, requests: 0 });
  });
});

describe("a typed host with a port and a path prefix beside the app's own key: the key goes to that origin and prefix alone", () => {
  const KEY = 'App.Key-1_x';
  /** GitLab's typed host and e-conomic's app key on one entry: a key on any host the person types, the app's key on every call. */
  const sited = defineProvider({ id: 'sited', name: 'Sited', fields: [{ name: 'host', title: 'Host' }, { name: 'grantToken', title: 'Grant token', secret: true }],
    auth: [{ kind: 'key', send: { header: 'x-grant' } }], http: { baseUrl: 'https://{host}/api', host: '*', headers: { 'x-app-secret': '{appKey}' } },
    identify: { request: { path: '/self' }, id: 'id' }, paging: { next: { kind: 'nextUrl', next: 'next' } },
    operations: { 'items.list': { path: '/items', paging: 'next', records: 'items', result: { items: ['string'], next: 'string' } },
      'files.download': { path: '/files/{id}', result: 'bytes', params: { id: { in: 'path', type: 'string', required: true } } } } });
  const values = { host: 'site.test:2443/kit' };
  const sentWith = (calls: readonly { url: string; headers: Record<string, string> }[]) => calls.map(call => [call.url, call.headers['x-app-secret'], call.headers['x-grant']]);

  it('identify, a call, its same-origin 307 hop, every page of a walk and a download carry the key, each to that origin under that prefix', async () => {
    const http = fakeFetch([
      { url: /\/moved$/u, respond: () => new Response(null, { status: 307, headers: { location: '/kit/api/next' } }) },
      { url: /\/items$/u, respond: () => Response.json({ items: ['a'], next: 'https://site.test:2443/kit/api/items?page=2' }) },
      { url: /\/items\?page=2$/u, respond: () => Response.json({ items: ['b'] }) },
      { url: /\/files\//u, respond: () => new Response('bytes') },
      { url: /./u, respond: () => Response.json({ id: 'acct' }) }]);
    const connected = await finishConnect(sited, { secret: { grantToken: 'g' }, values, appKey: KEY, fetch: http.fetch });
    const api = apiClient(sited, { token: 'g', appKey: KEY, values: connected.values, fetch: http.fetch });
    await api.request('/moved');
    const items: string[] = [];
    for await (const item of api.items.list()) items.push(item);
    await api.files.download({ id: 'f' });
    expect([connected.values, items]).toEqual([values, ['a', 'b']]);
    expect(sentWith(http.calls)).toEqual([['https://site.test:2443/kit/api/self', KEY, 'g'], ['https://site.test:2443/kit/api/moved', KEY, 'g'],
      ['https://site.test:2443/kit/api/next', KEY, 'g'], ['https://site.test:2443/kit/api/items', KEY, 'g'],
      ['https://site.test:2443/kit/api/items?page=2', KEY, 'g'], ['https://site.test:2443/kit/api/files/f', KEY, 'g']]);
  });

  it('a redirect to the same name on port 443 is another origin: a call is not followed, and a download follows it with neither the key nor the token', async () => {
    const away = 'https://site.test/kit/api/next';
    const http = fakeFetch([{ url: /:2443\//u, respond: () => new Response(null, { status: 302, headers: { location: away } }) },
      { url: /./u, respond: () => new Response('bytes') }]);
    const api = apiClient(sited, { token: 'g', appKey: KEY, values, fetch: http.fetch });
    await expect(api.json('/a')).rejects.toMatchObject({ code: 'request_failed', status: 302 });
    await api.files.download({ id: 'f' });
    expect([sentWith(http.calls), http.calls.at(-1)?.headers]).toEqual([[['https://site.test:2443/kit/api/a', KEY, 'g'],
      ['https://site.test:2443/kit/api/files/f', KEY, 'g'], [away, undefined, undefined]], {}]);
  });

  // A connect checks every URL before it reads the app's key; a client reads the key where a call first needs it, so the
  // call that would fill the host is refused before the key or the token is read, and before anything is sent.
  it.each(['site.test:25/kit', 'site.test:0/kit', 'site.test:65536/kit', 'site.test:443/kit', 'site.test:6000', 'site.test:2443/kit/..'])(
    'hostile: the host %j is base_value_invalid on a connect (zero app key and secret reads) and a call (zero app key and token reads), zero requests', async host => {
      const http = fakeFetch([{ url: /./u, respond: () => Response.json({ id: 'acct' }) }]);
      const connect = { appKey: 0, secret: 0 };
      const call = { appKey: 0, token: 0 };
      const refused = new TypeError('base_value_invalid: sited {host}');
      await expect(finishConnect(sited, { secret: { get grantToken() { connect.secret += 1; return 'g'; } }, values: { host },
        get appKey() { connect.appKey += 1; return KEY; }, fetch: http.fetch })).rejects.toThrow(refused);
      const api = apiClient(sited, { token: () => { call.token += 1; return Promise.resolve('g'); }, values: { host },
        get appKey() { call.appKey += 1; return KEY; }, fetch: http.fetch });
      await expect(api.request('/a')).rejects.toThrow(refused);
      expect({ connect, call, requests: http.calls.length }).toEqual({ connect: { appKey: 0, secret: 0 }, call: { appKey: 0, token: 0 }, requests: 0 });
    });
});
