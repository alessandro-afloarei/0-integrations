'use client';
import { useCallback, useEffect, useId, useRef, useState, type ReactElement, type SyntheticEvent } from 'react';
import { connectKey, connectPath, controlOf, disconnect as removeConnection, listConnections, listProviders, readLanding, wordsFor,
  type ListedConnection, type ListedProvider } from './screen.js';

declare const location: { href: string };
declare const history: { state: unknown; replaceState(state: unknown, unused: string, url: string): void };
type Focusable = { focus(): void };
type Form = { elements: { namedItem(name: string): { value: string } | null }; reset(): void; querySelector(selectors: string): Focusable | null };
type Words = Readonly<Record<string, string>>;
type Refused = { error: string; field?: string };

const say = (words: Words, code: string, provider: { name?: string | undefined; kind?: string } = {}) =>
  wordsFor(code, { provider: provider.name, kind: provider.kind, words });
const answered = async <T,>(request: () => Promise<T>): Promise<T | Refused> => {
  try { return await request(); } catch { return { error: 'unknown' }; }
};

export function useIntegrations(base: string, { words = {} }: { words?: Words } = {}) {
  const [lists, setLists] = useState<{ base: string; status: 'loading' | 'ready' | 'failed'; error?: string; providers: readonly ListedProvider[];
    connections: readonly ListedConnection[] }>({ base, status: 'loading', providers: [], connections: [] });
  if (lists.base !== base) setLists({ base, status: 'loading', providers: [], connections: [] });
  const [landed, setLanded] = useState<ReturnType<typeof readLanding>>(null);
  const mounted = useRef<{ reads: number; removed: Set<string> } | null>(null);
  const refresh = useCallback(async () => {
    const own = mounted.current;
    if (own === null) return;
    const read = (own.reads += 1);
    const [providers, connections] = await Promise.all([listProviders(base), listConnections(base)]);
    if (mounted.current !== own || read !== own.reads) return;
    if ('error' in providers || 'error' in connections) {
      const { error } = 'error' in providers ? providers : connections as Refused;
      setLists(previous => ({ ...previous, status: previous.status === 'ready' ? 'ready' : 'failed', error }));
    } else setLists({ base, status: 'ready', providers, connections: connections.filter(({ id }) => !own.removed.has(id)) });
  }, [base]);
  useEffect(() => {
    const landing = readLanding(location.href);
    if (landing === null) return;
    history.replaceState(history.state, '', landing.url);
    setLanded(landing);
  }, []);
  useEffect(() => {
    // Removed IDs are never reused, but stale reads and reconnects can still return them.
    mounted.current = { reads: 0, removed: new Set() };
    void refresh();
    return () => { mounted.current = null; };
  }, [refresh]);
  return { ...lists, words, landed,
    async connect(provider: ListedProvider, data: Readonly<Record<string, string>>) {
      const own = mounted.current;
      const done = await connectKey(base, provider, data);
      if ('error' in done || own === null || mounted.current !== own) return done;
      if (own.removed.has(done.connection)) return { error: 'connection_unknown' };
      const added: ListedConnection = { id: done.connection, provider: provider.id, kind: provider.kind, account: done.account,
        ...done.unverified && { unverified: true }, status: 'active', lastError: null, lastRefreshedAt: null };
      setLists(previous => ({
        ...previous,
        connections: previous.connections.some(({ id }) => id === added.id)
          ? previous.connections.map(item => (item.id === added.id ? { ...added, account: item.account } : item))
          : [...previous.connections, added],
      }));
      void refresh();
      return done;
    },
    async disconnect(id: string) {
      const own = mounted.current;
      const done = await removeConnection(base, id);
      if ('error' in done && done.error !== 'connection_unknown') return done;
      if (own === null || mounted.current !== own) return done;
      own.removed.add(id);
      setLists(previous => ({ ...previous, connections: previous.connections.filter(connection => connection.id !== id) }));
      void refresh();
      return done;
    } };
}
type Integrations = ReturnType<typeof useIntegrations>;

type ProviderFormProps = { state: Pick<Integrations, 'base' | 'words' | 'landed' | 'connect'>;
  provider: ListedProvider; className?: string };

export function ProviderForm(props: ProviderFormProps): ReactElement {
  return <ProviderFormForBase key={props.state.base} {...props} />;
}

function ProviderFormForBase({ state, provider, className }: ProviderFormProps): ReactElement {
  const id = useId();
  const form = useRef<Form>(null);
  const sending = useRef(false);
  const [outcome, setOutcome] = useState<{ state: 'idle' | 'submitting' | 'connected'; unverified?: true } | ({ state: 'refused' } & Refused)>({ state: 'idle' });
  const { landed } = state;
  const refused: Refused | undefined = outcome.state === 'refused' ? outcome
    : landed?.provider === provider.id && landed.error !== undefined ? { error: landed.error, ...landed.field !== undefined && { field: landed.field } } : undefined;
  const invalid = refused && (provider.fields.find(field => field.name === refused.field)
    ?? (refused.error === 'rejected' && provider.kind !== 'oauth2' ? provider.fields.find(field => field.secret === true) : undefined));
  const message = outcome.state === 'connected' ? say(state.words, outcome.unverified ? 'saved' : 'connected', provider)
    : outcome.state === 'refused' && invalid === undefined ? say(state.words, outcome.error, provider) : undefined;
  useEffect(() => {
    if (outcome.state === 'refused' && outcome.error === 'connection_unknown') return;
    if (outcome.state === 'refused' || outcome.state === 'connected') form.current?.querySelector('[aria-invalid="true"], [data-slot="form-message"]')?.focus();
  }, [outcome]);
  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    const sent = form.current;
    if (sending.current || sent === null) return;
    sending.current = true;
    const data = Object.fromEntries(provider.fields.map(({ name }) => [name, sent.elements.namedItem(name)?.value ?? '']));
    setOutcome({ state: 'submitting' });
    const done = await answered(() => state.connect(provider, data));
    sending.current = false;
    if ('error' in done) setOutcome({ state: 'refused', ...done });
    else { sent.reset(); setOutcome({ state: 'connected', ...done.unverified && { unverified: true } }); }
  }
  const consent = provider.help === undefined ? undefined : `${id}-consent`;
  const status = outcome.state === 'idle' && refused ? 'refused' : outcome.state;
  const submitting = outcome.state === 'submitting';
  return (
    <form ref={form} method="post" action={connectPath(state.base, provider)} className={className} data-slot="provider-form" data-state={status}
      data-provider={provider.id} aria-busy={submitting || undefined} onSubmit={provider.kind === 'oauth2' ? undefined : event => void submit(event)}>
      <fieldset disabled={submitting}>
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
                : <input {...shared} type={control.type} placeholder={control.placeholder} autoComplete={control.type === 'password' ? 'new-password' : 'off'} />}
              {help !== undefined && <p id={help} data-slot="field-help">{field.help}</p>}
              {error !== undefined && refused && <p id={error} data-slot="field-error">{say(state.words, refused.error, provider)}</p>}
            </div>
          );
        })}
      </fieldset>
      {consent !== undefined && <p id={consent} data-slot="consent">{provider.help}</p>}
      {provider.kind !== 'oauth2' && <p data-slot="form-message" role="status" tabIndex={-1}>{message}</p>}
      <button type="submit" aria-disabled={submitting || undefined} aria-describedby={consent}>{say(state.words, 'label:connect', provider)}</button>
    </form>
  );
}

type ConnectionListProps = { state: Pick<Integrations, 'status' | 'error' | 'words' | 'providers' | 'connections' | 'disconnect'> & Partial<Pick<Integrations, 'base'>>;
  className?: string };

export function ConnectionList(props: ConnectionListProps): ReactElement {
  return <ConnectionListForBase key={props.state.base} {...props} />;
}

function ConnectionListForBase({ state, className }: ConnectionListProps): ReactElement {
  const own = useRef<Focusable>(null);
  const shown = state.status !== 'ready' ? state.status : state.connections.length > 0 ? 'idle' : state.error === undefined ? 'empty' : 'failed';
  const line = { loading: 'label:loading', empty: 'label:no_connections' };
  const providers = new Map(state.providers.map(provider => [provider.id, provider]));
  const counts = new Map<string, number>();
  const rows = state.connections.map(connection => {
    const listed = providers.get(connection.provider);
    const provider = listed?.name ?? connection.provider;
    const name = connection.account === null ? provider : `${provider} · ${connection.account.name}`;
    const position = (counts.get(name) ?? 0) + 1;
    counts.set(name, position);
    return { connection, listed, name, position };
  });
  return (
    <div ref={own} tabIndex={-1} className={className} data-slot="connections" data-state={shown}>
      {shown === 'idle'
        ? <ul>{rows.map(({ connection, listed, name, position }) => <Connection key={connection.id} state={state} connection={connection}
          listed={listed} name={counts.get(name) === 1 ? name : `${name} · ${String(position)}`} onGone={() => own.current?.focus()} />)}</ul>
        : shown !== 'failed' && <p role="status">{say(state.words, line[shown])}</p>}
      {state.status !== 'loading' && <p role="alert">{(shown === 'failed' || state.error !== undefined) && say(state.words, state.error ?? 'unknown')}</p>}
    </div>
  );
}

function Connection({ state, connection, listed, name, onGone }: { state: Pick<Integrations, 'words' | 'disconnect'> & Partial<Pick<Integrations, 'base'>>; connection: ListedConnection;
  listed: ListedProvider | undefined; name: string; onGone: () => void }) {
  const [step, setStep] = useState<'idle' | 'cancelled' | 'confirming' | 'removing'>('idle');
  const [error, setError] = useState<string>();
  const provider = listed ?? { name: connection.provider, kind: connection.kind };
  const named = { ...provider, name };
  const removing = step === 'removing';
  const health = connection.status;
  const status = health === 'needs_reauth' ? 'label:needs_reauth' : connection.unverified ? 'label:unverified' : undefined;
  const remove = async () => {
    setStep('removing');
    const done = await answered(() => state.disconnect(connection.id));
    if (!('error' in done) || done.error === 'connection_unknown') { setStep('idle'); onGone(); }
    else { setError(done.error); setStep('cancelled'); }
  };
  return (
    <li data-slot="connection" data-state={step === 'cancelled' ? 'idle' : step} data-health={health} data-provider={connection.provider} aria-busy={removing || undefined}
      onKeyDown={event => { if (event.key === 'Escape' && step === 'confirming') setStep('cancelled'); }}>
      {named.name}
      {status !== undefined && <span data-slot="connection-status" role="status">{say(state.words, status, named)}</span>}
      {health === 'needs_reauth' && state.base !== undefined && connection.kind === 'oauth2' && listed?.kind === 'oauth2' && step !== 'confirming' && !removing && (
        <form method="post" action={connectPath(state.base, listed, connection.id)} data-slot="reconnect">
          <button type="submit">{say(state.words, 'label:reconnect', named)}</button>
        </form>
      )}
      {step === 'confirming' || removing
        ? <>
          <p data-slot="confirm">{say(state.words, 'label:disconnect_confirm', named)}</p>
          <button type="button" autoFocus aria-disabled={removing || undefined} aria-label={say(state.words, 'label:disconnect_yes_named', named)} onClick={() => { if (!removing) void remove(); }}>{say(state.words, 'label:disconnect_yes', named)}</button>
          <button type="button" disabled={removing} aria-label={say(state.words, 'label:disconnect_keep_named', named)} onClick={() => { setStep('cancelled'); }}>{say(state.words, 'label:disconnect_keep', named)}</button>
        </>
        : <button type="button" autoFocus={step === 'cancelled'} onClick={() => { setError(undefined); setStep('confirming'); }}>
          {say(state.words, 'label:disconnect', named)}</button>}
      {error !== undefined && <p data-slot="connection-error" role="alert">{say(state.words, error, provider)}</p>}
    </li>
  );
}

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
