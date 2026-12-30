import { expect, test, vi } from 'vitest';
import { eventOutbox, type OutgoingEvent, type Receiver } from './events.js';

const SECRET = `whsec_${Buffer.from('a secret of the receiver').toString('base64')}`;
const event: OutgoingEvent = { type: 'sync.recovered', connectionId: 'c1', tenantId: 't1', provider: 'crm', stream: 'contacts' };
const outbox = (receivers: readonly Receiver[], query = vi.fn(() => Promise.resolve([])), onError = vi.fn()) => ({ query, onError, events: eventOutbox({ query, receivers, onError }) });

test('a receiver needs an http or https address, given once, and a secret as Standard Webhooks has them', () => {
  for (const url of ['ops.example.com/events', '/events', 'ftp://ops.example.com/events', '']) expect(() => outbox([{ url, secret: SECRET }]), url).toThrow(new TypeError('receiver_url_invalid'));
  const url = 'https://ops.example.com/events';
  expect(() => outbox([{ url, secret: SECRET }, { url, secret: SECRET }])).toThrow(new TypeError(`receiver_duplicate: ${url}`));
  // The last two are ones the library's own check of a Standard Webhook refuses: bits past the last byte, and a key of zeros.
  for (const secret of ['', 'whsec_', 'a secret', Buffer.from('a secret').toString('base64'), 'whsec_not base64!', 'whsec_a', `${SECRET} `, 'abcdefYQ==', 'whsec_YR==', 'whsec_AA==']) {
    expect(() => outbox([{ url, secret }]), secret).toThrow(new TypeError(`receiver_secret_invalid: ${url}`));
  }
  // With its padding or without, as that check takes them.
  for (const fine of [url, 'http://localhost:3000/events']) expect(() => outbox([{ url: fine, secret: SECRET }, { url: `${fine}/2`, secret: 'whsec_YQ==' }, { url: `${fine}/3`, secret: 'whsec_YQ' }])).not.toThrow();
});

test('add asks the database nothing for an event that no receiver wants, and reports a database that fails without throwing', async () => {
  const unwanted = outbox([{ url: 'https://ops.example.com/events', secret: SECRET, types: ['sync.failing'] }]);
  await unwanted.events.add(event);
  expect(unwanted.query).not.toHaveBeenCalled();
  const lost = new Error('connection lost'), failing = outbox([{ url: 'https://ops.example.com/events', secret: SECRET }], vi.fn(() => Promise.reject(lost)));
  await expect(failing.events.add(event)).resolves.toBeUndefined();
  expect(failing.onError.mock.calls).toEqual([[lost]]);
});
