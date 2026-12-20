import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'vitest';
import { lookupNames } from './account.js';
import type { Entry, Value } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { classify } from './http-response.js';
import { defaultFetch, filledBase } from './http.js';
import { answerReads, BAD_KEY, findScenario, GOOD_KEY, onlyRead, playScenario, recordedSignIn, recorder, recordingAuth, replayEvidence, scrub, signIn, type Exchange,
  type KitScenario, type Recording, type Swap, waitHeaders } from './kit.test-support.js';
import { namesAppKey, parseJson, placeholders, readPath } from './rules.js';
import { kitValues } from './testing.js';

const provider = process.env.RECORD_PROVIDER ?? '';
const key = process.env.RECORD_KEY ?? '';

async function findEntry(id: string): Promise<Entry | undefined> {
  const file = `src/catalogue/${id}.ts`;
  if (!/^[a-z][a-z0-9]*$/u.test(id) || !existsSync(file)) return undefined;
  return Object.values(await import(pathToFileURL(file).href) as Record<string, unknown>).find((value): value is Entry =>
    typeof value === 'object' && value !== null && 'id' in value && value.id === id);
}

function swapping(real: typeof fetch, standIns: readonly [kit: string, real: string][]): typeof fetch {
  const swap = (text: string, toReal: boolean) => standIns.reduce((out, [kit, actual]) =>
    (toReal ? out.replaceAll(kit, actual) : out.replaceAll(actual, kit)), text);
  return async (input, init) => {
    const request = new Request(input, init);
    const response = await real(new Request(swap(request.url, true), request));
    return new Response(swap(await response.text(), false), { status: response.status, headers: response.headers });
  };
}

async function recordScenario(scenario: KitScenario<unknown, unknown>, secret: string): Promise<Exchange[]> {
  const standIns: [string, string][] = scenario.standIn === undefined ? [] : [[scenario.standIn, process.env.RECORD_ACCOUNT ?? '']];
  if (standIns.some(([, actual]) => actual === '')) throw new Error(`${scenario.provider} needs RECORD_ACCOUNT`);
  const real = standIns.length === 0 ? fetch : swapping(fetch, standIns);
  const good = recorder(real, 'good');
  const bad = recorder(real, 'bad');
  await playScenario(scenario, side => (side === 'good' ? good.fetch : bad.fetch), { good: secret, bad: BAD_KEY });
  return scrub([...good.exchanges, ...bad.exchanges], { sent: [[secret, GOOD_KEY], ...standIns.map(([kit, actual]): Swap => [actual, kit])] });
}

// Never echo provider bodies or arbitrary error messages (which may quote secrets).
const OWN_MESSAGE = /^[a-z_]+(: [\w.-]+( \{[\w.]+\})?)?$/u;
const failure = (what: string, error: unknown) => `${what} ${error instanceof ProviderHttpError
  ? `${error.code}${error.status === null ? '' : ` (${String(error.status)})`}`
  : error instanceof Error && OWN_MESSAGE.test(error.message) ? error.message : 'an error whose message is not shown'}`;

const identityPaths = (value: Value | undefined) => (value === undefined ? [] : lookupNames({ identify: { id: value } })
  .filter(name => !name.startsWith('connection.')).map(name => name.replace(/^tokenAnswer\./u, '')));

async function recordEntry(whole: Entry, secret: string, given: Readonly<Record<string, string>>, real: typeof fetch): Promise<Exchange[]> {
  const entry = recordedSignIn(whole);
  // Require explicit host values so real credentials never hit kit defaults.
  const typed = placeholders(/^https:\/\/[^/]*/u.exec(entry.http.baseUrl)?.[0] ?? '');
  const unnamed = typed.find(name => (given[name] ?? '').trim() === '');
  if (unnamed !== undefined) throw new Error(`recording refused: give ${unnamed}, in the base's host, in RECORD_VALUES`);
  const origin = typed.find(name => given[name]?.includes('/'));
  if (origin !== undefined) throw new Error(`recording refused: give ${origin}, in RECORD_VALUES, as the host alone`);
  const [auth] = entry.auth;
  if (auth.kind !== 'token' && entry.identify?.request === undefined) throw new Error(`${entry.id} sends no request when it signs in: nothing to record`);
  const kit = kitValues(entry);
  const appKey = namesAppKey(entry) ? process.env.RECORD_APP_KEY ?? '' : 'kit-app-key';
  if (appKey.trim() === '') throw new Error(`${entry.id} names the app's own key: give it in RECORD_APP_KEY`);
  const waits = waitHeaders(entry);
  const good = recorder(real, 'good', waits);
  const bad = recorder(real, 'bad', waits);
  await signIn(entry, secret, good.fetch, { ...kit, ...given }, appKey).catch((error: unknown) => {
    throw new Error(failure('recording stopped: the sign-in with the key failed with', error));
  });
  const refused = await signIn(entry, BAD_KEY, bad.fetch, { ...kit, ...given }, appKey).then(() => undefined, (error: unknown) => error);
  if (refused === undefined) throw new Error('recording stopped: the bad key signed in; it must be refused as rejected');
  if (!(refused instanceof ProviderHttpError && refused.code === 'rejected')) {
    throw new Error(failure('recording stopped: the bad key must be refused as rejected, not', refused));
  }
  const exchanges = [...good.exchanges, ...bad.exchanges];
  if (exchanges.some(({ status }) => status >= 300 && status < 400)) throw new Error('recording refused: the sign-in was redirected: point the entry at the final URL');
  const found = (paths: readonly string[], stand: string) => good.exchanges.flatMap(({ response }) => paths.map(path => readPath(response, path)))
    .flatMap((value): Swap[] => ((typeof value === 'string' && value.trim() !== '') || typeof value === 'number' ? [[String(value), stand]] : []));
  const { values, codes } = answerReads(entry);
  const tokenUrl = auth.kind === 'token' ? new URL(filledBase(entry, { ...kit, ...given }, auth.request.url)).href : undefined;
  const unaccepted = ({ key: side, method, url, status, headers = {}, response }: Exchange) => side === 'bad' || status < 200 || status >= 300
    || (!(method === 'POST' && url === tokenUrl) && classify(entry, { status, headers: new Headers(headers), data: response }) !== null);
  const kept = (exchange: Exchange): Exchange => ({ ...exchange,
    response: onlyRead(exchange.response, [...values, ...codes], unaccepted(exchange) ? [...values, ...codes] : codes) ?? null,
    headers: Object.fromEntries(Object.entries(exchange.headers ?? {}).filter(([name]) => name === 'retry-after' || waits.includes(name))) });
  const swaps: { sent: Swap[]; answered: Swap[] } = {
    sent: [[secret, GOOD_KEY], ...appKey === 'kit-app-key' ? [] : [[appKey, 'kit-app-key'] as Swap],
      ...Object.entries(kit).flatMap(([name, stand]): Swap[] => (given[name] === undefined || given[name] === stand ? [] : [[given[name], stand]])),
      ...auth.kind === 'token' ? found([auth.request.token ?? 'access_token'], 'kit-token') : []],
    answered: [...found(identityPaths(entry.identify?.id), 'kit-account'), ...found(identityPaths(entry.identify?.name), 'kit-name'),
      ...Object.entries(entry.save ?? {}).flatMap(([name, value]) => found(identityPaths(value), `kit-${name}`))] };
  return scrub(exchanges.map(kept), swaps);
}

async function record(id: string, secret: string, given: Readonly<Record<string, string>>): Promise<Recording> {
  const scenario = await findScenario(id);
  const entry = await findEntry(scenario ? id.split('.')[0] ?? '' : id);
  if (!entry) throw new Error(`no kit scenario or entry for ${id}`);
  if (!scenario && existsSync(`src/${id}/${id}.ts`)) {
    throw new Error(`${id} has a module: it is recorded through a kit scenario in src/${id}/scenario.test-support.ts, and none is named ${id}`);
  }
  const exchanges = scenario ? await recordScenario(scenario, secret) : await recordEntry(entry, secret, given, defaultFetch(entry));
  const recording: Recording = { provider: id, synthetic: false, auth: recordingAuth(entry), operation: scenario?.operation ?? 'identity',
    source: 'Recorded from a test account by src/record.test.ts.', recordedAt: new Date().toISOString().slice(0, 10), exchanges };
  await replayEvidence(entry, { ...recording, file: `${id}.recording.json` });
  return recording;
}

function recordValues(): Readonly<Record<string, string>> {
  const values = parseJson(process.env.RECORD_VALUES ?? '{}');
  if (typeof values !== 'object' || values === null || Array.isArray(values) || Object.values(values).some(value => typeof value !== 'string')) {
    throw new Error('RECORD_VALUES must be a JSON object of strings');
  }
  return values as Record<string, string>;
}

test.runIf(provider !== '' && key !== '')(`records ${provider} from a test account`, async () => {
  const recording = await record(provider, key, recordValues());
  const file = join(fileURLToPath(new URL('./catalogue/', import.meta.url)), `${provider}.recording.json`);
  writeFileSync(file, `${JSON.stringify(recording, null, 1)}\n`);
}, 120_000);
