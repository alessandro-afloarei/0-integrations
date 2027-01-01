import { expect, test } from 'vitest';
import { ResultBlocked } from './errors.js';
import { hideValues, type HiddenValues } from './hidden-values.js';
import type { AgentTool } from './tools.js';

const CARD = '4111111111111111', IBAN = 'IT60X0542811101000000123456';
function tool(result: unknown, sent: unknown[] = []): AgentTool {
  return { name: 'desk_get', kind: 'read', description: 'Desk.', inputSchema: { type: 'object', properties: {} }, execute: (args, options) => { sent.push([args, options]); return Promise.resolve(result); } };
}
const shown = (result: unknown, rules: HiddenValues) => hideValues([tool(result)], rules)[0]?.execute({});
const H = '[hidden]';

test('a field is hidden wherever it is in a result, however its name is written, and everything else is as it was', async () => {
  const fields = ['socialSecurityNumber', 'Salary__c'];
  expect(await shown({ records: [{ id: 1, name: 'Ana', social_security_number: '123', properties: { 'SOCIAL-SECURITY-NUMBER': { raw: 1 }, salary__c: 4000, 'custom.salary__c': 1, when: null, ok: true, gone: undefined } }], cursor: 'a.b' }, { fields }))
    .toEqual({ records: [{ id: 1, name: 'Ana', social_security_number: H, properties: { 'SOCIAL-SECURITY-NUMBER': H, salary__c: H, 'custom.salary__c': H, when: null, ok: true, gone: undefined } }], cursor: 'a.b' });
  // In a record kept as text.
  expect(await shown({ raw: '{"salary__c": 4000, "city": "Porto"}', same: '{ "city": "Porto" }', text: '{not json', twice: '{"city":"Rome","city":"Porto"}' }, { fields })).toEqual({ raw: `{"salary__c":"${H}","city":"Porto"}`, same: '{ "city": "Porto" }', text: '{not json', twice: '{"city":"Porto"}' });
  expect(await shown({ 'properties.salary__c.value': 1, 'fields[Salary__c]': 2, text: '"{\\"salary__c\\":1}"' }, { fields })).toEqual({ 'properties.salary__c.value': H, 'fields[Salary__c]': H, text: `"{\\"salary__c\\":\\"${H}\\"}"` });
  // A long number in such a text is not rounded, whether or not something beside it is hidden.
  expect(await shown({ a: '{"n": 9007199254740993, "m": 1.0}', b: '{"n":9007199254740993,"salary__c":1}' }, { fields })).toEqual({ a: '{"n": 9007199254740993, "m": 1.0}', b: `{"n":9007199254740993,"salary__c":"${H}"}` });
  for (const number of ['4111111111111111.0', '4.111111111111111e15', '41111111111111110e-1', '4.111111111111111110e18', '0.4111111111111111E+16', '4111111111111111.000']) expect(await shown(`{"n":${number}}`, { values: ['card'] })).toBe(`{"n":"${H}"}`);
  // Given in words, in a text that is no JSON.
  for (const text of ['{"id":1,"ssn":"123"}\n{"id":2}', '<person><ssn>123</ssn></person>', 'SSN: 123', 'id=1&ssn=123', 'S.S.N. = 123', `SSN ${'-'.repeat(40)}: 123`, `SSN ${'.'.repeat(40)}: 123`, 'SSN .......: 123', 'SSN:  123', 'SSN:\t123', 'Name:  Ana\nSSN:  123\nCity:  Porto', 'ssn  =  123']) expect([text, await shown([text, 'on ssn rules'], { fields: ['ssn'] })]).toEqual([text, [H, 'on ssn rules']]);
  expect(await shown({ 'pay. salary__c': 1, 'pay[ salary__c ]': 2 }, { fields })).toEqual({ 'pay. salary__c': H, 'pay[ salary__c ]': H });
  // A name that only has the field's in it is another field.
  expect(await shown({ salaryBand: 'B', note: 'We spoke. Salary was not on it, nor [salary] as such.' }, { fields: ['salary'] })).toEqual({ salaryBand: 'B', note: 'We spoke. Salary was not on it, nor [salary] as such.' });
  for (const plain of ['text', 7, null, undefined, false, [], {}]) expect(await shown(plain, { fields })).toEqual(plain);
});

test('where it cannot be told which value is meant, the whole result is held back', async () => {
  let deep: unknown = {};
  for (let at = 0; at < 102; at += 1) deep = { deep };
  const columns = { columns: [{ name: 'ssn', type: 'text', defaultValue: null }, { name: 'city' }], rows: [['123', 'Porto']] };
  for (const result of [columns, [['city', 'SSN'], ['Porto', '123']], { headers: ['ssn'], rows: [['123']] }, { [`card ${CARD}`]: 1 }, { at: new Date(0) }, { n: 1n }, { f: () => 1 }, new Map(), new Uint8Array(2), deep,
    { raw: '{"headers":["ssn"]}' }, { columns: [{ name: 'ssn', values: ['123'] }], rows: [['123']] }, 'ssn,city\n123,Porto', { header: 'city\tSSN', rows: ['Porto\t123'] }, 'Export\r\n"city";"s.s.n."\r\n"Porto";"123"', '| city | ssn |\n| Porto | 123 |', 'ssn\r\n123', 'city   ssn\nPorto  123', '**SSN** | city', { headers: ['SSN:'], rows: [['123']] }, { headers: ['properties.ssn'], rows: [['123']] }, { header: 'City\tSSN:', rows: ['Porto\t123'] }, { header: 'SSN:,City', rows: ['123,Porto'] }, { header: '"SSN:","City"', rows: ['"123","Porto"'] }, { header: '**SSN:** | City', rows: ['123 | Porto'] }, { header: '| SSN: | City |', rows: ['| 123 | Porto |'] }, [{ name: 'ssn', value: '123' }], { columns: [{ name: 'ssn', value: null }], rows: [['123']] }, { columns: [{ label: 'SSN', value: 'ssn' }] }]) {
    await expect(shown(result, { fields: ['ssn'], values: ['card'] })).rejects.toBeInstanceOf(ResultBlocked);
  }
});

test('a field whose name has signs in it is known by its letters and digits', async () => {
  const fields = ['Driver\u2019s licence', 'Salary, gross', 'R\u00e9mun\u00e9ration'];
  expect(await shown({ 'drivers_licence': 1, 'Salary (gross)': 2, 'Re\u0301mune\u0301ration': 3, remuneration: 5, 'Salary': 4 }, { fields })).toEqual({ drivers_licence: H, 'Salary (gross)': H, 'Re\u0301mune\u0301ration': H, remuneration: H, Salary: 4 });
  for (const text of ['Driver\u00b4s licence: 1', 'remune\u0301ration = 1', 'D\u0332r\u0332iver\u0027s licence\u20dd: 1']) expect([text, await shown({ text, city: 'Porto' }, { fields })]).toEqual([text, { text: H, city: 'Porto' }]);
  for (const head of ["driver's licence", '"Salary, gross"', 'salary gross', 'R\u00c9MUN\u00c9RATION']) await expect(shown(`city,${head}\nPorto,1`, { fields })).rejects.toBeInstanceOf(ResultBlocked);
  const [get] = hideValues([tool(1)], { fields });
  for (const q of ["SELECT driver's licence", 'sort by salary, gross', 'rémunération > 4', "driver's -- \n -- licence", 'driver\u00b4s licence', 'remuneration']) await expect(get?.execute({ q })).rejects.toThrow('value_blocked: q');
  expect(await get?.execute({ q: 'a salary, and gross margins' })).toBe(1);
});

test('cards, IBANs, addresses and patterns of the app\'s own are found inside text and numbers', async () => {
  const values = ['card', 'iban', 'email', /\bACME-\d+/u] as const;
  for (const [text, hidden] of [[`Paid with ${CARD}.`, `Paid with ${H}.`], ['7 4111 1111 1111 1111 12/27', `7 ${H} 12/27`], ['3782-822463-10005, then 5555 5555 5555 4444', `${H}, then ${H}`], ['3530111333300000001 and 30569309025904', `${H} and ${H}`],
    [`IBAN:${IBAN} and more`, `IBAN:${H} and more`], ['it60 x054 2811 1010 0000 0123 456 and more', `${H} and more`], ['DE89370400440532013000', H],
    ['Write to ana.lima@mail.example.com.', `Write to ${H}.`], ['<ana@example.com>, rui@example.com', `<${H}>, ${H}`], ['Email: [ana@example.com]', `Email: [${H}]`], ['Hello ana@example.com!', `Hello ${H}!`], ['?to=ana+x@mail.example.com&n=1', `?to=${H}&n=1`], ['See ACME-12 and ACME-7', `See ${H} and ${H}`],
    // As an address and a page write them.
    ['https://x.test/?to=ana%40example.com&n=1', H], ['ana&#64;example.com', H], ['Jose\u0301@exa_mple.com wrote', `${H} wrote`], ['4 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 is it', `${H} is it`], ['41 11-11 11-11 11-11 11', H], ['4111 1111\n1111 1111', H], ['4111  1111\t1111 \r\n1111.', `${H}.`], ['4111.1111.1111.1111', H], ['4111\u00a01111\u20131111\u20111111', H], ['it60 x054 2811\n1010 0000 0123 456', H], ['4111 1111    1111 1111', '4111 1111    1111 1111'], ['ana&#x40;example&period;com', H], ['50% off &#99999999; %zz %ff', '50% off &#99999999; %zz %ff'],
    // Full-width digits, and a sign between them that nobody sees.
    ['４１１１１１１１１１１１１１１１', H], [`card 4111​111111111111 ok`, H]] as const) expect([text, await shown(text, { values })]).toEqual([text, hidden]);
  expect(await shown({ a: Number(CARD), b: [CARD] }, { values })).toEqual({ a: H, b: [H] });
  // What only looks like one: no check digit, a time, a longer number, a share, an order.
  for (const text of ['4111111111111112', '1735689600000', `9${CARD}`, `0.${CARD}`, 'FY25 budget review meeting notes', 'IT60X0542811101000000123457', 'a@b', '2027-01-01T00:00:00.000Z', 'f47ac10b-58cc-4372-a567-0e02b2c3d479']) {
    expect(await shown(text, { values })).toBe(text);
  }
  // A long text with no end to a word, to a gap or to a start of something takes no time to speak of.
  const started = performance.now();
  expect((await shown(`${'aB3'.repeat(300_000)} ana@example.com`, { values }) as string).endsWith(`3 ${H}`)).toBe(true);
  for (const part of ['a', 'a.', 'a@', ' ', '\t', '4', '4 ', '4111 ', 'ab12', 'ab12 ', 's', 's ', 'ssn ', 's-----', '&#', '%', '%4', '"', '[', '-']) {
    const text = `ssn${part.repeat(1_000_000 / part.length)}x`;
    await shown({ text }, { fields: ['ssn'], values })?.catch((error: unknown) => { expect(error).toBeInstanceOf(ResultBlocked); });
  }
  // Nor does a name with marks of its own, on a run of those marks.
  expect(await shown(`n${'\u0303\u0323'.repeat(100_000)}x`, { fields: ['\u0928\u093e\u092e', 'x\u0323\u0323\u0323y'] })).toBeTypeOf('string');
  expect(await shown(`x${`${'\u0303\u0323'.repeat(15)}\u200b`.repeat(6000)}`, { fields: ['ssn'] })).toBeTypeOf('string');
  expect(await shown(`x${'\uff9e\u0323'.repeat(100_000)}`, { fields: ['ssn'] })).toBeTypeOf('string');
  expect(await shown(`x${'\u0323'.repeat(100_000)}`, { fields: ['x\u0323\u0323\u0323y'] })).toBeTypeOf('string');
  expect(performance.now() - started).toBeLessThan(15_000);
  // A pattern keeps no place between texts, and one that can match nothing does not hang.
  const sticky = /x*/gy;
  expect(await shown(['axxb', 'xx', ''], { values: [sticky] })).toEqual([`a${H}b`, H, '']);
  expect(sticky.lastIndex).toBe(0);
});

test('a call that names such a field or holds such a value is refused before it is made', async () => {
  const sent: unknown[] = [], [get] = hideValues([tool({ ok: 1 }, sent)], { fields: ['ssn', 'Salary__c', 'birthDate'], values: ['card'] });
  for (const [args, message] of [[{ ssn: '1' }, 'value_blocked: ssn'], [{ properties: ['name', 'ssn'] }, 'value_blocked: properties'], [{ filter: [{ field: 'SSN', gt: 5 }] }, 'value_blocked: filter'],
    [{ q: 'SELECT Id, Salary__c pay FROM User' }, 'value_blocked: q'], [{ sort: '-birth_date' }, 'value_blocked: sort'], [{ sort: 'birthDate:asc' }, 'value_blocked: sort'], [{ body: { note: `card ${CARD}` } }, 'value_blocked: body'],
    [{ raw: '{"a":{"ssn":1}}' }, 'value_blocked: raw'], [{ raw: '{"n":4.111111111111111e15}' }, 'value_blocked: raw'], [{ n: Number(CARD) }, 'value_blocked: n'], [{ [CARD]: 1 }, 'value_blocked'], [{ 'filter[ssn][gte]': 1 }, 'value_blocked: filter[ssn][gte]'], [{ q: 'salary c > 4' }, 'value_blocked: q'], [{ q: 'birth-date' }, 'value_blocked: q'], [{ path: '/people?select=s%73n' }, 'value_blocked: path'], ['x', 'args_invalid']] as const) {
    await expect(get?.execute(args)).rejects.toThrow(new TypeError(message));
  }
  expect(sent).toEqual([]);
  const { signal } = new AbortController(), args = { q: 'lessons about classnotes', limit: 5, all: true, none: null };
  expect(await get?.execute(args, { signal })).toEqual({ ok: 1 });
  expect(sent).toEqual([[args, { signal }]]);
});

test('a rule that would hide nothing is refused, and what a tool throws is left as it is', async () => {
  expect(() => hideValues([], {})).toThrow(new TypeError('hidden_values_missing'));
  for (const field of ['', ' _-.']) expect(() => hideValues([], { fields: [field] })).toThrow(new TypeError('hidden_field_invalid'));
  const error = new Error('tool'), failing = { ...tool(1), execute: () => Promise.reject(error) };
  await expect(hideValues([failing], { fields: ['ssn'] })[0]?.execute({})).rejects.toBe(error);
});
