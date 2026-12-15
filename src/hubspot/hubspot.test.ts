import { describe, expect, test } from 'vitest';
import { hubspot } from '../catalogue/hubspot.js';
import { finishConnect, startConnect } from '../connect.js';
import { GrantRevoked } from '../errors.js';
import { exchangeCode, refreshGrant, revokeGrant } from '../oauth.js';
import { fakeFetch } from '../testing.js';
import { fakeHubSpot, type HubSpotFakeData } from './fake.js';
import { changedRecords, hubspotClient, parseEmailHeaders } from './hubspot.js';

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
    let portal: HubSpotFakeData = { ...data, grantedScopes: ['oauth', 'crm.objects.contacts.read'] };
    const { fetch } = fakeFetch(fakeHubSpot(() => portal));
    const started = await startConnect(hubspot, { clientId: clientCreds.clientId, redirectUri, state: 'st1' });
    const consent = await fetch(started.url);
    const code = new URL(consent.headers.get('location') ?? '').searchParams.get('code') ?? '';
    const connected = await finishConnect(hubspot, { client: clientCreds, code, redirectUri, codeVerifier: started.codeVerifier, fetch, onRevokeFailed: () => undefined });
    expect(connected.account).toEqual({ id: '42', name: 'Portal 42' });

    const grant = connected.secret;
    expect(grant.grantedScopes).toEqual(['oauth', 'crm.objects.contacts.read']);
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

    portal = { ...data, grantedScopes: ['oauth'] };
    const refreshed = await refreshGrant(hubspot, clientCreds, grant.refreshToken ?? '', { fetch });
    expect(refreshed.grantedScopes).toEqual(['oauth']);
    portal = { ...data, grantedScopes: null };
    expect((await refreshGrant(hubspot, clientCreds, grant.refreshToken ?? '', { fetch })).grantedScopes).toBeNull();
    portal = data;
    expect(await refreshGrant(hubspot, clientCreds, grant.refreshToken ?? '', { fetch })).not.toHaveProperty('grantedScopes');
    expect(refreshed.accessToken).toBeTruthy();
    await expect(revokeGrant(hubspot, { client: clientCreds, accessToken: refreshed.accessToken, refreshToken: refreshed.refreshToken, fetch })).resolves.toBeUndefined();
    await expect(refreshGrant(hubspot, clientCreds, refreshed.refreshToken ?? '', { fetch })).rejects.toBeInstanceOf(GrantRevoked);
  });
});

test.each([
  { scopes: [], reported: true }, { scopes: ['oauth', 'crm.objects.deals.read'], reported: true },
  { scopes: undefined }, { scopes: null }, { scopes: 'oauth' }, { scopes: ['oauth', 1] },
  { scopes: ['oauth', ''] }, { scopes: ['oauth', ' read'] }, { scopes: ['read write'] }, { scopes: ['read\\write'] },
])('HubSpot distinguishes omitted, invalid and valid scopes on exchange and refresh ($scopes)', async ({ scopes, reported }) => {
  const { fetch } = fakeFetch([{ method: 'POST', url: hubspot.auth[0].tokenUrl,
    respond: () => Response.json({ access_token: 'a', scope: 'ignored', scopes }) }]);
  const { grant, extras } = await exchangeCode(hubspot, clientCreds, { code: 'code', codeVerifier: 'verifier', redirectUri, fetch });
  const refreshed = await refreshGrant(hubspot, clientCreds, 'r', { fetch });
  expect(extras).not.toHaveProperty('scopes');
  for (const result of [grant, refreshed]) {
    if (scopes === undefined) expect(result).not.toHaveProperty('grantedScopes');
    else expect(result.grantedScopes).toEqual(reported ? scopes : null);
  }
});

const apiFor = (fetch: typeof globalThis.fetch) => hubspotClient({ token: () => Promise.resolve('token'), fetch, minIntervalMs: 0 });
const activity = (id: string) => ({ id, createdAt: '2026-10-12T10:00:00Z', updatedAt: '2026-10-13T10:00:00Z',
  properties: { hs_timestamp: '2026-10-11T09:00:00Z', hs_email_subject: 'Review', hs_email_direction: null } });
const fields = ['hs_timestamp', 'hs_email_subject', 'hs_email_direction'];
const associationsUrl = 'https://api.hubapi.com/crm/associations/2026-09/companies/emails/batch/read';
const reverseUrl = 'https://api.hubapi.com/crm/associations/2026-09/emails/companies/batch/read';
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
  expect(await apiFor(fake.fetch).activityAssociations(kind, 'deals', ['1', '2'])).toEqual(new Map([['1', []], ['2', ['30']]]));
});

test('HubSpot maps the same activity links in either direction and follows each reverse cursor in the fake', async () => {
  const ids = Array.from({ length: 1001 }, (_, i) => String(i + 1));
  const contacts = Object.fromEntries(ids.map(id => [id, ['1', '2']]));
  const fixture = { records: [activity('1'), activity('2')], associations: { contacts, companies: { '10': ['2'] } } };
  const fake = fakeFetch(fakeHubSpot({ ...data, activities: { calls: fixture } }));
  const api = apiFor(fake.fetch);
  expect(await api.activityAssociations('calls', 'contacts', [])).toEqual(new Map());
  expect(fake.calls).toHaveLength(0);
  const contactsByCall = await api.activityAssociations('calls', 'contacts', ids);
  expect(contactsByCall.size).toBe(1001);
  expect(contactsByCall.get('1')).toEqual(ids);
  expect(contactsByCall.get('2')).toEqual(ids);
  expect(contactsByCall.get('1001')).toEqual([]);
  expect(fake.calls.map(call => (JSON.parse(call.body) as { inputs: unknown[] }).inputs.length)).toEqual([1000, 1, 2, 2]);
  expect((await api.recordActivities('companies', 'calls', ['10'], fields)).get('10')).toEqual([activity('2')]);
  expect((await api.activityAssociations('calls', 'companies', ['2'])).get('2')).toEqual(['10']);
});

test('HubSpot keeps every distinct reverse link across reordered pages and maps an omitted source to no links', async () => {
  const pages = [[links('2', [11], 'a'), links('1', ['10', 10], 'a')], [links('1', [11], 'b+/='), links('2', ['11', 12])], [links('1', [10, 12])]];
  const fake = fakeFetch([{ method: 'POST', url: reverseUrl, respond: () => Response.json({ status: 'COMPLETE', results: pages.shift() }) }]);
  expect(await apiFor(fake.fetch).activityAssociations('emails', 'companies', ['1', '2', '1', '3']))
    .toEqual(new Map([['1', ['10', '11', '12']], ['2', ['11', '12']], ['3', []]]));
  expect(fake.calls.map(call => JSON.parse(call.body) as unknown)).toEqual([
    { inputs: [{ id: '1' }, { id: '2' }, { id: '3' }] },
    { inputs: [{ id: '2', after: 'a' }, { id: '1', after: 'a' }] },
    { inputs: [{ id: '1', after: 'b+/=' }] },
  ]);
});

test.each([
  { results: [links('1', [10], 'repeat')] }, { results: [] }, { results: [links('2', [10])] },
  { results: [links('1', [10]), links('1', [11])] }, { results: [links('1', [''])] }, { results: [links('1', [' '])] },
  { results: [links('1', [11], ' ')] },
  { results: [links('1', [Number.MAX_SAFE_INTEGER + 1])] }, { results: [{ ...links('1', [10]), paging: { next: {} } }] },
  { results: [links('1', [10])], status: 'PROCESSING' }, { results: [links('1', [10])], numErrors: 1 },
  { results: [links('1', [10])], errors: [{}] }, { results: [links('1', [10])], httpStatus: 207 },
])('HubSpot rejects a partial, malformed or looping reverse continuation', async body => {
  let first = true;
  const fake = fakeFetch([{ url: reverseUrl, respond: () => {
    if (first) { first = false; return Response.json({ status: 'COMPLETE', results: [links('1', [9], 'repeat')] }); }
    return Response.json({ status: 'COMPLETE', ...body }, { status: 'httpStatus' in body ? body.httpStatus : 200 });
  } }]);
  await expect(apiFor(fake.fetch).activityAssociations('emails', 'companies', ['1'])).rejects.toMatchObject({ code: 'invalid_response' });
  expect(fake.calls).toHaveLength(2);
});

test('HubSpot rejects a reverse link for a source outside the current request batch', async () => {
  const ids = Array.from({ length: 1001 }, (_, i) => String(i + 1));
  const pages = [[links('1001', [10])], []];
  const fake = fakeFetch([{ url: reverseUrl, respond: () => Response.json({ status: 'COMPLETE', results: pages.shift() }) }]);
  await expect(apiFor(fake.fetch).activityAssociations('emails', 'companies', ids)).rejects.toMatchObject({ code: 'invalid_response' });
  expect(fake.calls).toHaveLength(1);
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
  await expect(api.activityAssociations('notes' as 'emails', 'deals', ['1'])).rejects.toThrow('object_invalid');
  await expect(api.activityAssociations('calls', 'tickets' as 'deals', ['1'])).rejects.toThrow('object_invalid');
  expect(fake.calls).toHaveLength(0);
});

test('HubSpot rejects a dropped association continuation', async () => {
  const pages = [[links('10', [], 'next')], []];
  const fake = fakeFetch([{ url: associationsUrl, respond: () => Response.json({ status: 'COMPLETE', results: pages.shift() }) }]);
  await expect(apiFor(fake.fetch).recordActivities('companies', 'emails', ['10'], fields)).rejects.toMatchObject({ code: 'invalid_response' });
  expect(fake.calls).toHaveLength(2);
});

test('HubSpot builds both activity maps from the IDs submitted before the caller reuses the array', async () => {
  const fake = fakeFetch(fakeHubSpot({ ...data, activities: {
    calls: { records: [activity('7')], associations: { deals: { '10': ['7'] } } },
  } }));
  const api = apiFor(fake.fetch);
  const ids = ['7', '7'];
  const reverse = api.activityAssociations('calls', 'deals', ids);
  ids.splice(0, 2, '10');
  const forward = api.recordActivities('deals', 'calls', ids, fields);
  ids[0] = '8';
  expect(await reverse).toEqual(new Map([['7', ['10']]]));
  expect(await forward).toEqual(new Map([['10', [activity('7')]]]));
});

describe('HubSpot email headers', () => {
  const headers = { from: { email: ' Alex@Example.com ' }, to: [{ email: 'Casey Lane<Casey+work@example.com>' }], cc: [], bcc: [] };
  const read = (overrides: Record<string, unknown>) => parseEmailHeaders(JSON.stringify({ ...headers, ...overrides }));

  test.each([
    '"bcc":[{"email":"blind@example.com"}],"bcc":[]',
    '"b\\u0063c":[{"email":"blind@example.com"}],"bcc":[]',
    '"sender":{"email":"other@example.com"},"sender":{"email":"alex@example.com"},"bcc":[]',
    '"bcc":[],"from":{"email":"other@example.com","email":"alex@example.com"}',
  ])('refuses ambiguous participant fields in %s', part => {
    const from = part.includes('"from"') ? '' : '"from":{"email":"alex@example.com"},';
    const result = parseEmailHeaders('{' + from + '"to":[{"email":"casey@example.com"}],"cc":[],' + part + '}');
    expect(result.complete).toBe(false);
    expect(JSON.stringify(result)).not.toContain('blind@example.com');
  });

  test('ignores punctuation and quoted field names inside strings and accepts separate recipients', () => {
    const recipient = { email: 'other@example.com', firstName: 'Alex "bcc": { }' };
    expect(read({ cc: [recipient, recipient] }).complete).toBe(true);
  });

  test('normalizes ordinary addresses and recognizes an optional matching sender', () => {
    expect(read({})).toEqual({ complete: true, from: 'alex@example.com', sender: null, to: ['casey+work@example.com'], cc: [], bccCount: 0 });
    expect(read({ sender: { email: '"Lane, Alex" <alex@example.com>' } })).toMatchObject({ complete: true, sender: 'alex@example.com' });
  });

  test('preserves duplicate and group recipients but returns only a count for blind copies', () => {
    const result = read({ to: [...headers.to, ...headers.to], cc: [{ email: 'Other@example.com' }], bcc: [{ email: 'blind@example.com' }] });
    expect(result).toEqual({ complete: true, from: 'alex@example.com', sender: null, to: ['casey+work@example.com', 'casey+work@example.com'],
      cc: ['other@example.com'], bccCount: 1 });
    expect(read({ bcc: [{ email: 'blind@example.com' }, null] })).toMatchObject({ complete: false, bccCount: 2 });
  });

  test.each([undefined, null, '', 'not json', 'null', '[]', '{}', '{"from":'])('missing or malformed headers give no known participants (%s)', value => {
    expect(parseEmailHeaders(value)).toEqual({ complete: false, from: null, sender: null, to: null, cc: null, bccCount: null });
  });

  test('distinguishes a missing or malformed list from an explicit empty one', () => {
    expect(read({ to: undefined, cc: null, bcc: {} })).toMatchObject({ complete: false, to: null, cc: null, bccCount: null });
    expect(read({ to: [] })).toMatchObject({ complete: true, to: [], cc: [], bccCount: 0 });
    for (const key of ['from', 'to', 'cc', 'bcc']) expect(read({ [key]: undefined }).complete).toBe(false);
  });

  test('refuses sender conflicts, invalid senders and multiple authors', () => {
    expect(read({ sender: { email: 'team@example.com' } })).toMatchObject({ complete: false, from: 'alex@example.com', sender: 'team@example.com' });
    expect(read({ sender: {} }).complete).toBe(false);
    expect(read({ sender: null }).complete).toBe(false);
    expect(read({ from: [headers.from] })).toMatchObject({ complete: false, from: null });
  });

  test.each(['', 'two@@example.com', '.bad@example.com', 'x@-invalid.example', 'first@example.com, second@example.com',
    'one@example.com <two@example.com>', '<one@example.com> <two@example.com>', 'To\r\n<two@example.com>', 'x'.repeat(65) + '@example.com'])
    ('keeps evidence of a malformed address in each ordinary list (%s)', email => {
      expect(read({ to: [...headers.to, { email }, null], cc: [{ email }] }))
        .toMatchObject({ complete: false, to: ['casey+work@example.com', null, null], cc: [null] });
    });
});
