type Source = (rejected?: string) => Promise<string>;
type Access = { token: string; refreshAt?: number; revoked?: () => Promise<void> };
type Read = (rejected?: Access | string) => Promise<Access>;

// Keep the public string callback. Clients sharing a built-in source also share its expiry and in-flight request.
const readers = new WeakMap<Source, Read>();

export function refreshAt(expiresAt: number, issuedAt: number, margin: number): number {
  return expiresAt - Math.min(margin, Math.max(0, expiresAt - issuedAt) / 10);
}

function cached(load: (rejected?: string) => Promise<Access>): Read {
  let pending: Promise<Access> | undefined;
  let current: Access | undefined;
  return rejected => {
    if (pending) return pending;
    if (current && current !== rejected && current.token !== rejected && (current.refreshAt === undefined || Date.now() < current.refreshAt)) {
      return Promise.resolve(current);
    }
    const refused = typeof rejected === 'string' ? rejected : rejected?.token;
    current = undefined;
    pending = load(refused).then(access => {
      if (access.token.trim() === '') throw new TypeError('token_missing');
      current = access;
      return access;
    }).finally(() => { pending = undefined; });
    return pending;
  };
}

export function managedToken(load: (rejected?: string) => Promise<Access>): Source {
  const read = cached(load);
  const token: Source = async rejected => (await read(rejected)).token;
  readers.set(token, read);
  return token;
}

export function tokenReader(source: Source | string): Read {
  if (typeof source === 'string') return cached(() => Promise.resolve({ token: source }));
  return readers.get(source) ?? cached(async rejected => ({ token: await (rejected === undefined ? source() : source(rejected)) }));
}
