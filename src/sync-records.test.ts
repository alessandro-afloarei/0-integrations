import { expect, test } from 'vitest';
import { recordHash, recordId, storedPayload } from './sync-records.js';

test.each([[{ id: 'a' }, 'a'], [{ id: 7 }, '7'], [{ id: 0 }, '0'], [{ id: '' }, null], [{ id: 1.5 }, null], [{ id: null }, null],
  [{ id: { x: 1 } }, null], [{}, null], ['text', null], [null, null], [{ id: 'a\u0000b' }, null], [{ id: 'a\ud83db' }, null], [{ id: 2 ** 53 }, null],
  [{ id: '\ud83d\ude00' }, '\ud83d\ude00']])('recordId(%j) is %j', (raw, id) => { expect(recordId(raw)).toBe(id); });

test('an id of 512 characters is kept and a longer one is no id', () => {
  expect(recordId({ id: 'x'.repeat(512) })).toHaveLength(512);
  expect(recordId({ id: 'x'.repeat(513) })).toBeNull();
});

test('the hash ignores key order at every depth and sees every value', () => {
  expect(recordHash({ id: 1, a: { x: 1, y: [1, { p: 1, q: 2 }] } })).toBe(recordHash({ a: { y: [1, { q: 2, p: 1 }], x: 1 }, id: 1 }));
  expect(recordHash({ id: 1, a: [1, 2] })).not.toBe(recordHash({ id: 1, a: [2, 1] }));
  expect(recordHash({ id: 1, a: null })).not.toBe(recordHash({ id: 1 }));
  expect(recordHash({ id: 1 })).toMatch(/^[\da-f]{64}$/u);
});

test('the stored form drops NUL characters and the hash still sees them', () => {
  expect(storedPayload({ id: 1, note: 'a\u0000b' })).toBe('{"id":1,"note":"ab"}');
  expect(storedPayload({ 'k\u0000ey': [{ deep: '\u0000' }, '\\u0000'] })).toBe('{"key":[{"deep":""},"\\\\u0000"]}');
  expect(recordHash({ id: 1, note: 'a\u0000b' })).not.toBe(recordHash({ id: 1, note: 'ab' }));
});

test('the stored form replaces a surrogate with no pair, which jsonb refuses, and keeps a whole pair', () => {
  expect(storedPayload({ id: 1, note: 'a\ud83db', 'k\udc00': '\ud83d\ude00' })).toBe('{"id":1,"note":"a\ufffdb","k\ufffd":"\ud83d\ude00"}');
  expect(recordHash({ id: 1, note: 'a\ud83db' })).not.toBe(recordHash({ id: 1, note: 'a\ufffdb' }));
});
