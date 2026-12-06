import { describe, expect, test } from 'vitest';
import { hubspot } from '../catalogue/hubspot.js';
import { finishConnect, startConnect } from '../connect.js';
import { GrantRevoked } from '../errors.js';
import { refreshGrant, revokeGrant } from '../oauth.js';
import { fakeFetch } from '../testing.js';
import { fakeHubSpot, type HubSpotFakeData } from './fake.js';
import { changedRecords, hubspotClient } from './hubspot.js';

const clientCreds = { clientId: 'cid', clientSecret: 'csec' };
const redirectUri = 'https://app.test/api/integrations/callback/hubspot';
const data: HubSpotFakeData = {
  client: clientCreds, redirectUri, hubId: 42,
  companies: [{ id: '10', properties: { name: 'Northstar' }, updatedAt: '2026-10-01T10:00:00.000Z' }],
  contacts: [{ id: '20', properties: { firstname: 'Ada' }, updatedAt: '2026-10-02T10:00:00.000Z' }],
  deals: [{ id: '30', properties: { dealname: 'Enterprise', closedate: '2026-10-03T00:00:00.000Z', hs_is_closed: 'true' }, updatedAt: '2026-10-03T10:00:00.000Z' }],
  dealCompanies: { '30': [{ id: '10', primary: true }, { id: '11' }] },
  dealContacts: { '30': ['20'] },
  dealStageHistory: { '30': [{ value: 'closedwon', timestamp: '2026-10-03T00:00:00.000Z' }, { value: 'qualified', timestamp: '2026-10-01T00:00:00.000Z' }] },
  pipelines: [{ id: 'default', label: 'Sales', stages: [{ id: 'qualified', label: 'Qualified' }, { id: 'closedwon', label: 'Closed Won' }] }],
  owners: [{ id: 'o1', email: 'rep@co.test', firstName: 'Sam', lastName: 'Lee' }],
  cohort: { deals: [{ id: '30', properties: { dealname: 'Enterprise', closedate: '2026-10-03T00:00:00.000Z' }, updatedAt: '2026-10-03T00:00:00.000Z' }],
    companies: [], contacts: [], dealCompanies: {}, dealContacts: {} },
};

describe('HubSpot client, connect & fake', () => {
  test('OAuth 2 connect, refresh, revoke and full CRM read operations', async () => {
    const { fetch } = fakeFetch(fakeHubSpot(data));
    const started = await startConnect(hubspot, { clientId: clientCreds.clientId, redirectUri, state: 'st1' });
    const consent = await fetch(started.url);
    const code = new URL(consent.headers.get('location') ?? '').searchParams.get('code') ?? '';
    const connected = await finishConnect(hubspot, { client: clientCreds, code, redirectUri, codeVerifier: started.codeVerifier, fetch, onRevokeFailed: () => undefined });
    expect(connected.account).toEqual({ id: '42', name: 'Portal 42' });

    const grant = connected.secret;
    const api = hubspotClient({ token: () => Promise.resolve(grant.accessToken), fetch, minIntervalMs: 0 });
    expect(await api.portalId()).toBe('42');
    expect(await api.total('deals')).toBe(1);
    expect((await api.search('companies', { since: '2026-10-01T00:00:00.000Z', properties: ['name'] })).records[0]?.id).toBe('10');
    expect((await api.closedDeals(Date.parse('2026-10-01T00:00:00.000Z'), ['dealname']))[0]?.id).toBe('30');
    expect(await api.companyNames(['10'])).toEqual(new Map([['10', 'Northstar']]));
    expect(await api.dealCompanies(['30'])).toEqual(new Map([['30', '10']]));
    expect(await api.dealContacts(['30'])).toEqual(new Map([['30', ['20']]]));
    expect((await api.dealStageHistory(['30'])).get('30')?.map(r => r.value)).toEqual(['qualified', 'closedwon']);
    expect(await api.stageLabels()).toEqual(new Map([['qualified', 'Qualified'], ['closedwon', 'Closed Won']]));
    expect((await api.owners()).items).toEqual([{ id: 'o1', email: 'rep@co.test', name: 'Sam Lee' }]);

    const walked: string[] = [];
    for await (const page of changedRecords(api, { object: 'contacts', since: null, properties: ['firstname'] })) walked.push(...page.items.map(r => r.id));
    expect(walked).toEqual(['20']);

    const refreshed = await refreshGrant(hubspot, clientCreds, grant.refreshToken ?? '', { fetch });
    expect(refreshed.accessToken).toBeTruthy();
    await expect(revokeGrant(hubspot, { client: clientCreds, accessToken: refreshed.accessToken, refreshToken: refreshed.refreshToken, fetch })).resolves.toBeUndefined();
    await expect(refreshGrant(hubspot, clientCreds, refreshed.refreshToken ?? '', { fetch })).rejects.toBeInstanceOf(GrantRevoked);
  });
});
