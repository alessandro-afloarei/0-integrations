import { existsSync, globSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'vitest';
import { lookupNames } from './account.js';
import type { Entry, Value } from './catalogue.js';
import { ProviderHttpError } from './errors.js';
import { classify } from './http-response.js';
import { defaultFetch, filledBase } from './http.js';
import { answerReads, BAD_KEY, GOOD_KEY, onlyRead, playScenario, recordedSignIn, recorder, replayProblem, scrub, signIn, type Exchange,
  type KitScenario, type Recording, type Swap, waitHeaders } from './kit.test-support.js';
import { namesAppKey, parseJson, placeholders, readPath } from './rules.js';
import { kitValues } from './testing.js';

/**
 * Records a provider from a test account, replacing its recording:
 * `RECORD_PROVIDER=<id> RECORD_KEY=… [RECORD_VALUES='{"<plain field>":"…"}'] [RECORD_APP_KEY=…] pnpm vitest run src/record.test.ts`,
 * `RECORD_APP_KEY` the app's own key, for an entry that names `{appKey}`.
 * A module's kit scenario of that name is recorded; else an entry with no module, `src/catalogue/<id>.ts`, signs in,
 * and only what the entry reads from each answer is written. A scenario that names a stand-in also takes the test account's own as
 * `RECORD_ACCOUNT`. Read the file before committing it: a scenario's recording keeps each answer whole.
 */
const provider = process.env.RECORD_PROVIDER ?? '';
const key = process.env.RECORD_KEY ?? '';

/** The kit scenario named `name`, found among every `src/<id>/scenario.test-support.ts` export by its shape. */
async function findScenario(name: string): Promise<KitScenario<unknown, unknown> | undefined> {
  const modules = await Promise.all(globSync('src/*/scenario.test-support.ts')
    .map(file => import(pathToFileURL(file).href) as Promise<Record<string, unknown>>));
  return modules.flatMap(module => Object.values(module)).find((value): value is KitScenario<unknown, unknown> =>
    typeof value === 'object' && value !== null && 'provider' in value && value.provider === name
      && 'page' in value && typeof value.page === 'function');
}

/** The entry `src/catalogue/<id>.ts` exports under its id. */
async function findEntry(id: string): Promise<Entry | undefined> {
  const file = `src/catalogue/${id}.ts`;
  if (!/^[a-z][a-z0-9]*$/u.test(id) || !existsSync(file)) return undefined;
  return Object.values(await import(pathToFileURL(file).href) as Record<string, unknown>).find((value): value is Entry =>
    typeof value === 'object' && value !== null && 'id' in value && value.id === id);
}

/** Swaps what the scenario names by its stand-in for the test account's own on the wire, and back in the answers, so a
 * recording replays without them. */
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

/** The library's own messages: a code, then maybe an entry id and a `{field}` (`template_missing: zoom {accountId}`). */
const OWN_MESSAGE = /^[a-z_]+(: [\w.-]+( \{[\w.]+\})?)?$/u;
/** What failed, by its code and status alone: a provider's text, or a message quoting a value (Node's `Headers.set`
 * quotes its input), never reaches the test's output. */
const failure = (what: string, error: unknown) => `${what} ${error instanceof ProviderHttpError
  ? `${error.code}${error.status === null ? '' : ` (${String(error.status)})`}`
  : error instanceof Error && OWN_MESSAGE.test(error.message) ? error.message : 'an error whose message is not shown'}`;

/** The paths identify or `save` reads a value at, in its answer or in the token answer (`tokenAnswer.` stripped). */
const identityPaths = (value: Value | undefined) => (value === undefined ? [] : lookupNames({ identify: { id: value } })
  .filter(name => !name.startsWith('connection.')).map(name => name.replace(/^tokenAnswer\./u, '')));

/** Signs in to an entry with the test account's key and plain values (a token entry's token request, then identify),
 * then with a bad key, which must be refused as `rejected`; a redirected sign-in is refused. Each answer keeps only the
 * paths the entry reads, and of its headers `retry-after` and the declared wait headers; the key, each plain value
 * given, every token issued, the account identify names and the saved values are swapped for the kit's stand-ins. The
 * result is replayed as the table test replays it, and written only when both sign-ins end as they did live. */
async function recordEntry(whole: Entry, secret: string, given: Readonly<Record<string, string>>, real: typeof fetch): Promise<Exchange[]> {
  const entry = recordedSignIn(whole);
  // A real key goes only to the host the owner names: one the kit fills in may be another's, and a field's default or
  // first choice another region's than the account's.
  const typed = placeholders(/^https:\/\/[^/]*/u.exec(entry.http.baseUrl)?.[0] ?? '');
  const unnamed = typed.find(name => (given[name] ?? '').trim() === '');
  if (unnamed !== undefined) throw new Error(`recording refused: give ${unnamed}, in the base's host, in RECORD_VALUES`);
  // An origin (a token answer's `api_domain`) is sent as its host alone: swapped whole, it leaves no file that replays.
  const origin = typed.find(name => given[name]?.includes('/'));
  if (origin !== undefined) throw new Error(`recording refused: give ${origin}, in RECORD_VALUES, as the host alone`);
  const [auth] = entry.auth;
  if (auth.kind !== 'token' && entry.identify?.request === undefined) throw new Error(`${entry.id} sends no request when it signs in: nothing to record`);
  const kit = kitValues(entry);
  // The app's own key, swapped for the kit's as the person's key is.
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
  // A redirect's target can name the account, and the replay answers each request once.
  if (exchanges.some(({ status }) => status >= 300 && status < 400)) throw new Error('recording refused: the sign-in was redirected: point the entry at the final URL');
  /** Each string or number the good answers hold at one of `paths`, for the stand-in `stand`; a blank one holds nothing. */
  const found = (paths: readonly string[], stand: string) => good.exchanges.flatMap(({ response }) => paths.map(path => readPath(response, path)))
    .flatMap((value): Swap[] => ((typeof value === 'string' && value.trim() !== '') || typeof value === 'number' ? [[String(value), stand]] : []));
  const { values, codes } = answerReads(entry);
  // An answer the sign-in did not accept names no account: there every kept string must be a code, whatever its path.
  // A 2xx token answer is accepted as it is, as `requestToken` takes it; identify's is also read by the entry's rules.
  const tokenUrl = auth.kind === 'token' ? new URL(filledBase(entry, { ...kit, ...given }, auth.request.url)).href : undefined;
  const unaccepted = ({ key: side, method, url, status, headers = {}, response }: Exchange) => side === 'bad' || status < 200 || status >= 300
    || (!(method === 'POST' && url === tokenUrl) && classify(entry, { status, headers: new Headers(headers), data: response }) !== null);
  // Sign-in reads no other header but a declared wait's: a `link` or `content-type` may name the account.
  const kept = (exchange: Exchange): Exchange => ({ ...exchange,
    response: onlyRead(exchange.response, [...values, ...codes], unaccepted(exchange) ? [...values, ...codes] : codes) ?? null,
    headers: Object.fromEntries(Object.entries(exchange.headers ?? {}).filter(([name]) => name === 'retry-after' || waits.includes(name))) });
  const swaps: { sent: Swap[]; answered: Swap[] } = {
    sent: [[secret, GOOD_KEY], ...appKey === 'kit-app-key' ? [] : [[appKey, 'kit-app-key'] as Swap],
      ...Object.entries(kit).flatMap(([name, stand]): Swap[] => (given[name] === undefined || given[name] === stand ? [] : [[given[name], stand]])),
      ...auth.kind === 'token' ? found([auth.request.token ?? 'access_token'], 'kit-token') : []],
    answered: [...found(identityPaths(entry.identify?.id), 'kit-account'), ...found(identityPaths(entry.identify?.name), 'kit-name'),
      ...Object.entries(entry.save ?? {}).flatMap(([name, value]) => found(identityPaths(value), `kit-${name}`))] };
  const written = scrub(exchanges.map(kept), swaps);
  // What dropping and swapping may have changed (a rule on a header not written, a message a rule compared): the file
  // must pass the table test's own replay check.
  const problem = await replayProblem(entry, { provider: entry.id, synthetic: false, source: '', recordedAt: '', exchanges: written });
  if (problem !== null) throw new Error(`recording refused: the file does not replay ${problem}`);
  return written;
}

/** A module's kit scenario of that name, else an entry with no module, recorded from a test account. */
async function record(id: string, secret: string, given: Readonly<Record<string, string>>): Promise<Exchange[]> {
  const scenario = await findScenario(id);
  if (scenario) return recordScenario(scenario, secret);
  // A module's recording is its kit's: a sign-in alone would replace it.
  if (/^[a-z][a-z0-9]*$/u.test(id) && existsSync(`src/${id}/${id}.ts`)) {
    throw new Error(`${id} has a module: it is recorded through a kit scenario in src/${id}/scenario.test-support.ts, and none is named ${id}`);
  }
  const entry = await findEntry(id);
  if (!entry) throw new Error(`no kit scenario or entry for ${id}`);
  return recordEntry(entry, secret, given, defaultFetch(entry));
}

/** `RECORD_VALUES`: a JSON object of strings. The message never quotes it: it may hold a real value. */
function recordValues(): Readonly<Record<string, string>> {
  const values = parseJson(process.env.RECORD_VALUES ?? '{}');
  if (typeof values !== 'object' || values === null || Array.isArray(values) || Object.values(values).some(value => typeof value !== 'string')) {
    throw new Error('RECORD_VALUES must be a JSON object of strings');
  }
  return values as Record<string, string>;
}

/** Writes `<folder>/<provider>.recording.json`, marked as recorded from a test account; an older one is replaced. */
function write(folder: string, name: string, exchanges: Exchange[]): string {
  const recording: Recording = { provider: name, synthetic: false, source: 'Recorded from a test account by src/record.test.ts.',
    recordedAt: new Date().toISOString().slice(0, 10), exchanges };
  const file = join(folder, `${name}.recording.json`);
  writeFileSync(file, `${JSON.stringify(recording, null, 1)}\n`);
  return file;
}

test.runIf(provider !== '' && key !== '')(`records ${provider} from a test account`, async () => {
  write(fileURLToPath(new URL('./catalogue/', import.meta.url)), provider, await record(provider, key, recordValues()));
}, 120_000);
