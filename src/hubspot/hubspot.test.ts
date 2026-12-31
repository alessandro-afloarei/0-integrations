import { describe, expect, test, vi } from 'vitest';
import { hubspot } from '../catalogue/hubspot.js';
import { client } from '../client.js';
import { finishConnect, startConnect } from '../connect.js';
import { GrantRevoked, ProviderHttpError } from '../errors.js';
import { exchangeCode, refreshGrant, revokeGrant } from '../oauth.js';
import type { Checkpoint } from '../paging.js';
import { recordHash } from '../sync-records.js';
import type { StreamPage } from '../sync-source.js';
import { fakeFetch, type Route } from '../testing.js';
import { fakeHubSpot, type HubSpotFakeData } from './fake.js';
import { changedRecords, hubspotClient, hubspotCrm, parseEmailHeaders, type HubSpotObject, type HubSpotRecord } from './hubspot.js';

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

// Answers carry a time, as a provider's do: a minute ahead of the clock here unless a test sets one, so the clock here bounds when a pass began.
const dated = (fetch: typeof globalThis.fetch): typeof globalThis.fetch => async (...sent) => {
  const response = await fetch(...sent);
  if (!response.headers.has('date')) response.headers.set('date', new Date(Date.now() + 60_000).toUTCString());
  return response;
};

describe('the HubSpot source', () => {
  type BatchRead = { inputs: { id: string }[]; properties: string[] };
  type Search = { filterGroups?: { filters: { propertyName: string; operator: string; value: string }[] }[]; sorts: unknown[]; properties: string[]; limit: number };
  const record = (id: number, properties: HubSpotRecord['properties'] = {}, updatedAt = '2026-01-01T09:58:00.000Z'): HubSpotRecord => ({ id: String(id), properties, updatedAt });
  const records = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, at) => record(from + at));
  const read = async (routes: readonly Route[], { object = 'contacts', from = null, signal = new AbortController().signal, ...options }:
  { object?: HubSpotObject | 'notes' | 'tasks' | 'activities'; from?: Checkpoint | null; signal?: AbortSignal } & Parameters<typeof hubspotCrm>[0] = {}) => {
    const fake = fakeFetch(routes), pages: StreamPage[] = [];
    const api = client(hubspot, { token: 'token', fetch: dated(fake.fetch) });
    for await (const page of hubspotCrm(options).streams[object].pages(api, { args: {}, from, lookbackMs: 300_000, signal })) pages.push(page);
    const sent = (path: string) => fake.calls.filter(call => call.url.endsWith(path)).map(call => JSON.parse(call.body) as unknown);
    return { pages, searches: sent('/search') as Search[], reads: sent('/batch/read') as BatchRead[], raw: pages.flatMap(page => page.raw) as HubSpotRecord[], paths: fake.calls.map(call => `${call.method} ${new URL(call.url).pathname}`) };
  };
  const filtersOf = (searches: readonly Search[]) => searches.map(search => search.filterGroups?.flatMap(group => group.filters));
  const after = (value: string) => ({ propertyName: 'hs_object_id', operator: 'GT', value });
  const changedFrom = (time: string, propertyName = 'lastmodifieddate') => ({ propertyName, operator: 'GTE', value: String(Date.parse(time)) });

  test('it has six streams that read changes, and the owners and the stages, read in full each time, at five searches a second', () => {
    const { streams, wakes, ...source } = hubspotCrm();
    expect(source).toEqual({ entry: hubspot, fieldAt: expect.any(Function) as unknown, custom: expect.any(Function) as unknown, minIntervalMs: 200 });
    expect(wakes).toBeTypeOf('function');
    expect(Object.entries(streams).map(([name, { changes, stable }]) => [name, changes, stable]))
      .toEqual([['contacts', true, false], ['companies', true, false], ['deals', true, false], ['owners', false, false], ['stages', false, true], ['notes', true, false], ['tasks', true, false], ['activities', true, false]]);
  });

  const woken = (...events: unknown[]) => hubspotCrm().wakes?.(events);

  test('a webhook wakes, for each account it names, the streams of the objects its events are about', () => {
    // As HubSpot's webhooks page has an event, and one of each object a subscription can name before the dot.
    expect(woken({ objectId: 1246965, propertyName: 'lifecyclestage', propertyValue: 'subscriber', changeSource: 'ACADEMY', eventId: 3816279340, subscriptionId: 25,
      portalId: 33, appId: 1160452, occurredAt: 1462216307945, subscriptionType: 'contact.propertyChange', attemptNumber: 0 })).toEqual([{ account: '33', streams: ['contacts'] }]);
    expect(woken({ portalId: 33, subscriptionType: 'company.creation' }, { portalId: 44, subscriptionType: 'deal.deletion' }, { portalId: 33, subscriptionType: 'deal.merge' },
      { portalId: 33, subscriptionType: 'company.associationChange' })).toEqual([{ account: '33', streams: ['companies', 'deals'] }, { account: '44', streams: ['deals'] }]);
    // A generic subscription names the object by its type id. A call and a meeting are both activities.
    for (const [objectTypeId, stream] of [['0-1', 'contacts'], ['0-2', 'companies'], ['0-3', 'deals'], ['0-46', 'notes'], ['0-27', 'tasks'], ['0-48', 'activities'], ['0-47', 'activities']]) {
      expect(woken({ portalId: 33, subscriptionType: 'object.propertyChange', objectTypeId }), objectTypeId).toEqual([{ account: '33', streams: [stream] }]);
    }
    // A generic change of an association has the types of its two sides, as when a deal is put on a contact, and wakes both.
    expect(woken({ portalId: 33, subscriptionType: 'object.associationChange', fromObjectTypeId: '0-3', toObjectTypeId: '0-1', associationTypeId: 3, associationCategory: 'HUBSPOT_DEFINED' }))
      .toEqual([{ account: '33', streams: ['deals', 'contacts'] }]);
    expect(woken({ portalId: 33, subscriptionType: 'object.associationChange', fromObjectTypeId: '0-5', toObjectTypeId: '0-2' })).toEqual([{ account: '33', streams: ['companies'] }]);
    // The example on the same page names the kind `eventType`, and an account read from text is the same account.
    expect(woken({ portalId: '33', eventType: 'contact.creation' })).toEqual([{ account: '33', streams: ['contacts'] }]);
  });

  test('a webhook about what no stream reads, or with no account, wakes nothing', () => {
    expect(woken({ portalId: 33, subscriptionType: 'ticket.creation' }, { portalId: 33, subscriptionType: 'object.creation', objectTypeId: '0-49' },
      { portalId: 33, subscriptionType: 'object.creation' }, { portalId: 33, subscriptionType: 'ticket.creation', objectTypeId: '0-3' },
      { portalId: 33, subscriptionType: 'ticket.associationChange', fromObjectTypeId: '0-3', toObjectTypeId: '0-1' },
      { portalId: 33, subscriptionType: 'conversation.newMessage' }, { portalId: 33, subscriptionType: 'constructor.creation' }, { portalId: 33, subscriptionType: 'contacts' },
      { portalId: 33 }, { subscriptionType: 'contact.creation' }, { portalId: null, subscriptionType: 'contact.creation' }, 'contact.creation', null)).toEqual([]);
    for (const body of [undefined, null, 'text', { portalId: 33, subscriptionType: 'contact.creation' }]) expect(hubspotCrm().wakes?.(body)).toEqual([]);
  });

  test('a kind of record the account made is searched by its type id and read with every property, as the others are, and a name that is no type id has no stream', async () => {
    const cars = [record(1, { make: 'Nissan', price: '' }), record(2, { make: 'Ford' }, '2025-01-01T00:00:00.000Z')], routes = fakeHubSpot({ ...data, customObjects: { '2-3465404': { name: 'car', label: 'Cars', records: cars, properties: ['make', 'price', 'hs_v2_time_in_current_stage'] } } });
    const pagesOf = async (from: Checkpoint | null) => {
      const fake = fakeFetch(routes), pages: StreamPage[] = [];
      for await (const page of hubspotCrm({ properties: { contacts: ['email'] } }).custom('2-3465404')?.pages(client(hubspot, { token: 'token', fetch: dated(fake.fetch) }), { args: {}, from, lookbackMs: 300_000, signal: new AbortController().signal }) ?? []) pages.push(page);
      return { raw: pages.flatMap(page => page.raw), next: pages.at(-1)?.next, asked: fake.calls.map(({ method, url, body }) => [`${method} ${new URL(url).pathname}`, body === '' ? null : JSON.parse(body) as unknown]) };
    };
    const full = await pagesOf(null), sorts = [{ propertyName: 'hs_object_id', direction: 'ASCENDING' }];
    expect(full.raw).toEqual([{ ...cars[0], properties: { make: 'Nissan' } }, cars[1]]);
    expect(full.asked).toEqual([['POST /crm/objects/2026-09/2-3465404/search', { sorts, properties: [], limit: 200 }], ['GET /crm/properties/2026-09/2-3465404', null],
      ['POST /crm/objects/2026-09/2-3465404/batch/read', { inputs: [{ id: '1' }, { id: '2' }], properties: ['make', 'price'] }]]);
    expect(full.next).toMatchObject({ page: null });
    const changed = await pagesOf({ page: null, since: '2026-01-01T10:00:00Z' });
    expect(changed.asked[0]?.[1]).toMatchObject({ filterGroups: [{ filters: [changedFrom('2026-01-01T09:55:00Z', 'hs_lastmodifieddate')] }] });
    expect(changed.raw).toHaveLength(1);
    for (const name of ['', 'cars', 'p33_cars', '0-1', '2-', '2-1/../0-1', 'contacts/2-1', '2-1?x', '2-1\n', 'contacts']) expect([name, hubspotCrm().custom(name)]).toEqual([name, undefined]);
  });

  test('a webhook about a kind of record the account made wakes its stream', () => {
    expect(woken({ portalId: 33, subscriptionType: 'object.creation', objectTypeId: '2-3465404' }, { portalId: 33, subscriptionType: 'object.associationChange', fromObjectTypeId: '2-3465404', toObjectTypeId: '0-1' }))
      .toEqual([{ account: '33', streams: ['custom:2-3465404', 'contacts'] }]);
  });

  const owner = (n: number, archived = false) => ({ id: `o${String(n)}`, email: `rep${String(n)}@co.test`, firstName: 'Rep', lastName: String(n), archived });
  const owners = (count: number) => Array.from({ length: count }, (_, at) => owner(at + 1));
  const readOwners = async (routes: readonly Route[], from: Checkpoint | null = null) => {
    const fake = fakeFetch(routes), pages: StreamPage[] = [];
    const api = client(hubspot, { token: 'token', fetch: fake.fetch });
    for await (const page of hubspotCrm().streams.owners.pages(api, { args: {}, from, lookbackMs: 300_000, signal: new AbortController().signal })) pages.push(page);
    return { pages, asked: fake.calls.map(({ url }) => new URL(url).search) };
  };

  const sales = { id: 'default', label: 'Sales', displayOrder: 0, archived: false }, partners = { id: '7', label: 'Partners', displayOrder: 1, archived: false };
  const stage = (id: string, probability: string) => ({ id, label: `Stage ${id}`, displayOrder: 0, metadata: { probability }, archived: false });
  const readStages = async (pipelines: unknown, args: Record<string, unknown> = {}) => {
    const fake = fakeFetch([{ method: 'GET', url: 'https://api.hubapi.com/crm/pipelines/2026-09/deals', respond: () => Response.json({ results: pipelines }) }]), pages: StreamPage[] = [];
    const api = client(hubspot, { token: 'token', fetch: fake.fetch });
    for await (const page of hubspotCrm().streams.stages.pages(api, { args, from: null, lookbackMs: 300_000, signal: new AbortController().signal })) pages.push(page);
    return { pages, asked: fake.calls.length };
  };

  test('one request has the stages of every deal pipeline, each stored with its pipeline beside it, and ends the pass', async () => {
    const pipelines = [{ ...sales, stages: [stage('qualified', '0.2'), stage('closedwon', '1.0')] }, { ...partners, stages: [stage('70', '0.1')] }, { id: 'empty', label: 'Empty', stages: [] }];
    expect(await readStages(pipelines)).toEqual({ asked: 1, pages: [{ next: null, done: true,
      raw: [{ ...stage('qualified', '0.2'), pipeline: sales }, { ...stage('closedwon', '1.0'), pipeline: sales }, { ...stage('70', '0.1'), pipeline: partners }] }] });
    expect((await readStages([])).pages).toEqual([{ raw: [], next: null, done: true }]);
    // The fake account answers its pipelines as given.
    const fake = fakeFetch(fakeHubSpot({ ...data, pipelines })), pages: StreamPage[] = [];
    for await (const page of hubspotCrm().streams.stages.pages(client(hubspot, { token: 'token', fetch: fake.fetch }), { args: {}, from: null, lookbackMs: 0, signal: new AbortController().signal })) pages.push(page);
    expect(pages.flatMap(page => page.raw)).toHaveLength(3);
  });

  test('the stages take no arguments, and an answer with one stage id twice, or a stage or a pipeline with no id, is refused', async () => {
    await expect(readStages([], { pipeline: 'default' })).rejects.toThrow(new TypeError('args_unsupported: stages'));
    for (const pipelines of [[{ ...sales, stages: [stage('new', '0.1')] }, { ...partners, stages: [stage('new', '0.2')] }], [{ ...sales, stages: [{ label: 'New' }] }],
      [{ ...sales, stages: [{ id: '' }] }], [{ label: 'Sales', stages: [] }], [{ ...sales }], {}]) {
      await expect(readStages(pipelines)).rejects.toThrow(ProviderHttpError);
    }
  });

  test('every pass reads all the owners, a hundred at a time: the live ones, then the archived ones', async () => {
    const archived = [owner(900, true), owner(901, true)];
    const { pages, asked } = await readOwners(fakeHubSpot({ ...data, owners: [...archived, ...owners(250)] }));
    expect(asked).toEqual(['?limit=100&archived=false', '?limit=100&archived=false&after=100', '?limit=100&archived=false&after=200', '?limit=100&archived=true']);
    expect(pages.map(({ raw, next, done }) => [raw.length, next, done]))
      .toEqual([[100, { page: 'false:100' }, false], [100, { page: 'false:200' }, false], [50, { page: 'true:' }, false], [2, null, true]]);
    expect(pages.flatMap(page => page.raw)).toEqual([...owners(250), ...archived]);
  });

  test('a pass over the owners goes on from its bookmark in either list, and an account with no owner ends after both', async () => {
    const routes = fakeHubSpot({ ...data, owners: [...owners(150), owner(900, true)] });
    expect((await readOwners(routes, { page: 'false:100' })).asked).toEqual(['?limit=100&archived=false&after=100', '?limit=100&archived=true']);
    expect((await readOwners(routes, { page: 'true:' })).pages).toEqual([{ raw: [owner(900, true)], next: null, done: true }]);
    expect((await readOwners(fakeHubSpot({ ...data, owners: [] }))).pages).toEqual([{ raw: [], next: { page: 'true:' }, done: false }, { raw: [], next: null, done: true }]);
    // A bookmark in the archived list stays in it.
    const former = await readOwners(fakeHubSpot({ ...data, owners: Array.from({ length: 150 }, (_, at) => owner(at + 1, true)) }), { page: 'true:' });
    expect(former.pages.map(({ raw, next, done }) => [raw.length, next, done])).toEqual([[100, { page: 'true:100' }, false], [50, null, true]]);
    expect(former.asked).toEqual(['?limit=100&archived=true', '?limit=100&archived=true&after=100']);
  });

  test('the owners take no arguments, and refuse a bookmark that is not theirs, an owner with no id and a cursor that comes back', async () => {
    const fake = fakeFetch([]), api = client(hubspot, { token: 'token', fetch: fake.fetch });
    const pages = hubspotCrm().streams.owners.pages(api, { args: { email: 'a@example.com' }, from: null, lookbackMs: 0, signal: new AbortController().signal });
    await expect(pages[Symbol.asyncIterator]().next()).rejects.toThrow(new TypeError('args_unsupported: owners'));
    expect(fake.calls).toEqual([]);
    for (const page of ['200', 'maybe:', 'not-true:1', '']) await expect(readOwners([], { page })).rejects.toThrow(new TypeError('from_invalid'));
    const answering = (body: unknown): Route[] => [{ method: 'GET', url: () => true, respond: () => Response.json(body) }];
    for (const results of [[{ email: 'rep@co.test' }], [{ id: '' }], {}]) await expect(readOwners(answering({ results }))).rejects.toThrow(ProviderHttpError);
    await expect(readOwners(answering({ results: [owner(1)], paging: { next: { after: '1' } } }))).rejects.toMatchObject({ code: 'invalid_response', detail: 'cursor_repeated' });
  });

  test('arguments given to a stream, which takes none, are refused before anything is asked', async () => {
    const fake = fakeFetch([]), api = client(hubspot, { token: 'token', fetch: fake.fetch });
    const pages = hubspotCrm().streams.contacts.pages(api, { args: { email: 'a@example.com' }, from: null, lookbackMs: 0, signal: new AbortController().signal });
    await expect(pages[Symbol.asyncIterator]().next()).rejects.toThrow(new TypeError('args_unsupported: contacts'));
    expect(fake.calls).toEqual([]);
  });

  test('a full pass pages by ascending id and ends with a bookmark that a changes pass can start from', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:00:01.900Z'));
    try {
      const { pages, searches, reads, raw } = await read(fakeHubSpot({ ...data, contacts: records(1, 450) }));
      const started = '2026-01-02T00:00:00Z';
      expect(pages.map(page => page.raw.length)).toEqual([200, 200, 50]);
      expect(pages.map(({ next, done }) => ({ next, done }))).toEqual([{ next: { page: '200', started }, done: false },
        { next: { page: '400', started }, done: false }, { next: { page: null, since: started }, done: true }]);
      expect(filtersOf(searches)).toEqual([undefined, [after('200')], [after('400')]]);
      expect(searches.map(({ sorts, limit, properties }) => ({ sorts, limit, properties }))).toEqual(Array(3).fill({ sorts: [{ propertyName: 'hs_object_id', direction: 'ASCENDING' }], limit: 200, properties: [] }));
      expect(reads.map(({ inputs }) => inputs.length)).toEqual([100, 100, 100, 100, 50]);
      expect([reads.flatMap(({ inputs }) => inputs.map(({ id }) => id)), raw.map(({ id }) => id)]).toEqual(Array(2).fill(records(1, 450).map(({ id }) => id)));
    } finally { clock.mockRestore(); }
  });

  test('an empty stream gives one empty page that ends the pass, and reads no record', async () => {
    const { pages, paths } = await read(fakeHubSpot({ ...data, contacts: [] }));
    expect(pages).toEqual([{ raw: [], done: true, next: { page: null, since: expect.stringMatching(/Z$/u) as string } }]);
    expect(paths).toEqual(['POST /crm/objects/2026-09/contacts/search']);
  });

  test('an idle changes pass asks only the search, and a pass of many pages asks for the property list once', async () => {
    expect((await read(fakeHubSpot({ ...data, contacts: [] }), { from: { page: null, since: '2026-01-01T10:00:00Z' } })).paths).toEqual(['POST /crm/objects/2026-09/contacts/search']);
    const { pages, paths } = await read(fakeHubSpot({ ...data, contacts: records(1, 450) }));
    expect([pages.length, paths.filter(path => path.startsWith('GET /crm/properties/'))]).toEqual([3, ['GET /crm/properties/2026-09/contacts']]);
  });

  test.each([['ahead of', '2026-01-02T00:00:00.000Z', '2026-01-01T23:59:59Z'], ['behind', '2026-01-02T00:20:00.000Z', '2026-01-02T00:09:59Z']])(
    'a pass read by a worker whose clock is %s that of HubSpot begins at the earlier of the two times', async (_, providers, started) => {
      const clocks = [vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:10:00.000Z')), vi.spyOn(performance, 'now').mockReturnValue(1000)];
      // Each later answer has a later date, and the first one counts.
      let answers = 0;
      const dated = fakeHubSpot({ ...data, contacts: records(1, 201) }).map((route): Route => ({ ...route, respond: async request => {
        const { status, body } = await route.respond(request);
        return new Response(body, { status, headers: { 'content-type': 'application/json', date: new Date(Date.parse(providers) + answers++ * 60_000).toUTCString() } });
      } }));
      try {
        const { pages } = await read(dated);
        expect(pages.map(({ next }) => next)).toEqual([{ page: '200', started }, { page: null, since: started }]);
      } finally { for (const clock of clocks) clock.mockRestore(); }
    });

  test.each([['contacts', 'lastmodifieddate'], ['companies', 'hs_lastmodifieddate'], ['deals', 'hs_lastmodifieddate'], ['notes', 'hs_lastmodifieddate']] as const)('a changes pass over %s filters %s from the saved time minus the lookback', async (object, property) => {
    const rows = [record(1, {}, '2026-01-01T09:54:59.000Z'), record(2)];
    const { raw, searches } = await read(fakeHubSpot({ ...data, [object]: rows }), { object, from: { page: null, since: '2026-01-01T10:00:00Z' } });
    expect(filtersOf(searches)).toEqual([[changedFrom('2026-01-01T09:55:00Z', property)]]);
    expect(raw.map(({ id }) => id)).toEqual(['2']);
  });

  test('the notes are read as the three objects are: found by search under their own paths, with every property of the account or the named ones', async () => {
    const notes = [record(1, { hs_note_body: '<p>Called Ana</p>', hubspot_owner_id: '77', hs_attachment_ids: null }), record(2, { hs_note_body: 'Sent the offer' })];
    const { raw, reads, paths } = await read(fakeHubSpot({ ...data, notes }), { object: 'notes' });
    expect(paths).toEqual(['POST /crm/objects/2026-09/notes/search', 'GET /crm/properties/2026-09/notes', 'POST /crm/objects/2026-09/notes/batch/read']);
    expect(reads.map(({ properties }) => properties)).toEqual([['hs_note_body', 'hubspot_owner_id', 'hs_attachment_ids']]);
    expect(raw).toEqual([{ ...notes[0], properties: { hs_note_body: '<p>Called Ana</p>', hubspot_owner_id: '77' } }, notes[1]]);
    const named = await read(fakeHubSpot({ ...data, notes }), { object: 'notes', properties: { notes: ['hs_note_body'] } });
    expect([named.paths.length, named.reads[0]?.properties]).toEqual([2, ['hs_note_body']]);
    // An account with no note, and a fake given none, has an empty stream.
    expect((await read(fakeHubSpot(data), { object: 'notes' })).pages).toEqual([{ raw: [], done: true, next: { page: null, since: expect.any(String) as unknown } }]);
  });

  test('the tasks are read as the three objects are, under their own paths, and a changes pass filters them by their own time of change', async () => {
    const task = (id: number, properties: HubSpotRecord['properties'], updatedAt = '2026-01-01T09:58:00.000Z') => ({ ...record(id, properties, updatedAt), createdAt: '2026-01-01T08:00:00.000Z' });
    const tasks = [task(1, { hs_task_subject: 'Call Ana', hs_task_status: 'NOT_STARTED', hs_task_body: null }), task(2, { hs_task_subject: 'Old', hs_task_status: 'COMPLETED' }, '2026-01-01T09:54:59.000Z')];
    const routes = fakeHubSpot({ ...data, activities: { tasks: { records: tasks, associations: {} } } });
    const { raw, reads, paths } = await read(routes, { object: 'tasks' });
    expect(paths).toEqual(['POST /crm/objects/2026-09/tasks/search', 'GET /crm/properties/2026-09/tasks', 'POST /crm/objects/2026-09/tasks/batch/read']);
    expect(reads.map(({ properties }) => properties)).toEqual([['hs_task_subject', 'hs_task_status', 'hs_task_body']]);
    expect(raw).toEqual([{ ...tasks[0], properties: { hs_task_subject: 'Call Ana', hs_task_status: 'NOT_STARTED' } }, tasks[1]]);
    const changed = await read(routes, { object: 'tasks', from: { page: null, since: '2026-01-01T10:00:00Z' } });
    expect(filtersOf(changed.searches)).toEqual([[changedFrom('2026-01-01T09:55:00Z', 'hs_lastmodifieddate')]]);
    expect(changed.raw.map(({ id }) => id)).toEqual(['1']);
    expect((await read(fakeHubSpot(data), { object: 'tasks' })).raw).toEqual([]);
  });

  const engagement = (id: number, properties: HubSpotRecord['properties'] = {}, updatedAt = '2026-01-01T09:58:00.000Z') => ({ ...record(id, properties, updatedAt), createdAt: '2026-01-01T08:00:00.000Z' });
  const engagements = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => engagement(from + index));
  const withActivities = (calls: readonly ReturnType<typeof engagement>[], meetings: readonly ReturnType<typeof engagement>[]) =>
    fakeHubSpot({ ...data, activities: { calls: { records: calls, associations: {} }, meetings: { records: meetings, associations: {} } } });

  test('the activities are the calls and then the meetings, each stored with the object it is, under a bookmark that names the object', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:00:01.900Z'));
    try {
      const calls = engagements(1, 250), meetings = [engagement(900, { hs_meeting_title: 'Kick-off' })], started = '2026-01-02T00:00:00Z';
      const { pages, raw, paths } = await read(withActivities(calls, meetings), { object: 'activities' });
      expect(pages.map(({ raw: records, next, done }) => [records.length, next, done])).toEqual([[200, { page: 'calls:200', started }, false], [50, { page: 'meetings:', started }, false],
        [1, { page: null, since: started }, true]]);
      expect(raw).toEqual([...calls.map(call => ({ ...call, object: 'calls' })), { ...meetings[0], object: 'meetings' }]);
      expect(paths.filter(path => path.endsWith('/search'))).toEqual(['POST /crm/objects/2026-09/calls/search', 'POST /crm/objects/2026-09/calls/search', 'POST /crm/objects/2026-09/meetings/search']);
      expect(paths.filter(path => path.startsWith('GET'))).toEqual(['GET /crm/properties/2026-09/calls', 'GET /crm/properties/2026-09/meetings']);
      // An account with neither has two empty pages, one for each object.
      expect((await read(fakeHubSpot(data), { object: 'activities' })).pages).toEqual([{ raw: [], done: false, next: { page: 'meetings:', started } }, { raw: [], done: true, next: { page: null, since: started } }]);
    } finally { clock.mockRestore(); }
  });

  test('a pass over the activities goes on from its bookmark in either object with the time it began, and a changes pass filters both by their time of change', async () => {
    const routes = withActivities([...engagements(1, 250), engagement(251, {}, '2026-01-01T09:54:59.000Z')], [engagement(900), engagement(901, {}, '2026-01-01T09:54:59.000Z')]);
    const from = { started: '2026-01-01T11:00:00Z', since: '2026-01-01T10:00:00Z' }, changed = changedFrom('2026-01-01T09:55:00Z', 'hs_lastmodifieddate');
    const inCalls = await read(routes, { object: 'activities', from: { ...from, page: 'calls:200' } });
    expect(filtersOf(inCalls.searches)).toEqual([[changed, after('200')], [changed]]);
    expect(inCalls.pages.map(({ raw: records, next }) => [(records as HubSpotRecord[]).map(({ id }) => id), next])).toEqual([[engagements(201, 250).map(({ id }) => id), { ...from, page: 'meetings:' }],
      [['900'], { page: null, since: from.started }]]);
    const inMeetings = await read(routes, { object: 'activities', from: { ...from, page: 'meetings:' } });
    expect(inMeetings.paths.filter(path => path.endsWith('/search'))).toEqual(['POST /crm/objects/2026-09/meetings/search']);
    // The start of an object asks for no id to go on from.
    expect(filtersOf(inMeetings.searches)).toEqual([[changed]]);
    expect(inMeetings.raw.map(({ id }) => id)).toEqual(['900']);
    // The properties to read can be named for each object.
    const named = await read(routes, { object: 'activities', properties: { calls: ['hs_call_title'], meetings: ['hs_meeting_title'] } });
    expect([named.paths.filter(path => path.startsWith('GET')), named.reads.map(({ properties }) => properties)]).toEqual([[], [['hs_call_title'], ['hs_call_title'], ['hs_call_title'], ['hs_meeting_title']]]);
  });

  test('a stream of one object sends its bookmark as it is, an empty one too, and never reads it as the start of an object', async () => {
    const { searches } = await read(fakeHubSpot({ ...data, contacts: records(1, 3) }), { from: { page: '', started: '2026-01-01T11:00:00Z' } });
    expect(filtersOf(searches)).toEqual([[after('')]]);
  });

  test('the activities take no arguments, and refuse a bookmark that names no object of theirs', async () => {
    const fake = fakeFetch([]), api = client(hubspot, { token: 'token', fetch: fake.fetch });
    const pages = hubspotCrm().streams.activities.pages(api, { args: { type: 'call' }, from: null, lookbackMs: 0, signal: new AbortController().signal });
    await expect(pages[Symbol.asyncIterator]().next()).rejects.toThrow(new TypeError('args_unsupported: activities'));
    for (const page of ['200', 'emails:', 'calls:x', 'calls', 'not calls:1', '']) await expect(read([], { object: 'activities', from: { page } })).rejects.toThrow(new TypeError('from_invalid'));
    expect(fake.calls).toEqual([]);
  });

  test('an answer with no usable date leaves the time to read changes from where it was, and a first pass with none leaves no such time', async () => {
    const routes = fakeHubSpot({ ...data, contacts: records(1, 250) }), since = '2026-01-01T09:00:00Z';
    const undated = async (from: Checkpoint | null) => {
      const api = client(hubspot, { token: 'token', fetch: fakeFetch(routes).fetch }), bookmarks: StreamPage['next'][] = [];
      for await (const { next } of hubspotCrm().streams.contacts.pages(api, { args: {}, from, lookbackMs: 300_000, signal: new AbortController().signal })) bookmarks.push(next);
      return bookmarks;
    };
    expect(await undated(null)).toEqual([{ page: '200' }, null]);
    expect(await undated({ page: null, since })).toEqual([{ page: '200', started: since, since }, { page: null, since }]);
    // A pass resumed from a bookmark with no start ends without one, whatever the later answers say.
    expect((await read(routes, { from: { page: '200' } })).pages.map(({ next }) => next)).toEqual([null]);
  });

  test('a pass resumed in the middle goes on after the saved id with the same filter, and ends with the time it began', async () => {
    const from = { page: '200', started: '2026-01-01T11:00:00Z', since: '2026-01-01T10:00:00Z' };
    const { pages, searches } = await read(fakeHubSpot({ ...data, contacts: records(1, 450) }), { from });
    expect(filtersOf(searches)).toEqual([[changedFrom('2026-01-01T09:55:00Z'), after('200')], [changedFrom('2026-01-01T09:55:00Z'), after('400')]]);
    expect(pages.map(page => [page.raw.length, page.next, page.done])).toEqual([[200, { ...from, page: '400' }, false], [50, { page: null, since: from.started }, true]]);
  });

  test('every property of the account is asked for, custom ones too, and empty values are left out of a record that is otherwise as HubSpot sent it', async () => {
    const sent = { ...record(1, { email: '', firstname: null, my_custom: 'x' }), createdAt: '2026-01-01T00:00:00.000Z', archived: false };
    const { raw, reads, paths } = await read(fakeHubSpot({ ...data, contacts: [sent], properties: { contacts: ['email', 'firstname', 'my_custom'] } }));
    expect(paths).toEqual(['POST /crm/objects/2026-09/contacts/search', 'GET /crm/properties/2026-09/contacts', 'POST /crm/objects/2026-09/contacts/batch/read']);
    expect(reads).toEqual([{ inputs: [{ id: '1' }], properties: ['email', 'firstname', 'my_custom'] }]);
    expect(raw).toEqual([{ ...sent, properties: { my_custom: 'x' } }]);
  });

  test('a list from the app is used as given, with no property request, and only for its own stream', async () => {
    const properties = { contacts: ['email'] };
    const { reads, paths } = await read(fakeHubSpot({ ...data, contacts: records(1, 201) }), { properties });
    const search = 'POST /crm/objects/2026-09/contacts/search', batchRead = 'POST /crm/objects/2026-09/contacts/batch/read';
    expect(paths).toEqual([search, batchRead, batchRead, search, batchRead]);
    expect(reads.map(sent => sent.properties)).toEqual([['email'], ['email'], ['email']]);
    expect((await read(fakeHubSpot(data), { properties, object: 'deals' })).paths).toContain('GET /crm/properties/2026-09/deals');
  });

  test('the time spent in the current stage is asked for only by a list from the app that names it', async () => {
    const names = ['dealname', 'hs_v2_time_in_current_stage', 'hs_v2_date_entered_current_stage'], routes = fakeHubSpot({ ...data, properties: { deals: names } });
    expect((await read(routes, { object: 'deals' })).reads[0]?.properties).toEqual(['dealname', 'hs_v2_date_entered_current_stage']);
    expect((await read(routes, { object: 'deals', properties: { deals: names } })).reads[0]?.properties).toEqual(names);
  });

  test('a new empty property changes no hash', async () => {
    const hashed = async (properties: HubSpotRecord['properties']) => (await read(fakeHubSpot({ ...data, contacts: [record(1, properties)] }))).raw.map(recordHash);
    const before = await hashed({ email: 'ada@example.com' });
    expect(await hashed({ email: 'ada@example.com', added: null, other: '' })).toEqual(before);
    expect(await hashed({ email: 'ada@example.com', added: 'x' })).not.toEqual(before);
  });

  // As HubSpot does, and the module's fake does not: a record has only the properties asked for, a search body of more than 3,000 characters and a batch read
  // of more than 100 ids are refused, and records are read in no order. `answer` is what a batch read says of those it found.
  const NAMES = Array.from({ length: 300 }, (_, at) => `custom_property_number_${String(at).padStart(7, '0')}`);
  const batchAnswer = (results: readonly unknown[], ...errors: unknown[]) => Response.json({ status: 'COMPLETE', results, ...errors.length && { errors, numErrors: errors.length } }, { status: errors.length ? 207 : 200 });
  const failed = (category: string, ...ids: string[]) => ({ status: 'error', category, message: 'Could not get some CONTACT objects', context: { ids } });
  const strict = (rows: readonly HubSpotRecord[], answer: (found: HubSpotRecord[]) => Response = batchAnswer): Route[] => {
    const only = (row: HubSpotRecord, names: readonly string[]) => ({ ...row, properties: Object.fromEntries(names.map(name => [name, row.properties[name] ?? null])) });
    const refused = () => Response.json({ category: 'VALIDATION_ERROR' }, { status: 400 });
    return [
      { url: 'https://api.hubapi.com/crm/properties/2026-09/contacts', respond: () => Response.json({ results: NAMES.map(name => ({ name })) }) },
      { url: 'https://api.hubapi.com/crm/objects/2026-09/contacts/search', respond: async request => {
        const body = await request.text(), search = JSON.parse(body) as Search;
        if (body.length > 3000) return refused();
        const last = Number(filtersOf([search])[0]?.find(filter => filter.propertyName === 'hs_object_id')?.value ?? 0);
        const found = rows.filter(({ id }) => Number(id) > last), results = found.slice(0, search.limit);
        return Response.json({ total: found.length, results: results.map(row => only(row, search.properties)), ...results.length < found.length && { paging: { next: { after: String(search.limit) } } } });
      } },
      { url: 'https://api.hubapi.com/crm/objects/2026-09/contacts/batch/read', respond: async request => {
        const { inputs, properties } = await request.json() as BatchRead, asked = new Set(inputs.map(({ id }) => id));
        return inputs.length > 100 ? refused() : answer(rows.filter(({ id }) => asked.has(id)).map(row => only(row, properties)).reverse());
      } }];
  };
  const full = (id: number) => record(id, Object.fromEntries(NAMES.map(name => [name, String(id)])));

  test('300 property names of 30 characters are asked for in one batch read, and the records come in the order of the search', async () => {
    const rows = Array.from({ length: 201 }, (_, at) => full(at + 1));
    const { pages, raw, searches, reads } = await read(strict(rows), { from: { page: null, since: '2026-01-01T10:00:00Z' } });
    expect(raw).toEqual(rows);
    expect(pages.map(page => page.raw.length)).toEqual([200, 1]);
    expect(filtersOf(searches)).toEqual([[changedFrom('2026-01-01T09:55:00Z')], [changedFrom('2026-01-01T09:55:00Z'), after('200')]]);
    expect(reads.map(({ inputs, properties }) => [inputs.length, properties])).toEqual([[100, NAMES], [100, NAMES], [1, NAMES]]);
  });

  const three = [full(1), full(2), full(3)], but2 = ({ id }: HubSpotRecord) => id !== '2';
  test.each<[string, (found: HubSpotRecord[]) => Response]>([
    ['is gone', found => batchAnswer(found.filter(but2), failed('OBJECT_NOT_FOUND', '2'))],
    ['is gone, with an error for each such id,', found => batchAnswer(found.filter(but2), failed('OBJECT_NOT_FOUND', '9'), failed('OBJECT_NOT_FOUND', '2'))],
    ['is answered under another id and named as not found', found => batchAnswer([...found.filter(but2), full(9)], failed('OBJECT_NOT_FOUND', '2'))],
  ])('a record that %s when its page is read is left out, and the others and the bookmark stay', async (_, answer) => {
    const { pages, raw } = await read(strict(three, answer));
    expect(raw).toEqual(three.filter(but2));
    expect(pages.at(-1)).toMatchObject({ done: true, next: { page: null } });
  });

  test('a page whose records are all gone does not end the pass', async () => {
    const rows = Array.from({ length: 201 }, (_, at) => full(at + 1));
    const { pages } = await read(strict(rows, found => (found.length === 1 ? batchAnswer(found) : batchAnswer([], failed('OBJECT_NOT_FOUND', ...found.map(({ id }) => id))))));
    expect(pages.map(({ raw, next, done }) => [raw.length, next?.page, done])).toEqual([[0, '200', false], [1, null, true]]);
  });

  test.each<[string, (found: HubSpotRecord[]) => Response]>([
    ['has another error', found => batchAnswer(found.filter(but2), failed('VALIDATION_ERROR', '2'))],
    ['has another error beside one for an id that is gone', found => batchAnswer(found.filter(but2), failed('OBJECT_NOT_FOUND', '2'), failed('INTERNAL_ERROR'))],
    ['has another error, though every record is there', found => batchAnswer(found, failed('INTERNAL_ERROR'))],
    ['names no id as not found', found => batchAnswer(found.filter(but2), { status: 'error', category: 'OBJECT_NOT_FOUND', message: 'Could not get some CONTACT objects' })],
    ['leaves an id out and does not say so', found => batchAnswer(found.filter(but2))],
    ['leaves an id out and names another one', found => batchAnswer(found.filter(but2), failed('OBJECT_NOT_FOUND', '9'))],
    ['has a record under an id that was not asked for, as for a merged one, in the place of one that was', found => batchAnswer([...found.filter(but2), full(9)])],
  ])('a batch read that %s gives no page', async (_, answer) => {
    const fake = fakeFetch(strict(three, answer)), pages: StreamPage[] = [];
    const walked = async () => {
      const api = client(hubspot, { token: 'token', fetch: fake.fetch });
      for await (const page of hubspotCrm().streams.contacts.pages(api, { args: {}, from: null, lookbackMs: 0, signal: new AbortController().signal })) pages.push(page);
    };
    await expect(walked()).rejects.toMatchObject({ code: 'invalid_response' });
    expect(pages).toEqual([]);
  });

  test('an answer that says there is more and has no record to go on from does not end the pass', async () => {
    const routes = fakeHubSpot(data).filter(route => route.url !== 'https://api.hubapi.com/crm/objects/2026-09/contacts/search');
    let asked = 0;
    await expect(read([...routes, { url: 'https://api.hubapi.com/crm/objects/2026-09/contacts/search',
      respond: () => { asked++; return Response.json({ total: 5, results: [], paging: { next: { after: '200' } } }); } }])).rejects.toMatchObject({ code: 'invalid_response' });
    // Nor does it give a page, whose bookmark would be kept.
    expect(asked).toBe(1);
  });

  test.each([
    ['says more records match than it gave, with no way to the next ones', ['1', '2'], { total: 5 }],
    ['gives its records out of the order of their ids', ['10', '9'], { total: 2 }],
    ['gives one record twice', ['9', '9'], { total: 2 }],
  ])('a search that %s fails the page, so a full pass is never quietly short', async (_, ids, rest) => {
    // The batch read has every record, so only the search's own answer can fail the page.
    const contacts = ['1', '2', '9', '10'].map(id => ({ id, properties: {}, updatedAt: '2026-01-01T00:00:00.000Z' }));
    const routes = fakeHubSpot({ ...data, contacts }).filter(route => route.url !== 'https://api.hubapi.com/crm/objects/2026-09/contacts/search');
    await expect(read([...routes, { url: 'https://api.hubapi.com/crm/objects/2026-09/contacts/search',
      respond: () => Response.json({ ...rest, results: ids.map(id => contacts.find(contact => contact.id === id)) }) }])).rejects.toMatchObject({ code: 'invalid_response' });
  });

  test.each(['/crm/properties/2026-09/contacts', '/crm/objects/2026-09/contacts/search', '/crm/objects/2026-09/contacts/batch/read'])('the signal ends a request to %s that is in flight', async path => {
    const abort = new AbortController(), held = `https://api.hubapi.com${path}`;
    const routes = fakeHubSpot(data).filter(route => route.url !== held);
    // Answers only the abort that reaches this very request, as fetch does.
    const respond = ({ signal }: Request) => new Promise<Response>((_, reject) => {
      signal.addEventListener('abort', () => { reject(signal.reason as Error); });
      abort.abort(new Error('claim lost'));
    });
    await expect(read([...routes, { url: held, respond }], { signal: abort.signal })).rejects.toMatchObject({ code: 'unavailable' });
  });
});
