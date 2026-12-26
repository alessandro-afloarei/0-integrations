// A worker in a process of its own, for a test that kills it.
import postgres from 'postgres';
import { integrations } from '0-integrations/handler';
import { postgresKeys, postgresStore } from '0-integrations/postgres';
import { catalogueSource, syncWorker } from '0-integrations/sync';
import { keySource } from '0-integrations/vault';

const { DATABASE_URL, FAKE_ORIGIN, APP_KEY, ENTRY, STREAMS, CLAIM_MS } = process.env;
// The test holds the other end, so this process ends with it, however the test ends.
process.stdin.on('end', () => { process.exit(); }).resume();

const entry = JSON.parse(ENTRY), sql = postgres(DATABASE_URL, { max: 4 });
const query = (text, params) => sql.unsafe(text, params), store = postgresStore(query);
const app = integrations({ entries: [entry], baseUrl: 'http://127.0.0.1/integrations', store, keys: postgresKeys(query), returnTo: '/done',
  keySource: keySource({ 1: Buffer.from(APP_KEY, 'hex') }), user: () => Promise.resolve(null),
  fetch: (input, init) => {
    const request = new Request(input, init), { origin, pathname, search } = new URL(request.url);
    return fetch(FAKE_ORIGIN + pathname + search, { headers: [...request.headers, ['x-world-origin', origin]], signal: request.signal });
  } });
await syncWorker({ app, store, query, sources: [catalogueSource(entry, JSON.parse(STREAMS))], claimMs: Number(CLAIM_MS) }).run(new AbortController().signal);
