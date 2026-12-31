export type ProviderErrorCode = 'rejected' | 'rate_limited' | 'unavailable' | 'not_found' | 'request_failed' | 'invalid_response';

/**
 * What became of the call: `not_sent` never reached the provider, `refused` was answered with a no, and `unknown` may have been done.
 * Only `unknown` has to be looked up before a write is made again.
 */
export type Outcome = 'not_sent' | 'refused' | 'unknown';

// Sure only where the provider said no. A 408, a 5xx or a redirect may come after the work was done, and so may an answer that cannot be read. A 501 is of a call it does not have.
function outcomeOf(code: ProviderErrorCode, status: number | null): Outcome {
  if (status === 501) return 'refused';
  if (code === 'unavailable' || code === 'invalid_response') return 'unknown';
  if (status === null) return code === 'request_failed' ? 'unknown' : 'refused';
  return status >= 500 || (status >= 300 && status < 400) ? 'unknown' : 'refused';
}

export class ProviderHttpError extends Error {
  readonly retryAfterMs: number | null;
  readonly outcome: Outcome;
  /** What the provider calls the request, for its support to find it. */
  readonly requestId: string | null;

  constructor(readonly code: ProviderErrorCode, readonly status: number | null, readonly detail: string | null = null,
    metadata: { retryAfterMs?: number | null; outcome?: Outcome; requestId?: string | null } = {}) {
    super(code);
    this.name = 'ProviderHttpError';
    this.retryAfterMs = metadata.retryAfterMs ?? null;
    this.outcome = metadata.outcome ?? outcomeOf(code, status);
    this.requestId = metadata.requestId ?? null;
  }
}

export class GrantRevoked extends Error {
  constructor(readonly detail: string | null = null) {
    super('grant_revoked');
    this.name = 'GrantRevoked';
  }
}

export class SecretUnavailable extends Error {
  constructor() {
    super('secret_unavailable');
    this.name = 'SecretUnavailable';
  }
}

export class RefreshBusy extends Error {
  constructor() {
    super('refresh_busy');
    this.name = 'RefreshBusy';
  }
}

export class ConnectionChanged extends Error {
  constructor() {
    super('connection_changed');
    this.name = 'ConnectionChanged';
  }
}
