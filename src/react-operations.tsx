'use client';
import { useCallback, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from 'react';
import type { ConnectionDetail, Page, WatchedConnection, WatchedProblem } from './operations.js';
import type { AuditEntry } from './audit.js';
import { ask, root, type Refused, type Words } from './screen.js';
import type { SyncStatus } from './sync.js';

type View = 'problems' | 'connections' | 'log';
type Loaded<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'failed'; error: string };
type Sent = { elements: { namedItem(name: string): { value: string } | null } };

/** What the screens say. Give `words` with the same keys to say it in your own way or language. `{…}` is filled in. */
export const OPERATION_WORDS: Words = {
  'view.problems': 'Problems', 'view.connections': 'Connections', 'view.log': 'Log', loading: 'Loading…', more: 'Show more', back: 'Back', refresh: 'Refresh',
  'problems.none': 'Nothing is broken right now.', 'connections.none': 'No connection matches.', 'log.none': 'Nothing has been recorded yet.', 'streams.none': 'Nothing is synced.',
  customer: 'Customer', service: 'Service', status: 'Status', problem: 'What is wrong', actor: 'Who has to act', since: 'Since', affects: 'Affects', when: 'When', who: 'Who', what: 'What', act: 'To do', times: 'Times', result: 'Result',
  stream: 'Synced', state: 'State', fresh: 'As of', records: 'Records', search: 'Search', 'search.go': 'Search', 'status.any': 'Any status', open: 'Open {name}', person: 'Person', renewed: 'Sign-in renewed',
  'cause.reconnect_needed': 'The sign-in has ended', 'cause.access_denied': 'The account may not read or write this', 'cause.provider_unavailable': 'The service does not answer', 'cause.rate_limited': 'The service asks for fewer requests',
  'cause.provider_error': 'The service refuses the sync', 'cause.deletions_held': 'A large deletion waits for a yes', 'cause.destination_failed': 'Your app could not save the records', 'cause.stream_unknown': 'The worker does not know this stream',
  'cause.id_missing': 'The records have no id', 'cause.internal_error': 'Something failed in your app',
  'actor.customer': 'The customer', 'actor.app': 'Your team', 'actor.provider': 'The service, so wait',
  'connection.active': 'Connected', 'connection.needs_reauth': 'Has to connect again',
  'sync.idle': 'Up to date', 'sync.syncing': 'Reading', 'sync.failing': 'Failing', 'sync.blocked': 'Stopped', 'sync.held': 'Deletion on hold', 'sync.disabled': 'Switched off',
  'action.sync': 'Read now', 'action.sync.done': 'Asked to read now.', 'action.close': 'Take off the list', 'action.close.done': 'Taken off the list.',
  'action.deletions': 'Delete {count} here too', 'action.deletions.ask': '{count} records are gone at the service. Delete them here too?', 'action.deletions.done': 'The records will be deleted.', 'action.keep': 'Not now',
  'log.connection.connected': 'Connected', 'log.connection.reconnected': 'Connected again', 'log.connection.disconnected': 'Disconnected', 'log.connection.deauthorized': 'Removed at the service', 'log.connection.needs_reauth': 'Sign-in ended',
  'log.data.read': 'Read', 'log.data.written': 'Changed', 'log.data.deleted': 'Deleted', 'log.sync.asked': 'Asked to read now', 'log.sync.deletions_confirmed': 'Confirmed a deletion', 'log.problem.closed': 'Took a problem off the list',
  'log.ok': 'Done', 'log.failed': 'Failed: {error}', 'who.sync': 'Sync', 'who.unknown': 'Not said',
  'error.operator_refused': 'You may not see this.', 'error.connection_unknown': 'This connection is gone.', 'error.deletions_changed': 'The number has changed. Look again before you confirm.', 'error.problem_unknown': 'This problem is over already.',
  'error.network_failed': 'The server could not be reached. Try again.', error: 'Something went wrong. Try again.',
};

const sayer = (words: Words) => {
  const table: Words = { ...OPERATION_WORDS, ...words };
  // What has no words of its own, such as an action your app added to the log, is shown by its name.
  return (key: string, fill: Readonly<Record<string, string | number>> = {}) => (table[key] ?? (key.startsWith('error.') ? table.error : undefined) ?? key.replace(/^(?:log|cause|sync|connection)\./u, ''))
    .replace(/\{(\w+)\}/gu, (whole, name: string) => String(fill[name] ?? whole));
};
type Say = ReturnType<typeof sayer>;
const get = <T,>(url: string) => ask<T>(url, {}, globalThis.fetch, body => typeof body === 'object' && body !== null);

function useLoaded<T extends object>(url: string): [Loaded<T>, () => Promise<void>, (change: (before: T) => T) => void] {
  const [loaded, setLoaded] = useState<{ url: string; state: Loaded<T> }>({ url, state: { status: 'loading' } }), latest = useRef(0);
  const load = useCallback(async () => {
    const mine = ++latest.current, done = await get<T>(url);
    if (mine === latest.current) setLoaded({ url, state: 'error' in done ? { status: 'failed', error: done.error } : { status: 'ready', data: done } });
  }, [url]);
  useEffect(() => { void load(); return () => { latest.current++; }; }, [load]);
  const change = useCallback((made: (before: T) => T) => { setLoaded(before => (before.url === url && before.state.status === 'ready' ? { url, state: { status: 'ready', data: made(before.state.data) } } : before)); }, [url]);
  // What was loaded for another address is never shown for this one.
  return [loaded.url === url ? loaded.state : { status: 'loading' }, load, change];
}

/** A list that comes in pages: `more` is the button for the next one, and what went wrong with it. */
function usePages<T>(url: string, cursor: 'after' | 'before', say: Say): { loaded: Loaded<Page<T>>; load: () => Promise<void>; more: ReactNode } {
  const [loaded, load, change] = useLoaded<Page<T>>(url), [failed, setFailed] = useState<{ url: string; error: string }>(), next = loaded.status === 'ready' ? loaded.data.next : null;
  const add = async (from: string) => {
    const page = await get<Page<T>>(`${url}&${cursor}=${encodeURIComponent(from)}`);
    setFailed('error' in page ? { url, error: page.error } : undefined);
    // Pressed twice, a page is added once.
    if (!('error' in page)) change(before => (before.next === from ? { items: [...before.items, ...page.items], next: page.next } : before));
  };
  return { loaded, load, more: <>
    {next !== null && <button type="button" data-slot="more" onClick={() => { void add(next); }}>{say('more')}</button>}
    {failed?.url === url && <p role="alert" data-slot="message" data-state="failed">{say(`error.${failed.error}`)}</p>}</> };
}

const Time = ({ at }: { at: string | null }) => (at === null ? null : <time dateTime={at}>{new Date(at).toLocaleString()}</time>);
const accountOf = (providerName: string, account: string | null | undefined) => (account ? `${providerName} · ${account}` : providerName);

function Table({ slot, say, columns, children }: { slot: string; say: Say; columns: readonly string[]; children: ReactNode }) {
  return <table data-slot={slot}><thead><tr>{columns.map(column => <th key={column} scope="col">{say(column)}</th>)}</tr></thead><tbody>{children}</tbody></table>;
}
function State<T>({ of, say, empty, children }: { of: Loaded<T>; say: Say; empty: (data: T) => string | undefined; children: (data: T) => ReactNode }) {
  if (of.status === 'loading') return <p role="status" data-slot="message" data-state="loading">{say('loading')}</p>;
  if (of.status === 'failed') return <p role="alert" data-slot="message" data-state="failed">{say(`error.${of.error}`)}</p>;
  const none = empty(of.data);
  return none === undefined ? <>{children(of.data)}</> : <p role="status" data-slot="message" data-state="empty">{say(none)}</p>;
}
const heading = (say: Say, view: View, load?: () => Promise<void>) => <header data-slot="heading"><h2>{say(`view.${view}`)}</h2>{load && <button type="button" onClick={() => { void load(); }}>{say('refresh')}</button>}</header>;
function Open({ id, name, tenantId, say, onOpen }: { id: string; name: string; tenantId: string; say: Say; onOpen: (id: string) => void }) {
  return <button type="button" aria-label={say('open', { name: `${name}, ${tenantId}` })} onClick={() => { onOpen(id); }}>{name}</button>;
}
type Screen = { base: string; say: Say; onOpen: (id: string) => void };

function ProblemRows({ problems, say, onOpen }: { problems: readonly WatchedProblem[]; say: Say; onOpen?: (id: string) => void }) {
  return <>{problems.map(problem => (
    <tr key={`${problem.connectionId} ${problem.cause}`} data-slot="problem" data-cause={problem.cause} data-actor={problem.actor}>
      {onOpen && <><td>{problem.tenantId}</td><td><Open id={problem.connectionId} name={accountOf(problem.providerName, problem.account)} tenantId={problem.tenantId} say={say} onOpen={onOpen} /></td></>}
      <td>{say(`cause.${problem.cause}`)}{problem.detail !== null && <> <code data-slot="detail">{problem.detail}</code></>}</td>
      <td>{say(`actor.${problem.actor}`)}</td>
      <td><Time at={problem.since} /></td>
      <td>{[...problem.streams, ...problem.operations].join(', ')}</td>
    </tr>))}</>;
}

/** What is broken right now, the oldest first. */
function Problems({ base, say, onOpen }: Screen) {
  const [loaded, load] = useLoaded<WatchedProblem[]>(`${base}/problems`);
  return <section data-slot="problems">{heading(say, 'problems', load)}
    <State of={loaded} say={say} empty={problems => (problems.length === 0 ? 'problems.none' : undefined)}>{problems =>
      <Table slot="problem-table" say={say} columns={['customer', 'service', 'problem', 'actor', 'since', 'affects']}><ProblemRows problems={problems} say={say} onOpen={onOpen} /></Table>}</State></section>;
}

/** Every connection, with a search over customer, person, service and account. */
function Connections({ base, say, onOpen }: Screen) {
  const id = useId(), [asked, setAsked] = useState({ search: '', status: '' });
  const { loaded, load, more } = usePages<WatchedConnection>(`${base}/connections?${new URLSearchParams(asked).toString()}`, 'after', say);
  return <section data-slot="connections">{heading(say, 'connections', load)}
    <form role="search" data-slot="search" onSubmit={event => { event.preventDefault(); const { elements } = event.currentTarget as unknown as Sent; setAsked({ search: elements.namedItem('search')?.value ?? '', status: elements.namedItem('status')?.value ?? '' }); }}>
      <label htmlFor={`${id}-search`}>{say('search')}</label><input id={`${id}-search`} name="search" type="search" />
      <label htmlFor={`${id}-status`}>{say('status')}</label>
      <select id={`${id}-status`} name="status">{[['', 'status.any'], ['active', 'connection.active'], ['needs_reauth', 'connection.needs_reauth']].map(([value, word = '']) => <option key={value} value={value}>{say(word)}</option>)}</select>
      <button type="submit">{say('search.go')}</button>
    </form>
    <State of={loaded} say={say} empty={({ items }) => (items.length === 0 ? 'connections.none' : undefined)}>{({ items }) => <>
      <Table slot="connection-table" say={say} columns={['customer', 'person', 'service', 'status', 'renewed']}>{items.map(connection => {
        const status = connection.status ?? 'active';
        return <tr key={connection.id} data-slot="connection" data-status={status}>
          <td>{connection.tenantId}</td><td>{connection.ownerId}</td><td><Open id={connection.id} name={accountOf(connection.providerName, connection.account?.name)} tenantId={connection.tenantId} say={say} onOpen={onOpen} /></td>
          <td>{say(`connection.${status}`)}</td><td><Time at={connection.lastRefreshedAt ?? null} /></td></tr>;
      })}</Table>
      {more}
    </>}</State></section>;
}

/** Who did what, the last first: everywhere, or with one connection. */
function Log({ base, say, connection }: { base: string; say: Say; connection?: string }) {
  const { loaded, load, more } = usePages<AuditEntry>(`${base}/log?${new URLSearchParams(connection === undefined ? {} : { connection }).toString()}`, 'before', say);
  const who = ({ actor, purpose }: AuditEntry) => actor ?? say(purpose === 'sync' ? 'who.sync' : 'who.unknown');
  return <section data-slot="log">{heading(say, 'log', connection === undefined ? load : undefined)}
    <State of={loaded} say={say} empty={({ items }) => (items.length === 0 ? 'log.none' : undefined)}>{({ items }) => <>
      <Table slot="log-table" say={say} columns={['when', ...connection === undefined ? ['customer', 'service'] : [], 'who', 'what', 'times', 'result']}>{items.map(entry =>
        <tr key={entry.id} data-slot="entry" data-action={entry.action} data-state={entry.error === null ? 'done' : 'failed'}>
          <td><Time at={entry.at} /></td>{connection === undefined && <><td>{entry.tenantId}</td><td>{entry.provider}</td></>}<td>{who(entry)}</td>
          <td>{say(`log.${entry.action}`)}{entry.operation !== null && <> <code>{entry.operation}</code></>}</td><td>{entry.times}</td><td>{entry.error === null ? say('log.ok') : say('log.failed', { error: entry.error })}</td></tr>)}</Table>
      {more}
    </>}</State></section>;
}

function Stream({ stream, say, onConfirm }: { stream: SyncStatus; say: Say; onConfirm: (count: number) => void }) {
  // The number the person was shown: more may be held by the time they answer.
  const [count, setCount] = useState<number>();
  return <tr data-slot="stream" data-state={stream.state}>
    <td>{stream.stream}</td><td>{say(`sync.${stream.state}`)}{stream.reason !== null && <> · {say(`cause.${stream.reason}`)}</>}</td><td><Time at={stream.freshAsOf} /></td><td>{stream.live}</td>
    <td>{stream.state === 'held' && (count === undefined ? <button type="button" onClick={() => { setCount(stream.heldDeletions); }}>{say('action.deletions', { count: stream.heldDeletions })}</button>
      : <span data-slot="confirm" role="group"><span>{say('action.deletions.ask', { count })}</span>
        <button type="button" onClick={() => { setCount(undefined); onConfirm(count); }}>{say('action.deletions', { count })}</button><button type="button" autoFocus onClick={() => { setCount(undefined); }}>{say('action.keep')}</button></span>)}</td></tr>;
}

/** One connection: its sign-in, its synced streams, its problems and its log. */
function Detail({ base, say, id, onBack }: { base: string; say: Say; id: string; onBack: () => void }) {
  const url = `${base}/connections/${encodeURIComponent(id)}`, [loaded, load] = useLoaded<ConnectionDetail>(url), [said, setSaid] = useState<{ done?: string; error?: string; times: number }>({ times: 0 }), title = useRef<{ focus(): void }>(null);
  useEffect(() => { if (loaded.status === 'ready') title.current?.focus(); }, [loaded.status]);
  const act = async (what: string, body: object, done: string) => {
    const answered: unknown = await ask(`${url}/${what}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, globalThis.fetch, () => true);
    const refused = (answered ?? {}) as Partial<Refused>;
    setSaid(({ times }) => ({ ...refused.error === undefined ? { done } : { error: refused.error }, times: times + 1 }));
    await load();
  };
  return <section data-slot="detail"><button type="button" data-slot="back" onClick={onBack}>{say('back')}</button>
    <button type="button" data-slot="refresh" onClick={() => { setSaid(({ times }) => ({ times: times + 1 })); void load(); }}>{say('refresh')}</button>
    <p role="status" data-slot="said">{said.done !== undefined && say(said.done)}</p>{said.error !== undefined && <p role="alert" data-slot="message" data-state="failed">{say(`error.${said.error}`)}</p>}
    <State of={loaded} say={say} empty={() => undefined}>{({ connection, streams, problems }) => <>
      <h2 ref={title} tabIndex={-1}>{accountOf(connection.providerName, connection.account?.name)}</h2>
      <dl>{[['customer', connection.tenantId], ['person', connection.ownerId], ['status', say(`connection.${connection.status ?? 'active'}`)]].map(([word = '', value]) => <div key={word}><dt>{say(word)}</dt><dd>{value}</dd></div>)}
        {typeof connection.lastRefreshedAt === 'string' && <div><dt>{say('renewed')}</dt><dd><Time at={connection.lastRefreshedAt} /></dd></div>}</dl>
      {problems.length > 0 && <Table slot="problem-table" say={say} columns={['problem', 'actor', 'since', 'affects']}><ProblemRows problems={problems} say={say} /></Table>}
      {problems.filter(({ operations, streams: waiting }) => operations.length > 0 && waiting.length === 0).map(({ cause }) =>
        <button key={cause} type="button" data-slot="close" onClick={() => { void act('problems', { cause }, 'action.close.done'); }}>{say('action.close')}: {say(`cause.${cause}`)}</button>)}
      {streams.length === 0 ? <p data-slot="message" data-state="empty">{say('streams.none')}</p> : <>
        <Table slot="stream-table" say={say} columns={['stream', 'state', 'fresh', 'records', 'act']}>{streams.map(stream =>
          <Stream key={stream.stream} stream={stream} say={say} onConfirm={count => { void act('deletions', { stream: stream.stream, count }, 'action.deletions.done'); }} />)}</Table>
        <button type="button" data-slot="sync" onClick={() => { void act('sync', {}, 'action.sync.done'); }}>{say('action.sync')}</button></>}
      {/* Read again after each act, which is in it, and with the rest of the page. */}
      <Log key={said.times} base={base} say={say} connection={connection.id} />
    </>}</State></section>;
}

/**
 * The screens of whoever looks after the connections: what is broken and who has to act, every customer's connections with their synced streams, and who did what. `base` is where
 * `operationsHandler` is mounted, which decides who may see them. They have no style of their own.
 */
export function Operations({ base, words = {}, className }: { base: string; words?: Words; className?: string }): ReactElement {
  const say = sayer(words), at = root(base), [view, setView] = useState<View>('problems'), [opened, setOpened] = useState<string>();
  return <div className={className} data-slot="operations">
    <nav>{(['problems', 'connections', 'log'] as const).map(each =>
      <button key={each} type="button" aria-current={each === view ? 'page' : undefined} onClick={() => { setView(each); setOpened(undefined); }}>{say(`view.${each}`)}</button>)}</nav>
    {opened !== undefined ? <Detail key={opened} base={at} say={say} id={opened} onBack={() => { setOpened(undefined); }} />
      : view === 'problems' ? <Problems base={at} say={say} onOpen={setOpened} /> : view === 'connections' ? <Connections base={at} say={say} onOpen={setOpened} /> : <Log base={at} say={say} />}
  </div>;
}
