// The suite's Redis connection, over node:net rather than a client package: each command an array of bulk strings, each
// reply read in order (a simple string, a bulk string or nil; an error rejects), the replies the adapter's commands can
// get; any other type closes the connection. Once closed, every command waiting or sent rejects with the closing error.
import { connect } from 'node:net';
import type { Command } from '0-integrations/redis';

/** The server the suite runs the Redis adapter on: INTEGRATIONS_TEST_REDIS_URL (CI's service), or '' to run none. */
export const REDIS_URL = process.env.INTEGRATIONS_TEST_REDIS_URL ?? '';

export function openRedis(url: string): { command: Command; close: () => Promise<void> } {
  const { hostname, port } = new URL(url);
  const socket = connect(Number(port || '6379'), hostname);
  const waiting: { resolve: (reply: unknown) => void; reject: (error: Error) => void }[] = [];
  let read = Buffer.alloc(0);
  let failure = new Error('redis connection closed');
  socket.on('error', error => { failure = error; }).on('close', () => { for (const next of waiting.splice(0)) next.reject(failure); });
  socket.on('data', chunk => {
    read = Buffer.concat([read, chunk]);
    for (let end = read.indexOf('\r\n'); end >= 0; end = read.indexOf('\r\n')) {
      const [type, line] = [read.toString('latin1', 0, 1), read.toString('utf8', 1, end)];
      const size = type === '$' && line !== '-1' ? end + Number(line) + 4 : end + 2;
      if (read.length < size) return;
      if (!'+-$'.includes(type)) { socket.destroy(new Error(`redis reply of type ${type}`)); return; }
      const reply = type !== '$' ? line : line === '-1' ? null : read.toString('utf8', end + 2, size - 2);
      read = read.subarray(size);
      const next = waiting.shift();
      if (type === '-') next?.reject(new Error(line)); else next?.resolve(reply);
    }
  });
  return {
    command: args => new Promise((resolve, reject) => {
      if (socket.destroyed) { reject(failure); return; }
      waiting.push({ resolve, reject });
      socket.write(`*${String(args.length)}\r\n${args.map(arg => `$${String(Buffer.byteLength(arg))}\r\n${arg}\r\n`).join('')}`);
    }),
    // A socket the server already closed has emitted its 'close': waiting for another would never end.
    close: () => new Promise(resolve => { if (socket.closed) resolve(); else { socket.once('close', () => { resolve(); }); socket.end(); } }),
  };
}
