// An emulator of a provider's API, from the `emulate` dev dependency, on loopback: a stand-in written by other people
// from the providers' own documentation, so an entry and the emulator can disagree about a provider fact, where the
// derived fake never does. A world over it sends each request the library builds for a provider URL to the emulator.
import { createEmulator, type EmulatorOptions, type SeedConfig } from 'emulate';
import type { RecordedCall } from '0-integrations/testing';
import { loopbackFetch, type World } from './world.js';

/** A provider URL prefix, and the path at the emulator it is served under (`''`, the same path). */
export type Route = readonly [provider: string, emulated: string];
export type Service = EmulatorOptions['service'];
/** A world on an emulator: every request asked with the status it was answered. */
export type EmulatorWorld = World & { answered: (RecordedCall & { status: number })[]; url: string };

/** The emulator of a service on a port the system picks, seeded; its world maps each route's provider URLs to it. A URL
 * no route names is refused before anything is sent, as is a redirect asked to be followed. */
export async function openEmulator(service: Service, seed: SeedConfig, routes: readonly Route[]): Promise<EmulatorWorld> {
  const emulator = await createEmulator({ service, port: 0, seed });
  // The emulator advertises `localhost`; it listens on 127.0.0.1.
  const url = emulator.url.replace('//localhost:', '//127.0.0.1:');
  const answered: EmulatorWorld['answered'] = [];
  const at = (asked: string) => {
    const route = routes.find(([provider]) => asked === provider || asked.startsWith(provider.endsWith('/') ? provider : `${provider}/`)
      || asked.startsWith(`${provider}?`));
    return route === undefined ? undefined : url + route[1] + asked.slice(route[0].length);
  };
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    const { hostname } = new URL(request.url);
    if (hostname === '127.0.0.1' || hostname === 'localhost') return loopbackFetch(request);
    const target = at(request.url);
    if (target === undefined) throw new Error(`emulator: no route for ${request.url}; nothing sent`);
    const bytes = new Uint8Array(await request.arrayBuffer());
    const answer = await loopbackFetch(target, { method: request.method, headers: request.headers, signal: request.signal,
      ...['GET', 'HEAD'].includes(request.method) ? {} : { body: bytes } });
    answered.push({ method: request.method, url: request.url, headers: Object.fromEntries(request.headers), body: new TextDecoder().decode(bytes), bytes,
      status: answer.status });
    if (request.redirect !== 'manual' && answer.status >= 300 && answer.status < 400) {
      throw new Error(`emulator: a redirect to ${answer.headers.get('location') ?? ''} was asked to be followed; follow it by hand`);
    }
    return answer;
  };
  return { fetch, url, answered, seen: answered,
    serve() { throw new Error('emulator: it answers as itself, never from routes'); },
    script() { throw new Error('emulator: it answers as itself, never from a script'); },
    close: () => emulator.close() };
}

/** An authorize URL as a person's browser plays it on the emulator's sign-in page: the page read, the form of the seeded
 * user whose login it shows posted, as its button would, and the redirect back it answers. */
export async function consent(world: World, authorize: URL, user: string): Promise<URL> {
  const page = await world.fetch(authorize, { redirect: 'manual' });
  if (page.status >= 300 && page.status < 400) return new URL(page.headers.get('location') ?? '');
  const html = await page.text();
  const form = [...html.matchAll(/<form[^>]*action="([^"]*)"[^>]*>([\s\S]*?)<\/form>/gu)]
    .find(([, , inside = '']) => inside.includes(`<span class="user-login">${user}</span>`));
  if (form === undefined) throw new Error(`emulator: the sign-in page (${String(page.status)}) offers no ${user}: ${html.slice(0, 300)}`);
  const [, action = '', inside = ''] = form;
  const fields = [...inside.matchAll(/<input type="hidden" name="([^"]*)" value="([^"]*)"\/>/gu)].map(([, name = '', value = '']): [string, string] => [name, unescape(value)]);
  const back = await world.fetch(new URL(unescape(action), authorize), { method: 'POST', redirect: 'manual', body: new URLSearchParams(fields) });
  const location = back.headers.get('location');
  if (location === null) throw new Error(`emulator: the sign-in answered ${String(back.status)}: ${(await back.text()).slice(0, 300)}`);
  return new URL(location);
}

/** An HTML attribute's text, read back. */
const unescape = (text: string) => text.replace(/&(amp|lt|gt|quot|#39|#x27);/gu, (_all, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"' })[name] ?? "'");
