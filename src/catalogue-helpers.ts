import { defineProvider as declareProvider, type Entry } from './catalogue.js';

function deepFreeze<T>(value: T, seen = new Set<object>()): T {
  if (typeof value !== 'object' || value === null || seen.has(value)) return value;
  seen.add(value);
  for (const key of Reflect.ownKeys(value)) {
    const desc = Object.getOwnPropertyDescriptor(value, key);
    if (desc !== undefined && 'value' in desc) deepFreeze(desc.value, seen);
  }
  if (!Object.isFrozen(value)) Object.freeze(value);
  return value;
}

/** Deeply freezes catalogue-owned entries so runtime caches trust immutability while public `defineProvider` leaves caller declarations mutable. */
export function defineProvider<const D extends Entry>(
  data: Parameters<typeof declareProvider<D>>[0]): D {
  return deepFreeze(declareProvider<D>(data));
}

export const pathStr = Object.freeze({ in: 'path', type: 'string', required: true } as const);
export const pathInt = Object.freeze({ in: 'path', type: 'integer', required: true } as const);
export const queryStr = Object.freeze({ in: 'query', type: 'string' } as const);
export const queryInt = Object.freeze({ in: 'query', type: 'integer' } as const);
export const queryBool = Object.freeze({ in: 'query', type: 'boolean' } as const);
export const bodyStr = Object.freeze({ in: 'body', type: 'string' } as const);
export const bodyReq = Object.freeze({ in: 'body', type: 'string', required: true } as const);
export const bodyInt = Object.freeze({ in: 'body', type: 'integer' } as const);
export const bodyBool = Object.freeze({ in: 'body', type: 'boolean' } as const);

export function kustomerReads() {
  const ref = 'https://developer.kustomer.com/api/core-resources';
  const conversation = { id: 'string', attributes: { name: 'string', status: 'string', 'priority?': 'integer', createdAt: 'string', updatedAt: 'string' } } as const;
  const id = { id: pathStr } as const;
  const pageSize = { pageSize: { in: 'query', type: 'integer', description: 'At most 100 on most lists.' } } as const;
  return {
    'conversations.list': { docs: `${ref}/get-conversations`, path: '/conversations', paging: 'next', records: 'data', params: pageSize, result: { data: [conversation] } },
    'conversations.get': { docs: `${ref}/get-conversation-by-id`, path: '/conversations/{id}', notFound: 'null', params: id, result: { data: conversation } },
    'messages.list': { docs: `${ref}/get-messages-by-conversation`, path: '/conversations/{id}/messages', paging: 'next', records: 'data',
      params: { ...id, ...pageSize },
      result: { data: [{ id: 'string', attributes: { channel: 'string', direction: 'string', preview: 'string', 'status?': 'string', sentAt: 'string', createdAt: 'string' } }] } },
    'customers.list': { docs: `${ref}/get-customers`, path: '/customers', paging: 'next', records: 'data',
      params: { pageSize: { in: 'query', type: 'integer', description: 'At most 1,000, 100 by default; 100, 250 or 500 reach all of the first 10,000.' } },
      result: { data: [{ id: 'string', attributes: { name: 'string', 'emails?': [{ 'email?': 'string' }], 'phones?': [{ 'phone?': 'string' }], createdAt: 'string', updatedAt: 'string' } }] } },
  } as const;
}
