'use client';
import { useCallback, useEffect, useId, useRef, useState, type ReactElement, type SyntheticEvent } from 'react';
import { connectKey, connectPath, controlOf, disconnect as removeConnection, listConnections, listProviders, readLanding, wordsFor,
  type ListedConnection, type ListedProvider } from './screen.js';

// What this file reads of the browser, typed here alone: the DOM library, referenced from one file, would type every
// file of the package. Each is read in an effect or an event, never while rendering, so the screen renders on a server.
declare const location: { href: string };
declare const history: { state: unknown; replaceState(state: unknown, unused: string, url: string): void };
type Focusable = { focus(): void };
type Form = { elements: { namedItem(name: string): { value: string } | null }; reset(): void; querySelector(selectors: string): Focusable | null };

type Words = Readonly<Record<string, string>>;
type Refused = { error: string; field?: string };
const say = (words: Words, code: string, provider: { name?: string | undefined; kind?: string } = {}) =>
  wordsFor(code, { provider: provider.name, kind: provider.kind, words });
/** A request's answer, a rejection read as the generic failure: an app composing the parts may pass a `connect` or a
 * `disconnect` of its own that throws, and a form or a row waiting on it must still settle. */
async function answered<T>(request: () => Promise<T>): Promise<T | Refused> {
  try { return await request(); } catch { return { error: 'unknown' }; }
}

/** The connect screen's state: the providers the app offers and the person's connections, read from the handler at
 * `base` once mounted; the landing read once from the page's URL, which is then cleaned; and the key or token connect and
 * the disconnect, each reading the lists again once done. */
export function useIntegrations(base: string, { words = {} }: { words?: Words } = {}) {
  const [lists, setLists] = useState<{ status: 'loading' | 'ready' | 'failed'; error?: string; providers: readonly ListedProvider[];
    connections: readonly ListedConnection[] }>({ status: 'loading', providers: [], connections: [] });
  const [landed, setLanded] = useState<ReturnType<typeof readLanding>>(null);
  // This mount's reads, counted: none starts once unmounted, and an answer older than the last read, or to an earlier
  // mount, is dropped.
  const mounted = useRef<{ reads: number } | null>(null);
  const refresh = useCallback(async () => {
    const own = mounted.current;
    if (own === null) return;
    const read = (own.reads += 1);
    const [providers, connections] = await Promise.all([listProviders(base), listConnections(base)]);
    if (mounted.current !== own || read !== own.reads) return;
    if ('error' in providers || 'error' in connections) {
      const { error } = 'error' in providers ? providers : connections as Refused;
      // Read before, the lists stay as shown and say why they could not be read again: the screen is never blanked.
      setLists(previous => ({ ...previous, status: previous.status === 'ready' ? 'ready' : 'failed', error }));
    } else setLists({ status: 'ready', providers, connections });
  }, [base]);
  useEffect(() => {
    const landing = readLanding(location.href);
    if (landing === null) return;
    history.replaceState(history.state, '', landing.url);
    setLanded(landing);
  }, []);
  useEffect(() => {
    mounted.current = { reads: 0 };
    void refresh();
    return () => { mounted.current = null; };
  }, [refresh]);
  return { ...lists, base, words, landed,
    async connect(provider: ListedProvider, data: Readonly<Record<string, string>>) {
      const listed = lists.connections;
      const done = await connectKey(base, provider, data);
      if ('error' in done) return done;
      // New, listed at once whatever the next read does; listed when sent or answered (a reconnect, a disconnect meanwhile), left as is.
      const added = { id: done.connection, provider: provider.id, kind: provider.kind, account: done.account };
      const isNew = (connections: readonly ListedConnection[]) => connections.every(({ id }) => id !== added.id);
      if (isNew(listed)) setLists(previous => isNew(previous.connections) ? { ...previous, connections: [...previous.connections, added] } : previous);
      void refresh();
      return done;
    },
    async disconnect(id: string) {
      const done = await removeConnection(base, id);
      if ('error' in done && done.error !== 'connection_unknown') return done;
      // Gone: off the list at once, whether the read that follows answers or not.
      setLists(previous => ({ ...previous, connections: previous.connections.filter(connection => connection.id !== id) }));
      void refresh();
      return done;
    } };
}
type Integrations = ReturnType<typeof useIntegrations>;

/** One provider's form. An OAuth 2 start is left to the browser: it posts the form to the handler, which sends the person
 * on to the provider, with script or without. A key or token form is sent by script, as JSON, and shows its outcome. */
export function ProviderForm({ state, provider, className }: { state: Pick<Integrations, 'base' | 'words' | 'landed' | 'connect'>;
  provider: ListedProvider; className?: string }): ReactElement {
  const id = useId();
  const form = useRef<Form>(null);
  const sending = useRef(false);
  const [outcome, setOutcome] = useState<{ state: 'idle' | 'submitting' | 'connected' } | ({ state: 'refused' } & Refused)>({ state: 'idle' });
  const { landed } = state;
  const refused: Refused | undefined = outcome.state === 'refused' ? outcome
    : landed?.provider === provider.id && landed.error !== undefined ? { error: landed.error, ...landed.field !== undefined && { field: landed.field } } : undefined;
  // The field a refusal is about: the one it names, else a refused key's first secret field, which is the credential.
  const invalid = refused && (provider.fields.find(field => field.name === refused.field)
    ?? (refused.error === 'rejected' && provider.kind !== 'oauth2' ? provider.fields.find(field => field.secret === true) : undefined));
  // A refusal of no field is the form's own message; a landing's is the Landing's.
  const message = outcome.state === 'connected' ? say(state.words, 'connected', provider)
    : outcome.state === 'refused' && invalid === undefined ? say(state.words, outcome.error, provider) : undefined;
  useEffect(() => {
    if (outcome.state === 'refused' || outcome.state === 'connected') form.current?.querySelector('[aria-invalid="true"], [data-slot="form-message"]')?.focus();
  }, [outcome]);
  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    const sent = form.current;
    if (sending.current || sent === null) return;
    sending.current = true;
    const data = Object.fromEntries(provider.fields.map(({ name }) => [name, sent.elements.namedItem(name)?.value ?? '']));
    // The fields stay as sent until the answer is shown: nothing typed meanwhile is cleared or marked by it.
    setOutcome({ state: 'submitting' });
    const done = await answered(() => state.connect(provider, data));
    sending.current = false;
    if ('error' in done) setOutcome({ state: 'refused', ...done });
    else { sent.reset(); setOutcome({ state: 'connected' }); }
  }
  const consent = provider.help === undefined ? undefined : `${id}-consent`;
  const status = outcome.state === 'idle' && refused ? 'refused' : outcome.state;
  return (
    <form ref={form} method="post" action={connectPath(state.base, provider)} className={className} data-slot="provider-form" data-state={status}
      data-provider={provider.id} aria-busy={outcome.state === 'submitting' || undefined} onSubmit={provider.kind === 'oauth2' ? undefined : event => void submit(event)}>
      <fieldset disabled={outcome.state === 'submitting'}>
        <legend>{provider.name}</legend>
        {provider.fields.map((field, index) => {
          const control = controlOf(field);
          const at = `${id}-${String(index)}`;
          const help = field.help === undefined ? undefined : `${at}-help`;
          const error = field === invalid ? `${at}-error` : undefined;
          const shared = { id: at, name: control.name, required: control.required, 'aria-invalid': error !== undefined || undefined,
            'aria-describedby': [help, error].filter(Boolean).join(' ') || undefined };
          return (
            <div key={field.name} data-slot="field" data-state={error === undefined ? 'idle' : 'refused'}>
              <label htmlFor={at}>{field.title}</label>
              {control.type === 'select'
                ? <select {...shared} defaultValue={control.selected}>{control.options.map(option => <option key={option} value={option}>{option}</option>)}</select>
                // A secret is a new password, never filled with a login the browser saved for the app; the rest are off.
                : <input {...shared} type={control.type} placeholder={control.placeholder} autoComplete={control.type === 'password' ? 'new-password' : 'off'} />}
              {help !== undefined && <p id={help} data-slot="field-help">{field.help}</p>}
              {error !== undefined && refused && <p id={error} data-slot="field-error">{say(state.words, refused.error, provider)}</p>}
            </div>
          );
        })}
      </fieldset>
      {consent !== undefined && <p id={consent} data-slot="consent">{provider.help}</p>}
      {provider.kind !== 'oauth2' && <p data-slot="form-message" role="status" tabIndex={-1}>{message}</p>}
      <button type="submit" aria-describedby={consent}>{say(state.words, 'label:connect', provider)}</button>
    </form>
  );
}

/** The person's connections, each with its disconnect: a second button confirms it, and Keep or Escape cancels. While the
 * lists load, or when they could not be read, it says so instead. */
export function ConnectionList({ state, className }: { state: Pick<Integrations, 'status' | 'error' | 'words' | 'providers' | 'connections' | 'disconnect'>;
  className?: string }): ReactElement {
  const own = useRef<Focusable>(null);
  const shown = state.status !== 'ready' ? state.status : state.connections.length > 0 ? 'idle' : state.error === undefined ? 'empty' : 'failed';
  const line = { loading: 'label:loading', empty: 'label:no_connections' };
  // Each row by its provider's name, then its account's; rows that would still read the same add their place among them.
  const names = state.connections.map(({ provider, account }) =>
    [state.providers.find(({ id }) => id === provider)?.name ?? provider, ...account === null ? [] : [account.name]].join(' · '));
  const placed = names.map((name, index) => names.indexOf(name) === names.lastIndexOf(name) ? name
    : `${name} · ${String(names.slice(0, index + 1).filter(other => other === name).length)}`);
  return (
    <div ref={own} tabIndex={-1} className={className} data-slot="connections" data-state={shown}>
      {shown === 'idle'
        ? <ul>{state.connections.map((connection, index) => <Connection key={connection.id} state={state} connection={connection}
          name={placed[index] ?? connection.provider} onGone={() => own.current?.focus()} />)}</ul>
        : shown !== 'failed' && <p role="status">{say(state.words, line[shown])}</p>}
      {/* The failure's one live line, there and empty once the lists are read, so a failure is announced, and once only. */}
      {state.status !== 'loading' && <p role="alert">{(shown === 'failed' || state.error !== undefined) && say(state.words, state.error ?? 'unknown')}</p>}
    </div>
  );
}

function Connection({ state, connection, name, onGone }: { state: Pick<Integrations, 'words' | 'providers' | 'disconnect'>; connection: ListedConnection;
  name: string; onGone: () => void }) {
  const [step, setStep] = useState<'idle' | 'cancelled' | 'confirming' | 'removing'>('idle');
  const [error, setError] = useState<string>();
  const provider = state.providers.find(({ id }) => id === connection.provider) ?? { name: connection.provider, kind: connection.kind };
  const named = { ...provider, name };
  const removing = step === 'removing';
  const remove = async () => {
    setStep('removing');
    const done = await answered(() => state.disconnect(connection.id));
    // Gone, the row is done removing whatever its list says, and focus goes to the list. Refused, its action comes back.
    if (!('error' in done) || done.error === 'connection_unknown') { setStep('idle'); onGone(); }
    else { setError(done.error); setStep('cancelled'); }
  };
  return (
    <li data-slot="connection" data-state={step === 'cancelled' ? 'idle' : step} data-provider={connection.provider} aria-busy={removing || undefined}
      onKeyDown={event => { if (event.key === 'Escape' && step === 'confirming') setStep('cancelled'); }}>
      {named.name}
      {step === 'confirming' || removing
        ? <>
          <p data-slot="confirm">{say(state.words, 'label:disconnect_confirm', named)}</p>
          {/* Pressed, it keeps focus while the request runs: `disabled` would send focus to the page, so it ignores presses instead. */}
          <button type="button" autoFocus aria-disabled={removing || undefined} aria-label={say(state.words, 'label:disconnect_yes_named', named)} onClick={() => { if (!removing) void remove(); }}>{say(state.words, 'label:disconnect_yes', named)}</button>
          <button type="button" disabled={removing} aria-label={say(state.words, 'label:disconnect_keep_named', named)} onClick={() => { setStep('cancelled'); }}>{say(state.words, 'label:disconnect_keep', named)}</button>
        </>
        : <button type="button" autoFocus={step === 'cancelled'} onClick={() => { setError(undefined); setStep('confirming'); }}>
          {say(state.words, 'label:disconnect', named)}</button>}
      {error !== undefined && <p data-slot="connection-error" role="alert">{say(state.words, error, provider)}</p>}
    </li>
  );
}

/** What a connect that came back to this page says: that the provider is connected, or why not. It takes focus. */
export function Landing({ state, className }: { state: Pick<Integrations, 'words' | 'providers' | 'landed' | 'status'>; className?: string }): ReactElement | null {
  const own = useRef<Focusable>(null);
  const { landed } = state;
  const shown = landed !== null && state.status !== 'loading';
  useEffect(() => { if (shown) own.current?.focus(); }, [shown]);
  if (!shown) return null;
  const provider = { name: state.providers.find(({ id }) => id === landed.provider)?.name, kind: 'oauth2' };
  return (
    <p ref={own} className={className} data-slot="landing" data-state={landed.error === undefined ? 'connected' : 'refused'}
      data-provider={landed.provider} role={landed.error === undefined ? 'status' : 'alert'} tabIndex={-1}>
      {say(state.words, landed.error ?? 'connected', provider)}
    </p>
  );
}

/** The whole connect screen for the handler at `base`: the landing, the person's connections, and a form for each provider. */
export function Connect({ base, words, className }: { base: string; words?: Words; className?: string }): ReactElement {
  const state = useIntegrations(base, words === undefined ? {} : { words });
  return (
    <div className={className} data-slot="connect" data-state={state.status}>
      <Landing state={state} />
      <ConnectionList state={state} />
      {state.status === 'ready' && state.providers.map(provider => <ProviderForm key={provider.id} state={state} provider={provider} />)}
    </div>
  );
}
