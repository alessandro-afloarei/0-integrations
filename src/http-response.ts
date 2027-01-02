import type { ReadableStreamDefaultReader } from 'node:stream/web';
import type { Entry, Errors, Http, Retry, Wait } from './catalogue.js';
import { GrantRevoked, ProviderHttpError, type Outcome, type ProviderErrorCode } from './errors.js';
import type { ProviderResponse } from './http.js';
import { httpDate, retryAfterMs } from './retry-after.js';
import { holds, readPath, textOf, type Answer } from './rules.js';

const statusCode = (s: number): ProviderErrorCode => s === 401 || s === 403 ? 'rejected'
  : s === 404 ? 'not_found' : s === 429 ? 'rate_limited' : s === 408 || s >= 500 ? 'unavailable' : 'request_failed';

// As it is, trimmed, and as `safeDetail` writes it.
const holdsSecret = (text: string, secrets: readonly string[]) => secrets.flatMap(secret => [secret, secret.trim(), secret.trim().replaceAll('/', '.')])
  .some(secret => secret.trim() !== '' && text.includes(secret));
export function safeDetail(code: string, secrets: readonly string[] = []): string | null {
  const detail = code.replaceAll('/', '.');
  return /^[\w.-]{1,64}$/u.test(detail) && !holdsSecret(code, secrets) && !holdsSecret(detail, secrets) ? detail : null;
}

const credentials = new WeakMap<ProviderResponse, readonly string[]>();
export const emptyAnswers = new WeakSet<ProviderResponse>();
// The last answers of calls of which an earlier request may have been done.
export const repeatedAnswers = new WeakSet<ProviderResponse>();
export const foreignAnswers = new WeakSet<ProviderResponse>();
const credentialsIn = (response: ProviderResponse) => credentials.get(response) ?? [];
export const sentWith = (response: ProviderResponse, sent: readonly string[]): ProviderResponse => (credentials.set(response, sent), response);

// The names providers give the header with the id of a request.
const REQUEST_ID = ['x-request-id', 'request-id', 'x-requestid', 'x-hubspot-correlation-id', 'x-github-request-id', 'x-slack-req-id', 'x-amzn-requestid', 'x-amz-request-id',
  'x-ms-request-id', 'x-zendesk-request-id', 'twilio-request-id', 'xero-correlation-id', 'intuit_tid', 'x-correlation-id'];
export function requestIdOf(response: ProviderResponse): string | null {
  const id = REQUEST_ID.map(name => textOf(response.headers.get(name))).find(value => value !== null) ?? '';
  return /^[\w.:+/=-]{1,128}$/u.test(id) && !holdsSecret(id, credentialsIn(response)) ? id : null;
}

export function responseJson(entry: Pick<Entry, 'http' | 'errors'>, response: ProviderResponse): unknown {
  const error = classify(entry, response);
  if (error) throw error;
  if (response.data === undefined) throw new ProviderHttpError('invalid_response', response.status, null, { retryAfterMs: retryAfterMs(response.headers, Date.now()), requestId: requestIdOf(response) });
  return response.data;
}

export function codeOf(errors: Errors | undefined, body: unknown): string | undefined {
  const paths = typeof errors?.detail === 'string' ? [errors.detail] : errors?.detail ?? [];
  const code = paths.map(path => textOf(readPath(body, path))).find(value => value !== null);
  return code && (errors?.allow?.includes(code) ?? true) ? code : undefined;
}

export function instantMs(value: unknown): number | undefined {
  const [, time = '', fraction = '', sign, hours = '', minutes = ''] = typeof value === 'string'
    ? /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,9}))?(?:Z|([+-])([01]\d|2[0-3]):?([0-5]\d))$/u.exec(value) ?? [] : [];
  const local = Date.parse(`${time}Z`);
  if (Number.isNaN(local) || new Date(local).toISOString().slice(0, 19) !== time) return undefined;
  return local + Math.ceil(Number(`0.${fraction}`) * 1000) - (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) * 60_000;
}

function waitOf(wait: Wait | undefined, { headers, body }: Pick<Answer, 'headers' | 'body'>, now: number): number | undefined {
  if (wait === undefined) return undefined;
  const read = 'path' in wait ? [readPath(body, wait.path)].map(value => (wait.unit === 'iso8601' ? instantMs(value) : value))
    : [wait.header].flat().map(name => headers.get(name) ?? '').map(text => (wait.unit === 'iso8601' ? instantMs(text) : wait.unit === 'httpDate' ? httpDate(text, now) ?? undefined
      : /^\d+(?:\.\d+)?$/u.test(text) && Number(text) > 0 ? Number(text) : undefined));
  const values = read.filter((value): value is number => typeof value === 'number' && value >= 0);
  if (values.length === 0) return undefined;
  const ms = Math.max(...values) * (wait.unit === 's' || wait.unit === 'epochSeconds' ? 1000 : 1);
  return wait.unit === 's' || wait.unit === 'ms' ? ms : Math.max(0, ms - now);
}

export const declaredWait = (wait: Wait | undefined, answer: Pick<Answer, 'status' | 'headers' | 'body'>, now: number) =>
  (wait && ('path' in wait || answer.status === 429) ? waitOf(wait, answer, now) || undefined : undefined);

const declaredLimits = new WeakMap<Error, number | undefined>();
export const declaredLimit = (error: Error | null): { own: number | undefined } | undefined =>
  (error !== null && declaredLimits.has(error) ? { own: declaredLimits.get(error) } : undefined);

const rateLimitOf = (http: Http, answer: Answer, now: number) => {
  const rule = http.rateLimit?.when.find(item => holds(item, answer));
  return rule && { own: waitOf(rule.wait, answer, now) };
};

export const DEFAULT_MAX_WAIT_MS = 60_000;
export const retryPolicy = (retry: Retry | undefined) => retry === undefined || retry.limit === 0
  ? { limit: 0, maxWaitMs: 0, defaultWaitMs: 0 }
  : { limit: retry.limit ?? 1, maxWaitMs: retry.maxWaitMs ?? DEFAULT_MAX_WAIT_MS, defaultWaitMs: retry.defaultWaitMs ?? 1000 };

export const backoffMs = (maxWaitMs: number, n: number) => Math.random() * Math.min(maxWaitMs, 1000 * 2 ** n);

export function classify(entry: Pick<Entry, 'http' | 'errors'>, response: ProviderResponse, now = Date.now()): Error | null {
  if (foreignAnswers.has(response)) return null;
  const { status, headers, data: body } = response;
  const ok = status >= 200 && status < 300;
  const errors = entry.errors ?? {};
  const failed = ok ? errors.failed : undefined;
  if (ok && failed === undefined) return null;
  const code = codeOf(errors, body);
  const answer = { status, headers, body, code };
  if (failed !== undefined && !holds(failed, answer)) return null;
  const detail = code === undefined ? null : safeDetail(code, credentialsIn(response));
  const about: { requestId: string | null; outcome?: Outcome } = { requestId: requestIdOf(response), ...repeatedAnswers.has(response) && { outcome: 'unknown' } };
  if (code !== undefined && errors.revoked?.includes(code)) return new GrantRevoked(detail, about.outcome ?? 'refused');
  const stated = declaredWait(entry.http.retry?.wait, answer, now);
  const rule = errors.rules?.find(item => holds(item.when, answer));
  if (rule) return new ProviderHttpError(rule.code, status, rule.detail ?? detail, { ...about, retryAfterMs: retryAfterMs(headers, now, stated) });
  const limit = rateLimitOf(entry.http, answer, now);
  const waited = limit
    ? declaredWait(entry.http.retry?.wait, { ...answer, status: 429 }, now) ?? (limit.own || undefined) ?? entry.http.rateLimit?.defaultWaitMs
    : stated;
  const own = limit?.own ? retryAfterMs(new Headers(), now, limit.own) : null;
  const carried = retryAfterMs(headers, now, waited);
  const metadata = { ...about, retryAfterMs: own === null ? carried : Math.max(carried ?? 0, own) };
  if (limit) {
    const error = new ProviderHttpError('rate_limited', status, detail, metadata);
    declaredLimits.set(error, limit.own);
    return error;
  }
  return new ProviderHttpError(ok ? 'request_failed' : statusCode(status), status, detail, metadata);
}

export async function readCappedBody(request: Pick<Request, 'body'>, maxBytes: number): Promise<Buffer | null> {
  const reader = request.body?.getReader() as ReadableStreamDefaultReader<Uint8Array> | undefined;
  if (!reader) return Buffer.alloc(0);
  const chunks: Buffer[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, bytes);
    bytes += value.byteLength;
    if (bytes > maxBytes) { void reader.cancel().catch(() => undefined); return null; }
    chunks.push(Buffer.from(value));
  }
}

// What the library's own handlers answer, and how they read a part of a path.
export const answer = (status: number, body?: unknown, headers: Record<string, string> = {}): Response => new Response(
  body === undefined ? null : JSON.stringify(body),
  { status, headers: { 'cache-control': 'no-store', ...body !== undefined && { 'content-type': 'application/json' }, ...headers } });
export const decoded = (segment: string) => { try { return decodeURIComponent(segment); } catch { return null; } };
