// Shim for UnderlyingDefaultSource needed by DOM typings on older @types/node.
import type { UnderlyingSource } from 'node:stream/web';

declare module 'node:stream/web' {
  type UnderlyingDefaultSource<R> = UnderlyingSource<R>;
}
