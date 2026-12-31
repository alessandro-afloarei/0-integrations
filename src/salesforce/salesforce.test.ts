import { describe, expect, test, vi } from 'vitest';
import { salesforce } from '../catalogue/salesforce.js';
import { salesforcesandbox } from '../catalogue/salesforcesandbox.js';
import { client } from '../client.js';
import type { CrmStream } from '../crm-shape.js';
import { ProviderHttpError } from '../errors.js';
import type { Checkpoint } from '../paging.js';
import type { StreamPage } from '../sync-source.js';
import { fakeFetch, type Route } from '../testing.js';
import { fakeSalesforce } from './fake.js';
import { salesforceCrm } from './salesforce.js';

const org = { domain: 'acme', token: 'kit-token' };
const id = (n: number) => `003${String(n).padStart(15, '0')}`;
const row = (n: number, fields: Record<string, unknown> = {}) => ({ Id: id(n), SystemModstamp: '2026-01-01T09:58:00.000+0000', ...fields });
const rows = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, at) => row(from + at));
// Answers carry a time, as a provider's do: a minute ahead of the clock here unless a test sets one, so the clock here bounds when a pass began.
const dated = (fetch: typeof globalThis.fetch): typeof globalThis.fetch => async (...sent) => {
  const response = await fetch(...sent);
  if (!response.headers.has('date')) response.headers.set('date', new Date(Date.now() + 60_000).toUTCString());
  return response;
};
const api = (fetch: typeof globalThis.fetch, token = org.token) => client(salesforce, { token, values: { instanceUrl: 'https://acme.my.salesforce.com' }, fetch: dated(fetch) });
const read = async (routes: readonly Route[], { stream = 'contacts', from = null, ...options }: { stream?: CrmStream; from?: Checkpoint | null } & Parameters<typeof salesforceCrm>[0] = {}) => {
  const fake = fakeFetch(routes), pages: StreamPage[] = [];
  for await (const page of salesforceCrm(options).streams[stream].pages(api(fake.fetch), { args: {}, from, lookbackMs: 300_000, signal: new AbortController().signal })) pages.push(page);
  // A query by its text, the rest of an answer by its path.
  const asked = fake.calls.map(({ url }) => new URL(url)).map(({ pathname, searchParams }) => searchParams.get('q') ?? pathname);
  return { pages, asked, raw: pages.flatMap(page => page.raw) as { id: string }[] };
};
const all = (where = '', limit = 200) => `SELECT FIELDS(ALL) FROM Contact${where && ` WHERE ${where}`} ORDER BY Id LIMIT ${String(limit)}`;
// At any address, so that an answer followed where it should not be never ends.
const answering = (body: unknown): Route[] => [{ method: 'GET', url: () => true, respond: () => Response.json(body) }];

describe('the Salesforce source', () => {
  test('it has the eight common streams, none stated stable, all but the stages able to read only what changed, with no pace of its own', () => {
    const { streams, ...source } = salesforceCrm();
    expect(source).toEqual({ entry: salesforce, custom: expect.any(Function) as unknown });
    expect(salesforceCrm({ sandbox: true }).entry).toBe(salesforcesandbox);
    expect(Object.entries(streams).map(([name, { changes, stable }]) => [name, changes, stable]))
      .toEqual([['contacts', true, false], ['companies', true, false], ['deals', true, false], ['owners', true, false], ['stages', false, false], ['notes', true, false], ['tasks', true, false], ['activities', true, false]]);
  });

  test('the tasks are the to-dos: a call or an email that was logged, which Salesforce keeps as a task too, is asked to be left out', async () => {
    const subtypes = ['Task', 'Call', 'Email', 'ListEmail', 'Cadence', undefined];
    const tasks = subtypes.map((TaskSubtype, at) => ({ Id: `00T${String(at + 1).padStart(15, '0')}`, Subject: `Task ${String(at + 1)}`, ...(TaskSubtype !== undefined && { TaskSubtype }),
      SystemModstamp: at === 0 ? '2026-01-01T09:54:59.000+0000' : '2026-01-01T09:58:00.000+0000' }));
    const routes = fakeSalesforce({ ...org, Task: tasks }), toDos = "(TaskSubtype NOT IN ('Call', 'Email', 'ListEmail') OR TaskSubtype = null)";
    const full = await read(routes, { stream: 'tasks' });
    expect(full.asked).toEqual([`SELECT FIELDS(ALL) FROM Task WHERE ${toDos} ORDER BY Id LIMIT 200`]);
    expect(full.raw.map(task => task.id)).toEqual([tasks[0], tasks[4], tasks[5]].map(task => task?.Id));
    const changed = await read(routes, { stream: 'tasks', from: { page: null, since: '2026-01-01T10:00:00Z' } });
    expect(changed.asked).toEqual([`SELECT FIELDS(ALL) FROM Task WHERE ${toDos} AND SystemModstamp >= 2026-01-01T09:55:00Z ORDER BY Id LIMIT 200`]);
    expect(changed.raw.map(task => task.id)).toEqual([tasks[4], tasks[5]].map(task => task?.Id));
    const resumed = await read(routes, { stream: 'tasks', from: { page: tasks[0]?.Id ?? '', started: '2026-01-01T11:00:00Z' } });
    expect(resumed.asked).toEqual([`SELECT FIELDS(ALL) FROM Task WHERE ${toDos} AND Id > '${tasks[0]?.Id ?? ''}' ORDER BY Id LIMIT 200`]);
  });

  test('an object the org made is read by its API name with every field, and by what changed, and a name that is none has no stream', async () => {
    const invoice = (n: number, fields: Record<string, unknown> = {}) => ({ Id: `a00${String(n).padStart(15, '0')}`, SystemModstamp: '2026-01-01T09:58:00.000+0000', ...fields });
    const routes = fakeSalesforce({ ...org, Invoice__c: [invoice(1, { Total__c: 5, Paid__c: null }), invoice(2, { SystemModstamp: '2025-01-01T00:00:00.000+0000' })] });
    const pagesOf = async (from: Checkpoint | null) => {
      const fake = fakeFetch(routes), raw: unknown[] = [];
      for await (const page of salesforceCrm({ fields: { contacts: ['Email'] } }).custom('Invoice__c')?.pages(api(fake.fetch), { args: {}, from, lookbackMs: 300_000, signal: new AbortController().signal }) ?? []) raw.push(...page.raw);
      return { raw, asked: fake.calls.map(({ url }) => new URL(url).searchParams.get('q')) };
    };
    expect(await pagesOf(null)).toEqual({ asked: ['SELECT FIELDS(ALL) FROM Invoice__c ORDER BY Id LIMIT 200'],
      raw: [{ id: invoice(1).Id, ...invoice(1, { Total__c: 5 }) }, { id: invoice(2).Id, ...invoice(2, { SystemModstamp: '2025-01-01T00:00:00.000+0000' }) }] });
    const changed = await pagesOf({ page: null, since: '2026-01-01T10:00:00Z' });
    expect(changed.asked).toEqual(['SELECT FIELDS(ALL) FROM Invoice__c WHERE SystemModstamp >= 2026-01-01T09:55:00Z ORDER BY Id LIMIT 200']);
    expect(changed.raw).toHaveLength(1);
    expect(salesforceCrm().custom('pkg__Invoice__c')?.changes).toBe(true);
    for (const name of ['', 'Contact', 'Invoice', 'Invoice__c WHERE Id != null', 'Invoice__c, User', '__c', '1nvoice__c', 'Invoice__mdt', 'Invoice__c\n']) expect([name, salesforceCrm().custom(name)]).toEqual([name, undefined]);
  });

  const event = (n: number, fields: Record<string, unknown> = {}) => ({ Id: `00U${String(n).padStart(15, '0')}`, IsChild: false, SystemModstamp: '2026-01-01T09:58:00.000+0000', ...fields });
  const logged = (n: number, TaskSubtype: string, fields: Record<string, unknown> = {}) => ({ Id: `00T${String(n).padStart(15, '0')}`, TaskSubtype, SystemModstamp: '2026-01-01T09:58:00.000+0000', ...fields });
  const events = 'SELECT FIELDS(ALL) FROM Event WHERE IsChild = false', calls = "SELECT FIELDS(ALL) FROM Task WHERE TaskSubtype IN ('Call', 'Email', 'ListEmail')", tail = ' ORDER BY Id LIMIT 200';

  test('the activities are the events, without the copies for the people invited, and then the logged calls and emails, under a bookmark that names the object', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:00:01.900Z'));
    try {
      const meetings = Array.from({ length: 250 }, (_, at) => event(at + 1)), started = '2026-01-02T00:00:00Z';
      const tasks = [logged(1, 'Call'), logged(2, 'Task'), logged(3, 'Email'), logged(4, 'ListEmail'), { Id: '00T000000000000005', SystemModstamp: '2026-01-01T09:58:00.000+0000' }];
      const { pages, asked, raw } = await read(fakeSalesforce({ ...org, Event: [...meetings, event(900, { IsChild: true })], Task: tasks }), { stream: 'activities' });
      expect(asked).toEqual([events + tail, `${events} AND Id > '${meetings[199]?.Id ?? ''}'${tail}`, calls + tail]);
      expect(pages.map(({ raw: records, next, done }) => [records.length, next, done])).toEqual([[200, { page: `Event:${meetings[199]?.Id ?? ''}`, started }, false],
        [50, { page: 'Task:', started }, false], [3, { page: null, since: started }, true]]);
      expect(raw.map(record => record.id)).toEqual([...meetings, tasks[0], tasks[2], tasks[3]].map(record => record?.Id));
      // An org with neither is asked for both.
      const none = await read(fakeSalesforce(org), { stream: 'activities' });
      expect([none.asked, none.pages.map(({ next, done }) => [next, done])]).toEqual([[events + tail, calls + tail], [[{ page: 'Task:', started }, false], [{ page: null, since: started }, true]]]);
    } finally { clock.mockRestore(); }
  });

  test('a pass over the activities goes on from its bookmark in either object with the time it began, and a changes pass asks both for what changed', async () => {
    const routes = fakeSalesforce({ ...org, Event: [event(1), event(2, { SystemModstamp: '2026-01-01T09:54:59.000+0000' })], Task: [logged(1, 'Call'), logged(2, 'Email')] });
    const from = { started: '2026-01-01T11:00:00Z', since: '2026-01-01T10:00:00Z' }, changed = ' AND SystemModstamp >= 2026-01-01T09:55:00Z';
    const whole = await read(routes, { stream: 'activities', from: { page: null, since: from.since } });
    expect(whole.asked).toEqual([events + changed + tail, calls + changed + tail]);
    expect(whole.raw.map(record => record.id)).toEqual([event(1).Id, logged(1, 'Call').Id, logged(2, 'Email').Id]);
    const inEvents = await read(routes, { stream: 'activities', from: { ...from, page: `Event:${event(1).Id}` } });
    expect(inEvents.asked).toEqual([`${events}${changed} AND Id > '${event(1).Id}'${tail}`, calls + changed + tail]);
    expect(inEvents.pages.map(({ next }) => next)).toEqual([{ ...from, page: 'Task:' }, { page: null, since: from.started }]);
    const inTasks = await read(routes, { stream: 'activities', from: { ...from, page: `Task:${logged(1, 'Call').Id}` } });
    expect(inTasks.asked).toEqual([`${calls}${changed} AND Id > '${logged(1, 'Call').Id}'${tail}`]);
    expect(inTasks.raw.map(record => record.id)).toEqual([logged(2, 'Email').Id]);
    expect((await read(routes, { stream: 'activities', from: { ...from, page: 'Task:' } })).asked).toEqual([calls + changed + tail]);
  });

  test('the activities refuse named fields, since the two objects do not have the same ones, and a bookmark that names no object of theirs', async () => {
    expect(() => salesforceCrm({ fields: { activities: ['Subject'] } })).toThrow(new TypeError('fields_invalid: activities'));
    for (const page of [event(1).Id, 'Note:', 'Event:x', `Opportunity:${event(1).Id}`, 'Event', 'not Event:', '']) {
      await expect(read([], { stream: 'activities', from: { page } })).rejects.toThrow(new TypeError('from_invalid'));
    }
  });

  test('the stages are read in full on every pass, and stored under the name a deal has for its stage', async () => {
    const stages = Array.from({ length: 250 }, (_, at) => ({ Id: `01J${String(at + 1).padStart(15, '0')}`, ApiName: `Stage ${String(at + 1)}`, IsClosed: false }));
    const routes = fakeSalesforce({ ...org, OpportunityStage: stages }), second = `SELECT FIELDS(ALL) FROM OpportunityStage WHERE Id > '${stages[199]?.Id ?? ''}' ORDER BY Id LIMIT 200`;
    // A bookmark with a time, as another stream leaves, asks for no changes here.
    for (const from of [null, { page: null, since: '2026-01-01T10:00:00Z' }]) {
      const { pages, asked, raw } = await read(routes, { stream: 'stages', from });
      expect(asked).toEqual(['SELECT FIELDS(ALL) FROM OpportunityStage ORDER BY Id LIMIT 200', second]);
      expect(raw).toEqual(stages.map(stage => ({ id: stage.ApiName, ...stage })));
      expect(pages.map(({ next, done }) => [next?.page, next?.since, done])).toEqual([[stages[199]?.Id, undefined, false], [undefined, undefined, true]]);
      expect(pages.at(-1)?.next).toBeNull();
    }
    expect((await read(routes, { stream: 'stages', from: { page: stages[199]?.Id ?? '', started: '2026-01-01T11:00:00Z' } })).asked).toEqual([second]);
    // The name is always read, as the id is.
    expect((await read(routes, { stream: 'stages', fields: { stages: ['MasterLabel', 'apiname', 'ID'] } })).asked[0]).toBe('SELECT Id, ApiName, MasterLabel FROM OpportunityStage ORDER BY Id LIMIT 2000');
    // A stage with no name has no id to be stored under.
    expect((await read(fakeSalesforce({ ...org, OpportunityStage: [{ Id: stages[0]?.Id ?? '', MasterLabel: 'New' }] }), { stream: 'stages' })).raw).toEqual([{ Id: stages[0]?.Id, MasterLabel: 'New' }]);
  });

  test('the users of the org are its owners, read as the other three are: every field or the named ones, and later only the changed ones', async () => {
    const users = [1, 2].map(n => ({ Id: `005${String(n).padStart(15, '0')}`, Name: `Rep ${String(n)}`, IsActive: n === 1, SystemModstamp: '2026-01-01T09:58:00.000+0000' }));
    const routes = fakeSalesforce({ ...org, User: users });
    const { asked, raw } = await read(routes, { stream: 'owners' });
    expect(asked).toEqual(['SELECT FIELDS(ALL) FROM User ORDER BY Id LIMIT 200']);
    expect(raw).toEqual(users.map(user => ({ id: user.Id, ...user })));
    const changed = await read(routes, { stream: 'owners', fields: { owners: ['Name', 'IsActive'] }, from: { page: null, since: '2026-01-01T10:10:00Z' } });
    expect(changed.asked).toEqual(['SELECT Id, Name, IsActive FROM User WHERE SystemModstamp >= 2026-01-01T10:05:00Z ORDER BY Id LIMIT 2000']);
    expect(changed.raw).toEqual([]);
  });

  test('arguments given to a stream, which takes none, are refused before anything is asked', async () => {
    const fake = fakeFetch([]);
    const pages = salesforceCrm().streams.contacts.pages(api(fake.fetch), { args: { Email: 'a@example.com' }, from: null, lookbackMs: 0, signal: new AbortController().signal });
    await expect(pages[Symbol.asyncIterator]().next()).rejects.toThrow(new TypeError('args_unsupported: contacts'));
    expect(fake.calls).toEqual([]);
  });

  test('a full pass reads every field 200 records at a time by ascending id, and ends with a bookmark that a changes pass can start from', async () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:00:01.900Z'));
    try {
      const { pages, asked, raw } = await read(fakeSalesforce({ ...org, Contact: rows(1, 450) }));
      const started = '2026-01-02T00:00:00Z';
      expect(asked).toEqual([all(), all(`Id > '${id(200)}'`), all(`Id > '${id(400)}'`)]);
      expect(pages.map(page => page.raw.length)).toEqual([200, 200, 50]);
      expect(pages.map(({ next, done }) => ({ next, done }))).toEqual([{ next: { page: id(200), started }, done: false },
        { next: { page: id(400), started }, done: false }, { next: { page: null, since: started }, done: true }]);
      expect(raw.map(record => record.id)).toEqual(rows(1, 450).map(({ Id }) => Id));
    } finally { clock.mockRestore(); }
  });

  test('an answer Salesforce splits is followed to its end, and every part leaves a bookmark the pass can go on from', async () => {
    const { pages, asked } = await read(fakeSalesforce({ ...org, batch: 120, Contact: rows(1, 250) }));
    expect(asked).toEqual([all(), '/services/data/v67.0/query/01g000000000000000-120', all(`Id > '${id(200)}'`)]);
    expect(pages.map(({ raw, next, done }) => [raw.length, next?.page, done])).toEqual([[120, id(120), false], [80, id(200), false], [50, null, true]]);
  });

  test('a stream of exactly one full query is asked once more, and an empty one once', async () => {
    const full = await read(fakeSalesforce({ ...org, Contact: rows(1, 200) }));
    expect(full.asked).toEqual([all(), all(`Id > '${id(200)}'`)]);
    expect(full.pages.map(({ raw, done }) => [raw.length, done])).toEqual([[200, false], [0, true]]);
    const empty = await read(fakeSalesforce(org));
    expect(empty.asked).toEqual([all()]);
    expect(empty.pages).toEqual([{ raw: [], done: true, next: { page: null, since: expect.stringMatching(/Z$/u) as string } }]);
  });

  test.each([['ahead of', '2026-01-02T00:00:00.000Z', '2026-01-01T23:59:59Z'], ['behind', '2026-01-02T00:20:00.000Z', '2026-01-02T00:09:59Z']])(
    'a pass read by a worker whose clock is %s that of Salesforce begins at the earlier of the two times', async (_, providers, started) => {
      const clocks = [vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-02T00:10:00.000Z')), vi.spyOn(performance, 'now').mockReturnValue(1000)];
      // Each later answer has a later date, and the first one counts.
      let answers = 0;
      const dated = fakeSalesforce({ ...org, Contact: rows(1, 201) }).map((route): Route => ({ ...route, respond: async request => {
        const { status, body } = await route.respond(request);
        return new Response(body, { status, headers: { 'content-type': 'application/json', date: new Date(Date.parse(providers) + answers++ * 60_000).toUTCString() } });
      } }));
      try {
        const { pages } = await read(dated);
        expect(pages.map(({ next }) => next)).toEqual([{ page: id(200), started }, { page: null, since: started }]);
      } finally { for (const clock of clocks) clock.mockRestore(); }
    });

  test.each([['contacts', 'Contact'], ['companies', 'Account'], ['deals', 'Opportunity'], ['notes', 'Note']] as const)('a changes pass over %s asks %s for what changed from the saved time minus the lookback', async (stream, object) => {
    const { raw, asked } = await read(fakeSalesforce({ ...org, [object]: [row(1, { SystemModstamp: '2026-01-01T09:54:59.000+0000' }), row(2)] }), { stream, from: { page: null, since: '2026-01-01T10:00:00Z' } });
    expect(asked).toEqual([`SELECT FIELDS(ALL) FROM ${object} WHERE SystemModstamp >= 2026-01-01T09:55:00Z ORDER BY Id LIMIT 200`]);
    expect(raw.map(record => record.id)).toEqual([id(2)]);
  });

  test('an answer with no usable date leaves the time to read changes from where it was, and a first pass with none leaves no such time', async () => {
    const routes = fakeSalesforce({ ...org, Contact: rows(1, 250) }), since = '2026-01-01T09:00:00Z';
    const undated = async (from: Checkpoint | null) => {
      const undatedApi = client(salesforce, { token: org.token, values: { instanceUrl: 'https://acme.my.salesforce.com' }, fetch: fakeFetch(routes).fetch }), bookmarks: StreamPage['next'][] = [];
      for await (const { next } of salesforceCrm().streams.contacts.pages(undatedApi, { args: {}, from, lookbackMs: 300_000, signal: new AbortController().signal })) bookmarks.push(next);
      return bookmarks;
    };
    expect(await undated(null)).toEqual([{ page: id(200) }, null]);
    expect(await undated({ page: null, since })).toEqual([{ page: id(200), started: since, since }, { page: null, since }]);
    // A pass resumed from a bookmark with no start ends without one, whatever the later answers say.
    expect((await read(routes, { from: { page: id(200) } })).pages.map(({ next }) => next)).toEqual([null]);
  });

  test('a pass resumed in the middle goes on after the saved id with the same filter, and ends with the time it began', async () => {
    const from = { page: id(200), started: '2026-01-01T11:00:00Z', since: '2026-01-01T10:00:00Z' }, changed = 'SystemModstamp >= 2026-01-01T09:55:00Z';
    const { pages, asked } = await read(fakeSalesforce({ ...org, Contact: rows(1, 450) }), { from });
    expect(asked).toEqual([all(`${changed} AND Id > '${id(200)}'`), all(`${changed} AND Id > '${id(400)}'`)]);
    expect(pages.map(({ raw, next }) => [raw.length, next])).toEqual([[200, { ...from, page: id(400) }], [50, { page: null, since: from.started }]]);
  });

  test('named fields are read 2,000 records at a time, always with the id', async () => {
    const { asked, raw } = await read(fakeSalesforce({ ...org, Contact: [row(1, { FirstName: 'Ada', Email: 'ada@example.com', Title: 'Engineer' })] }), { fields: { contacts: ['FirstName', 'id', 'Email'] } });
    expect(asked).toEqual(['SELECT Id, FirstName, Email FROM Contact ORDER BY Id LIMIT 2000']);
    expect(raw).toEqual([{ id: id(1), Id: id(1), FirstName: 'Ada', Email: 'ada@example.com' }]);
  });

  test('a field name that is more than a name is refused when the source is made', () => {
    for (const field of ['Name, (SELECT Id FROM Contacts)', 'Owner.Name', '', '1st']) expect(() => salesforceCrm({ fields: { deals: [field] } })).toThrow(new TypeError('fields_invalid: deals'));
  });

  test('a record is kept as Salesforce sent it, with its id under `id`, without `attributes` and without its empty fields', async () => {
    const { raw } = await read(fakeSalesforce({ ...org, Contact: [row(1, { FirstName: 'Ada', Title: null, DoNotCall: false, MailingAddress: { city: 'Lisbon', street: null } })] }));
    expect(raw).toEqual([{ id: id(1), Id: id(1), SystemModstamp: '2026-01-01T09:58:00.000+0000', FirstName: 'Ada', DoNotCall: false, MailingAddress: { city: 'Lisbon', street: null } }]);
  });

  test.each([
    ['says more is to come and not where', { done: false, records: [row(1)] }],
    ['sends the rest to another address', { done: false, nextRecordsUrl: 'https://evil.test/services/data/v67.0/query/01g-1', records: [row(1)] }],
    ['sends the rest to another path', { done: false, nextRecordsUrl: '/services/data/v67.0/sobjects/Contact', records: [row(1)] }],
    ['says more is to come after no record', { done: false, nextRecordsUrl: '/services/data/v67.0/query/01g-0', records: [] }],
    ['has a record with no usable id', { done: true, records: [{ Id: "1' OR Id != '" }] }],
    ['is not a list of records', { done: true }],
  ])('an answer that %s ends the pass with an error, so that nothing is deleted for it', async (_, body) => {
    await expect(read(answering(body))).rejects.toThrow(ProviderHttpError);
  });

  test('an answer that ends on the id it was asked to go on from is an error, not a pass that never ends', async () => {
    await expect(read(answering({ done: true, records: [row(5)] }), { from: { page: id(5), started: '2026-01-01T11:00:00Z' } })).rejects.toThrow(ProviderHttpError);
  });

  test.each([[{ page: "1' OR Id != '", started: '2026-01-01T11:00:00Z' }], [{ page: null, since: 'soon' }], [{ page: '', started: '2026-01-01T11:00:00Z' }],
    [{ page: 'Contact:', started: '2026-01-01T11:00:00Z' }]])('a bookmark that would change the query, or is no id, is refused before anything is asked: %j', async from => {
    const fake = fakeFetch([]);
    const pages = salesforceCrm().streams.contacts.pages(api(fake.fetch), { args: {}, from, lookbackMs: 0, signal: new AbortController().signal });
    await expect(pages[Symbol.asyncIterator]().next()).rejects.toThrow(new TypeError('from_invalid'));
    expect(fake.calls).toEqual([]);
  });
});

describe('the fake org', () => {
  test('the entry\'s own `query` follows a split answer to its end, and another token is refused', async () => {
    const { fetch } = fakeFetch(fakeSalesforce({ ...org, batch: 2, Account: rows(1, 5) }));
    const ids: (string | undefined)[] = [];
    for await (const { Id } of api(fetch).query({ q: 'SELECT Id FROM Account ORDER BY Id LIMIT 2000' })) ids.push(Id);
    expect(ids).toEqual(rows(1, 5).map(({ Id }) => Id));
    await expect(api(fetch, 'other').query({ q: 'SELECT Id FROM Account ORDER BY Id LIMIT 2000' }).next()).rejects.toThrow(ProviderHttpError);
  });

  test('a query it does not know is refused as Salesforce refuses a malformed one', async () => {
    const { fetch } = fakeFetch(fakeSalesforce(org));
    await expect(api(fetch).query({ q: 'SELECT Id FROM Lead' }).next()).rejects.toMatchObject({ status: 400, detail: 'MALFORMED_QUERY' });
  });
});
