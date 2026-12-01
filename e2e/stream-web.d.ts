// The DOM library's typings, which the test runner's types load, name a stream type that newer Node typings declare and
// these do not. This stands in for it in the end-to-end program; delete it once the repository's Node typings include it.
import type { UnderlyingSource } from 'node:stream/web';

declare module 'node:stream/web' {
  type UnderlyingDefaultSource<R> = UnderlyingSource<R>;
}
