// With no fetch of the app's, a typed host is dialled only through the address guard: the world is never reached.
import { expect, test } from 'vitest';
import { signInWith } from '0-integrations/catalogue';
import { gitlab } from '0-integrations/catalogue/gitlab';
import { client } from '0-integrations/client';

const key = signInWith(gitlab, 'key');

test("GitLab on `localhost`, with no fetch, is `address_blocked`, never a failed fetch", async () => {
  await expect(client(key, { token: 'k', values: { host: 'localhost' } }).json('/user'))
    .rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
});

test('GitLab on `127.0.0.1` is refused before its token is read', async () => {
  let read = false;
  const token = () => { read = true; return Promise.resolve('k'); };
  await expect(client(key, { token, values: { host: '127.0.0.1' } }).json('/user'))
    .rejects.toMatchObject({ code: 'request_failed', detail: 'address_blocked' });
  expect(read).toBe(false);
});
