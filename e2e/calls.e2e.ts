import { context, SpanKind, SpanStatusCode, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { InMemorySpanExporter, SimpleSpanProcessor, TracerProvider } from '@opentelemetry/sdk-trace';
import { afterAll, beforeAll, beforeEach, expect, onTestFinished, test } from 'vitest';
import { defineProvider } from '0-integrations/catalogue';
import { callSpans } from '0-integrations/opentelemetry';
import { fakeProvider } from '0-integrations/testing';
import { connectOAuth, GOOD_KEY, nearExpiry, openApp, outcome } from './support/derive.js';
import { openWorld } from './support/world.js';

const crm = defineProvider({ id: 'crm', name: 'CRM', auth: [{ kind: 'oauth2', authorizeUrl: 'https://login.crm.test/authorize', tokenUrl: 'https://login.crm.test/token' }],
  scopes: { default: ['read'] }, http: { baseUrl: 'https://api.crm.test', retry: { limit: 2, maxWaitMs: 200, defaultWaitMs: 120 } }, identify: { request: { path: '/me' }, id: 'id', name: 'name' },
  operations: { 'contacts.get': { path: '/contacts/{id}', params: { id: { in: 'path', type: 'string', required: true } }, result: { id: 'string' } } } });

const exporter = new InMemorySpanExporter(), provider = new TracerProvider({ spanProcessors: [new SimpleSpanProcessor({ exporter })] });
beforeAll(() => { context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable()); });
beforeEach(() => { exporter.reset(); });
afterAll(async () => { context.disable(); await provider.shutdown(); });

test('one trace shows a call an app made: whose connection, what it asked, each try, how each was answered and how long it took', async () => {
  const world = await openWorld(), tracer = provider.getTracer('app');
  const app = await openApp(world, [crm], { onCall: callSpans(provider.getTracer('0-integrations')) });
  onTestFinished(async () => { await app.close(); await world.close(); });
  world.serve(fakeProvider(crm, { key: GOOD_KEY, expiresIn: 30 }));
  const { connection: connectionId = '' } = await outcome((await connectOAuth(app, world, crm)).done, crm);
  exporter.reset();

  world.script(({ url }) => url.includes('/contacts/'), (_, response) => { response.writeHead(429).end('{}'); }, (_, response) => { setTimeout(() => { response.writeHead(503).end('{}'); }, 60); });
  const contact = await nearExpiry(() => tracer.startActiveSpan('nightly job', async job => {
    const api = await app.jobs.open(crm, connectionId, app.owner);
    try { return await api?.contacts.get({ id: 'c1' }); } finally { job.end(); }
  }));
  expect(contact).toEqual({ id: 'kit-1' });

  const spans = exporter.getFinishedSpans(), named = (name: string) => spans.filter(span => span.name === name);
  const [job] = named('nightly job'), [call] = named('crm contacts.get'), [renewal] = named('crm sign_in'), tries = named('GET /contacts/{id}');
  expect(new Set(spans.map(span => span.spanContext().traceId)).size).toBe(1);
  expect([call?.parentSpanContext?.spanId, renewal?.parentSpanContext?.spanId]).toEqual([job?.spanContext().spanId, job?.spanContext().spanId]);
  expect(tries.map(span => span.parentSpanContext?.spanId)).toEqual(Array.from({ length: 3 }, () => call?.spanContext().spanId));
  expect(call?.attributes).toEqual({ 'integrations.provider': 'crm', 'integrations.operation': 'contacts.get', 'integrations.purpose': 'call', 'integrations.connection_id': connectionId,
    'integrations.tenant_id': app.owner.tenantId, 'integrations.owner_id': app.owner.ownerId });
  expect(tries.map(({ kind, attributes, status }) => [kind, attributes['server.address'], attributes['http.response.status_code'], attributes['http.request.resend_count'], status.code])).toEqual([
    [SpanKind.CLIENT, 'api.crm.test', 429, undefined, SpanStatusCode.ERROR], [SpanKind.CLIENT, 'api.crm.test', 503, 1, SpanStatusCode.ERROR], [SpanKind.CLIENT, 'api.crm.test', 200, 2, SpanStatusCode.UNSET]]);
  const ms = ([seconds, nanos]: readonly [number, number] = [0, 0]) => seconds * 1000 + nanos / 1e6;
  // The second try took the 60 ms the provider did, and the whole call the wait after the first too.
  expect(ms(tries[1]?.duration)).toBeGreaterThanOrEqual(55);
  expect(ms(call?.duration)).toBeGreaterThanOrEqual(175);
  expect(call?.status.code).toBe(SpanStatusCode.UNSET);
  expect(JSON.stringify(spans.map(({ name, attributes }) => [name, attributes]))).not.toMatch(/contacts\/c1|kit-1|kit-good-key|kit-refresh|kit-secret/u);
});

test('a file that another host serves is shown as asked for there, under the call that led to it', () => {
  const at = { startedAt: 1_767_312_000_000, durationMs: 5 };
  callSpans(provider.getTracer('0-integrations'))({ ...at, provider: 'crm', operation: 'files.export', method: 'POST', kind: 'read', path: '/exports', status: 200, errorCode: null, detail: null, requestId: null,
    requests: [{ ...at, method: 'POST', host: 'api.crm.test', status: 302 }, { ...at, method: 'GET', host: 'files.test:8443', status: 200 }] });
  expect(exporter.getFinishedSpans().map(({ name, attributes }) => [name, attributes['http.request.method'], attributes['server.address'], attributes['server.port'], attributes['url.template']])).toEqual([
    ['POST /exports', 'POST', 'api.crm.test', 443, '/exports'], ['GET', 'GET', 'files.test', 8443, undefined], ['crm files.export', undefined, undefined, undefined, undefined]]);
});

test('a call that failed is marked with why, and outside any trace it begins one of its own', async () => {
  const world = await openWorld(), app = await openApp(world, [crm], { onCall: callSpans(provider.getTracer('0-integrations')) });
  onTestFinished(async () => { await app.close(); await world.close(); });
  world.serve(fakeProvider(crm, { key: GOOD_KEY }));
  const { connection: connectionId = '' } = await outcome((await connectOAuth(app, world, crm)).done, crm);
  exporter.reset();
  world.script(({ url }) => url.includes('/contacts/'), (_, response) => { response.writeHead(403, { 'x-request-id': 'req_9' }).end('{}'); });
  await expect((await app.jobs.open(crm, connectionId, app.owner))?.contacts.get({ id: 'c1' })).rejects.toThrow('rejected');
  const [request, call] = exporter.getFinishedSpans();
  expect([call?.name, call?.parentSpanContext, call?.status, call?.attributes['error.type'], call?.attributes['integrations.request_id']]).toEqual(['crm contacts.get', undefined,
    { code: SpanStatusCode.ERROR, message: 'rejected' }, 'rejected', 'req_9']);
  expect([request?.attributes['error.type'], request?.parentSpanContext?.spanId]).toEqual(['403', call?.spanContext().spanId]);
  expect(trace.getActiveSpan()).toBeUndefined();
});
