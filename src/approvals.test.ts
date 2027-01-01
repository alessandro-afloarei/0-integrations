import { expect, test, vi } from 'vitest';
import { toolApprovals } from './approvals.js';
import { ApprovalRequired, ConnectRequired, ProviderHttpError } from './errors.js';
import { memoryKeys } from './testing.js';
import { searchTools, type AgentTool } from './tools.js';

const secret = 'kit-secret-of-32-characters-or-more', url = (id: string) => `https://app.test/approve/${id}`, who = { person: 'ana', scope: 'connection-1' };
function desk(fail?: () => Error | undefined) {
  const ran: unknown[] = [];
  const tool = (name: string, kind: AgentTool['kind']): AgentTool => ({ name, kind, description: `Desk ${name}.`,
    inputSchema: { type: 'object', properties: { id: { type: 'integer' }, note: { type: 'string' }, more: {} }, required: ['id'], additionalProperties: false },
    execute: (args, options) => {
      const error = fail?.();
      if (error) return Promise.reject(error);
      ran.push([name, args, options]);
      return Promise.resolve(`${name} done`);
    } });
  return { ran, tools: [tool('desk_get', 'read'), tool('desk_update', 'write'), tool('desk_delete', 'delete')] };
}
const call = (tools: readonly AgentTool[], name: string, args: unknown, options?: { signal: AbortSignal }) => tools.find(tool => tool.name === name)?.execute(args, options);
async function asked(tools: readonly AgentTool[], name: string, args: unknown) {
  const error = await call(tools, name, args)?.catch((thrown: unknown) => thrown);
  if (!(error instanceof ApprovalRequired)) throw new Error(`not asked: ${String(error)}`);
  return error;
}

test('a risky call runs once after the person said yes to it, with the arguments they read, and a read runs at once', async () => {
  const keys = memoryKeys(), { ran, tools } = desk(), approvals = toolApprovals({ keys, secret, url }), guarded = approvals.guard(tools, who);
  expect(guarded.map(({ name, kind, description, inputSchema }) => ({ name, kind, description, inputSchema }))).toEqual(tools.map(({ name, kind, description, inputSchema }) => ({ name, kind, description, inputSchema })));
  expect(await call(guarded, 'desk_get', { id: 1 })).toBe('desk_get done');
  ran.length = 0;

  const first = await asked(guarded, 'desk_delete', { id: 7, more: { b: [{ y: 1, x: 2 }], a: 1 } });
  expect(first).toMatchObject({ message: 'approval_required', tool: 'desk_delete', url: url(first.id) });
  // Asking again is the same question, whatever order the fields come in.
  expect((await asked(guarded, 'desk_delete', { more: { a: 1, b: [{ x: 2, y: 1 }] }, id: 7 })).id).toBe(first.id);
  expect(await approvals.find(first.id, 'ana')).toEqual({ tool: 'desk_delete', description: 'Desk desk_delete.', kind: 'delete', args: { id: 7, more: { a: 1, b: [{ x: 2, y: 1 }] } } });
  expect(ran).toEqual([]);

  expect(await approvals.answer(first.id, 'ana', true)).toBe(true);
  // A yes is for those arguments, that tool, that person and that connection.
  for (const [list, name, args] of [[guarded, 'desk_delete', { id: 8 }], [guarded, 'desk_delete', { id: 7 }], [guarded, 'desk_update', { id: 7, more: { a: 1, b: [{ x: 2, y: 1 }] } }],
    [approvals.guard(tools, { ...who, scope: 'connection-2' }), 'desk_delete', { id: 7, more: { a: 1, b: [{ x: 2, y: 1 }] } }],
    [approvals.guard(tools, { ...who, person: 'rui' }), 'desk_delete', { id: 7, more: { a: 1, b: [{ x: 2, y: 1 }] } }]] as const) {
    expect((await asked(list, name, args)).id).not.toBe(first.id);
  }
  const { signal } = new AbortController(), again = { id: 7, more: { a: 1, b: [{ y: 1, x: 2 }] } };
  expect(await call(guarded, 'desk_delete', again, { signal })).toBe('desk_delete done');
  expect(ran).toEqual([['desk_delete', again, { signal }]]);
  // Good once: the next is asked about again, and the page of the first can no longer answer.
  const second = await asked(guarded, 'desk_delete', again);
  expect(second.id).not.toBe(first.id);
  expect([await approvals.find(first.id, 'ana'), await approvals.answer(first.id, 'ana', true)]).toEqual([null, false]);
  expect((await asked(guarded, 'desk_delete', again)).id).toBe(second.id);
  expect(ran).toHaveLength(1);
});

test('a no is kept, and only the person asked can answer, once', async () => {
  const keys = memoryKeys(), { ran, tools } = desk(), approvals = toolApprovals({ keys, secret, url }), guarded = approvals.guard(tools, who);
  const { id } = await asked(guarded, 'desk_delete', { id: 7 }), [name = '', nonce = ''] = id.split('.');
  for (const [given, person] of [[id, 'rui'], [id, ''], [name, 'ana'], [`${name}.`, 'ana'], [`${name}.${nonce}x`, 'ana'], [`.${nonce}`, 'ana'], ['', 'ana'], [`${nonce}.${name}`, 'ana']] as const) {
    expect([given, await approvals.find(given, person), await approvals.answer(given, person, true)]).toEqual([given, null, false]);
  }
  // Another secret cannot read what this one kept.
  expect(await toolApprovals({ keys, secret: 'b'.repeat(32), url }).guard(tools, who)[2]?.execute({ id: 7 }).catch((error: unknown) => error)).toBeInstanceOf(ApprovalRequired);
  const answers = await Promise.all([approvals.answer(id, 'ana', false), approvals.answer(id, 'ana', false)]);
  expect(answers.filter(Boolean)).toHaveLength(1);
  await expect(call(guarded, 'desk_delete', { id: 7 })).rejects.toMatchObject({ message: 'approval_denied', tool: 'desk_delete' });
  expect([await approvals.find(id, 'ana'), await approvals.answer(id, 'ana', true)]).toEqual([null, false]);
  await expect(call(guarded, 'desk_delete', { id: 7 })).rejects.toThrow('approval_denied');
  expect(ran).toEqual([]);
});

test('of two calls at the same moment one is asked about and one runs', async () => {
  const { ran, tools } = desk(), approvals = toolApprovals({ keys: memoryKeys(), secret, url }), guarded = approvals.guard(tools, who);
  const [one, two] = await Promise.all([asked(guarded, 'desk_delete', { id: 7 }), asked(guarded, 'desk_delete', { id: 7 })]);
  expect(one.id).toBe(two.id);
  await approvals.answer(one.id, 'ana', true);
  const both = await Promise.allSettled([call(guarded, 'desk_delete', { id: 7 }), call(guarded, 'desk_delete', { id: 7 })]);
  expect(both.map(({ status }) => status).sort()).toEqual(['fulfilled', 'rejected']);
  expect(both.find(({ status }) => status === 'rejected')).toMatchObject({ reason: { message: 'approval_required' } });
  expect(ran).toHaveLength(1);
});

test('a call made again while the person answers does not lose the answer', async () => {
  const keys = memoryKeys(), { ran, tools } = desk(), between: (() => Promise<unknown>)[] = [];
  const meanwhile = async () => { await between.shift()?.(); };
  const approvals = toolApprovals({ keys: { ...keys, add: async (key, value, ttl) => { await meanwhile(); const added = await keys.add(key, value, ttl); await meanwhile(); return added; },
    take: async (key, value) => { const taken = await keys.take(key, value); await meanwhile(); return taken; } }, secret, url }), guarded = approvals.guard(tools, who);
  for (const allow of [false, true]) {
    const { id } = await asked(guarded, 'desk_delete', { id: Number(allow) });
    between.push(async () => { expect((await asked(guarded, 'desk_delete', { id: Number(allow) })).id).toBe(id); });
    expect(await approvals.answer(id, 'ana', allow)).toBe(true);
    expect(between).toEqual([]);
  }
  await expect(call(guarded, 'desk_delete', { id: 0 })).rejects.toThrow('approval_denied');
  expect(await call(guarded, 'desk_delete', { id: 1 })).toBe('desk_delete done');
  expect(ran).toHaveLength(1);
});

test('an answer given in the last moment of a question counts, or the person is told that it came too late', async () => {
  vi.useFakeTimers();
  try {
    for (const [allow, first] of [[true, 'answer'], [false, 'answer'], [true, 'call'], [false, 'call']] as const) {
      const keys = memoryKeys(), { ran, tools } = desk(), late: (() => Promise<unknown>)[] = [];
      // Each finds no answer yet, and goes on only after the other did its part and the hour is over.
      const approvals = toolApprovals({ keys: { ...keys, get: async key => { const value = await keys.get(key); if (value === null) await late.shift()?.(); return value; } }, secret, url });
      const guarded = approvals.guard(tools, who), { id } = await asked(guarded, 'desk_delete', { id: 7 });
      const again = () => call(guarded, 'desk_delete', { id: 7 })?.catch((error: unknown) => error);
      vi.advanceTimersByTime(3_599_999);
      if (first === 'answer') {
        late.push(async () => { expect(await approvals.answer(id, 'ana', allow)).toBe(true); vi.advanceTimersByTime(1000); });
        expect(await again()).toEqual(allow ? 'desk_delete done' : expect.objectContaining({ message: 'approval_denied' }));
      } else {
        late.push(async () => { vi.advanceTimersByTime(1000); expect(await again()).toMatchObject({ message: 'approval_required' }); });
        expect(await approvals.answer(id, 'ana', allow)).toBe(false);
        expect((await asked(guarded, 'desk_delete', { id: 7 })).id).not.toBe(id);
      }
      expect(late).toEqual([]);
      expect(ran).toHaveLength(Number(allow && first === 'answer'));
    }
  } finally { vi.useRealTimers(); }
});

test('an answer that the store kept too late is not said to be kept', async () => {
  vi.useFakeTimers();
  try {
    for (const stalled of [600_000, 4_300_000]) {
      const keys = memoryKeys(), { ran, tools } = desk();
      let stall = 0;
      const approvals = toolApprovals({ keys: { ...keys, add: (key, value, ttl) => { vi.advanceTimersByTime(stall); return keys.add(key, value, ttl); } }, secret, url }), guarded = approvals.guard(tools, who);
      const { id } = await asked(guarded, 'desk_delete', { id: 7 });
      stall = stalled;
      expect(await approvals.answer(id, 'ana', true)).toBe(false);
      stall = 0;
      expect((await asked(guarded, 'desk_delete', { id: 7 })).id).not.toBe(id);
      expect(ran).toEqual([]);
    }
  } finally { vi.useRealTimers(); }
});

test('a yes is spent by a call that may have been done, and still stands for one that never left', async () => {
  vi.useFakeTimers();
  try {
    let error: Error | undefined;
    const { ran, tools } = desk(() => error), approvals = toolApprovals({ keys: memoryKeys(), secret, url }), guarded = approvals.guard(tools, who);
    const allow = async () => { await approvals.answer((await asked(guarded, 'desk_delete', { id: 7 })).id, 'ana', true); };
    await allow();
    for (error of [new ConnectRequired('Desk', 'https://app.test/connect'), new ProviderHttpError('unavailable', null, null, { outcome: 'not_sent' })]) {
      await expect(call(guarded, 'desk_delete', { id: 7 })).rejects.toBe(error);
      vi.advanceTimersByTime(240_000);
    }
    error = undefined;
    expect(await call(guarded, 'desk_delete', { id: 7 })).toBe('desk_delete done');
    for (error of [new ProviderHttpError('unavailable', 502), new ProviderHttpError('request_failed', 422), new Error('bug')]) {
      const failure = error;
      await allow();
      await expect(call(guarded, 'desk_delete', { id: 7 })).rejects.toBe(failure);
      await asked(guarded, 'desk_delete', { id: 7 });
    }
    // Put back, it lasts no longer than it would have: ten minutes from the yes.
    await allow();
    error = new ConnectRequired('Desk', 'https://app.test/connect');
    vi.advanceTimersByTime(590_000);
    await expect(call(guarded, 'desk_delete', { id: 7 })).rejects.toBe(error);
    vi.advanceTimersByTime(11_000);
    await asked(guarded, 'desk_delete', { id: 7 });
    // Nor a moment longer, where what is left is less than the store can count.
    error = undefined;
    vi.advanceTimersByTime(600_000);
    await allow();
    error = new ConnectRequired('Desk', 'https://app.test/connect');
    vi.advanceTimersByTime(599_999);
    await expect(call(guarded, 'desk_delete', { id: 7 })).rejects.toBe(error);
    error = undefined;
    vi.advanceTimersByTime(501);
    await asked(guarded, 'desk_delete', { id: 7 });
    // An old answer is not asked for again on its old page, and a no does not last for ever either.
    for (const allow of [true, false]) {
      vi.advanceTimersByTime(4_300_000);
      const old = await asked(guarded, 'desk_delete', { id: 7 });
      // Answered in its last moment, it is good for its ten minutes all the same.
      vi.advanceTimersByTime(3_599_999);
      expect(await approvals.answer(old.id, 'ana', allow)).toBe(true);
      vi.advanceTimersByTime(599_999);
      if (!allow) await expect(call(guarded, 'desk_delete', { id: 7 })).rejects.toThrow('approval_denied');
      vi.advanceTimersByTime(1);
      expect(await approvals.answer(old.id, 'ana', true)).toBe(false);
      expect((await asked(guarded, 'desk_delete', { id: 7 })).id).not.toBe(old.id);
    }
    // A question waits an hour.
    const { id } = await asked(guarded, 'desk_update', { id: 1 });
    vi.advanceTimersByTime(3_601_000);
    expect([await approvals.find(id, 'ana'), await approvals.answer(id, 'ana', true)]).toEqual([null, false]);
    expect(ran).toHaveLength(1);
  } finally { vi.useRealTimers(); }
});

test('nobody is asked about a call that cannot be made, and the store holds nothing a person could read', async () => {
  const keys = memoryKeys(), kept: string[] = [], { ran, tools } = desk();
  const approvals = toolApprovals({ keys: { ...keys, add: (key, value, ttl) => { kept.push(key, value); return keys.add(key, value, ttl); } }, secret, url }), guarded = approvals.guard(tools, who);
  for (const [args, message] of [['x', 'args_invalid'], [{}, 'param_missing: id'], [{ id: 1, nmae: 'x' }, 'param_unknown: nmae'], [{ id: 1, note: 'x'.repeat(65_536) }, 'args_invalid']] as const) {
    await expect(call(guarded, 'desk_update', args)).rejects.toThrow(new TypeError(message));
  }
  expect(kept).toEqual([]);
  await asked(guarded, 'desk_update', { id: 1, note: 'Ana Lima owes 400' });
  expect(kept).toHaveLength(2);
  expect(kept.join(' ')).not.toMatch(/Ana|ana|Lima|desk|connection/u);
  // Only the kinds that were named, and through the pair of tools too.
  const [, run] = searchTools(approvals.guard(tools, { ...who, kinds: ['delete'] }));
  expect(await run.execute({ name: 'desk_update', args: { id: 1 } })).toBe('desk_update done');
  await expect(run.execute({ name: 'desk_delete', args: { id: 1 } })).rejects.toBeInstanceOf(ApprovalRequired);
  expect(ran).toHaveLength(1);
  for (const short of ['', undefined as unknown as string]) expect(() => toolApprovals({ keys, secret: short, url })).toThrow(new TypeError('secret_short'));
  for (const person of ['', undefined as unknown as string]) expect(() => approvals.guard(tools, { ...who, person })).toThrow(new TypeError('approval_person_missing'));
  expect(() => approvals.guard(tools, { ...who, scope: '' })).toThrow(new TypeError('approval_scope_missing'));
});
