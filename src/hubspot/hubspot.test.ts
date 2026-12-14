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

const apiFor = (fetch: typeof globalThis.fetch) => hubspotClient({ token: () => Promise.resolve('token'), fetch, minIntervalMs: 0 });
const activity = (id: string) => ({ id, createdAt: '2026-10-12T10:00:00Z', updatedAt: '2026-10-13T10:00:00Z',
  properties: { hs_timestamp: '2026-10-11T09:00:00Z', hs_email_subject: 'Review', hs_email_direction: null } });
const fields = ['hs_timestamp', 'hs_email_subject', 'hs_email_direction'];
const associationsUrl = 'https://api.hubapi.com/crm/associations/2026-09/companies/emails/batch/read';
const emailsUrl = 'https://api.hubapi.com/crm/objects/2026-09/emails/batch/read';
const links = (id: string, ids: (string | number)[], after?: string) => ({ from: { id }, to: ids.map(toObjectId => ({ toObjectId })),
  ...(after ? { paging: { next: { after, link: 'https://example.com/ignored' } } } : {}) });

test('HubSpot follows each record cursor, deduplicates reads and joins reordered batches by ID, keeping only allowed properties', async () => {
  const batches = [
    [links('11', [2], 'b+/='), links('10', ['1', 1], 'a')],
    [links('10', [1, '2'], 'c'), links('11', [3])],
    [links('10', [3])],
  ];
  const fake = fakeFetch([
    { method: 'POST', url: associationsUrl, respond: () => Response.json({ status: 'COMPLETE', results: batches.shift() }) },
    { method: 'POST', url: emailsUrl, respond: () => Response.json({ status: 'COMPLETE', results: ['3', '2', '1'].map(id =>
      ({ ...activity(id), properties: { ...activity(id).properties, hs_email_text: 'omit' } })) }) },
  ]);
  const result = await apiFor(fake.fetch).recordActivities('companies', 'emails', ['10', '11', '10', '12'], fields);
  expect(result).toEqual(new Map([['10', ['1', '2', '3'].map(activity)], ['11', ['2', '3'].map(activity)], ['12', []]]));
  expect(fake.calls.map(call => call.url)).toEqual([associationsUrl, associationsUrl, associationsUrl, emailsUrl]);
  expect(JSON.parse(fake.calls[0]?.body ?? '')).toEqual({ inputs: [{ id: '10' }, { id: '11' }, { id: '12' }] });
  expect(JSON.parse(fake.calls[1]?.body ?? '')).toEqual({ inputs: [{ id: '11', after: 'b+/=' }, { id: '10', after: 'a' }] });
  expect(JSON.parse(fake.calls[2]?.body ?? '')).toEqual({ inputs: [{ id: '10', after: 'c' }] });
  expect(JSON.parse(fake.calls[3]?.body ?? '')).toEqual({ inputs: [{ id: '1' }, { id: '2' }, { id: '3' }], properties: fields, propertiesWithHistory: [] });
});

test('HubSpot batches 1,001 source records and 101 activities, and reads nothing for an empty selection', async () => {
  const ids = Array.from({ length: 1001 }, (_, i) => String(i + 1));
  const calls = ids.slice(0, 101).map(activity);
  const fake = fakeFetch(fakeHubSpot({ ...data, activities: { calls: { records: calls, associations: { contacts: { '1001': ids.slice(0, 101) } } } } }));
  const api = apiFor(fake.fetch);
  expect(await api.recordActivities('contacts', 'calls', [], fields)).toEqual(new Map());
  expect(fake.calls).toHaveLength(0);
  const read = await api.recordActivities('contacts', 'calls', ids, fields);
  expect(read.get('1')).toEqual([]);
  expect(read.get('1001')).toEqual(calls);
  expect(fake.calls.map(call => (JSON.parse(call.body) as { inputs: unknown[] }).inputs.length)).toEqual([1000, 1, 100, 1]);
});

test.each(['communications', 'meetings', 'tasks'] as const)('HubSpot reads only %s linked to the requested deal', async kind => {
  const fixture = { records: [activity('1'), activity('2')], associations: { deals: { '30': ['2'] } } };
  const fake = fakeFetch(fakeHubSpot({ ...data, activities: { [kind]: fixture } }));
  const result = await apiFor(fake.fetch).recordActivities('deals', kind, ['30'], ['hs_timestamp']);
  expect(result.get('30')).toEqual([{ ...activity('2'), properties: { hs_timestamp: activity('2').properties.hs_timestamp } }]);
});

test.each([
  { results: [activity('1')] },
  { results: [activity('1'), { ...activity('2'), updatedAt: 'bad' }] },
  { results: [activity('1'), activity('1')] },
  { results: [activity('1'), activity('2')], status: 'PROCESSING' },
  { results: [activity('1'), activity('2')], errors: [{ category: 'MISSING_SCOPES' }] },
])('HubSpot rejects an incomplete, malformed or failed activity batch rather than hiding missing activity', async body => {
  const fake = fakeFetch([
    { url: associationsUrl, respond: () => Response.json({ status: 'COMPLETE', results: [links('10', [1, 2])] }) },
    { url: emailsUrl, respond: () => Response.json({ status: 'COMPLETE', ...body }) },
  ]);
  await expect(apiFor(fake.fetch).recordActivities('companies', 'emails', ['10'], fields)).rejects.toMatchObject({ code: 'invalid_response' });
});

test.each([
  { results: [links('10', [], 'repeat')] },
  { results: [links('11', [1])] },
  { results: [links('10', [Number.MAX_SAFE_INTEGER + 1])] },
  { results: [], numErrors: 1 },
  { results: [], status: 'CANCELED' },
])('HubSpot rejects broken associations before fetching activities', async body => {
  const fake = fakeFetch([{ url: associationsUrl, respond: () => Response.json({ status: 'COMPLETE', ...body }) }]);
  await expect(apiFor(fake.fetch).recordActivities('companies', 'emails', ['10'], fields)).rejects.toMatchObject({ code: 'invalid_response' });
  expect(fake.calls.every(call => call.url === associationsUrl)).toBe(true);
});

test.each([associationsUrl, emailsUrl])('HubSpot requires completion status for %s before accepting activity', async url => {
  const fake = fakeFetch([
    { url: associationsUrl, respond: () => Response.json({ status: url === associationsUrl ? undefined : 'COMPLETE', results: [links('10', [1])] }) },
    { url: emailsUrl, respond: () => Response.json({ results: [activity('1')] }) },
  ]);
  await expect(apiFor(fake.fetch).recordActivities('companies', 'emails', ['10'], fields))
    .rejects.toMatchObject({ code: 'invalid_response' });
  expect(fake.calls.at(-1)?.url).toBe(url);
});

test.each([associationsUrl, emailsUrl])('HubSpot rejects HTTP 207 even when %s omits error details', async url => {
  const fake = fakeFetch([
    { url: associationsUrl, respond: () => Response.json({ status: 'COMPLETE', results: [links('10', [1])] },
      { status: url === associationsUrl ? 207 : 200 }) },
    { url: emailsUrl, respond: () => Response.json({ status: 'COMPLETE', results: [activity('1')] }, { status: 207 }) },
  ]);
  await expect(apiFor(fake.fetch).recordActivities('companies', 'emails', ['10'], fields))
    .rejects.toMatchObject({ code: 'invalid_response', status: 207 });
  expect(fake.calls.at(-1)?.url).toBe(url);
});

test('HubSpot surfaces a missing activity scope', async () => {
  const fake = fakeFetch([
    { url: associationsUrl, respond: () => Response.json({ status: 'COMPLETE', results: [links('10', [1])] }) },
    { url: emailsUrl, respond: () => Response.json({ category: 'MISSING_SCOPES' }, { status: 403 }) },
  ]);
  await expect(apiFor(fake.fetch).recordActivities('companies', 'emails', ['10'], fields))
    .rejects.toMatchObject({ code: 'rejected', detail: 'MISSING_SCOPES' });
});

test('HubSpot refuses invalid object or activity names before making a request', async () => {
  const fake = fakeFetch([]);
  const api = apiFor(fake.fetch);
  await expect(api.recordActivities('companies', 'notes' as 'emails', ['10'], fields)).rejects.toThrow('object_invalid');
  await expect(api.recordActivities('tickets' as 'deals', 'tasks', ['10'], fields)).rejects.toThrow('object_invalid');
  expect(fake.calls).toHaveLength(0);
});

test('HubSpot rejects a dropped association continuation', async () => {
  const pages = [[links('10', [], 'next')], []];
  const fake = fakeFetch([{ url: associationsUrl, respond: () => Response.json({ status: 'COMPLETE', results: pages.shift() }) }]);
  await expect(apiFor(fake.fetch).recordActivities('companies', 'emails', ['10'], fields)).rejects.toMatchObject({ code: 'invalid_response' });
  expect(fake.calls).toHaveLength(2);
});
