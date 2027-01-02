export type ProviderErrorCode = 'rejected' | 'rate_limited' | 'unavailable' | 'not_found' | 'request_failed' | 'invalid_response';

/**
 * What became of the call: `not_sent` never reached the provider, `refused` was answered with a no, and `unknown` may have been done.
 * Only `unknown` has to be looked up before a write is made again.
 */
export type Outcome = 'not_sent' | 'refused' | 'unknown';

/** @internal Whether the work may be done all the same: a 408, a 5xx or a redirect can come after it, and a status below 200 is no answer.
 * A 501 is of a call the provider does not have. */
export const maybeDone = (status: number) => status < 200 || status === 408 || (status >= 500 && status !== 501) || (status >= 300 && status < 400);
// Sure only where the provider said no: an answer that cannot be read says nothing.
function outcomeOf(code: ProviderErrorCode, status: number | null): Outcome {
  if (status === 501) return 'refused';
  if (code === 'unavailable' || code === 'invalid_response' || (status !== null && maybeDone(status))) return 'unknown';
  return status === null && code === 'request_failed' ? 'unknown' : 'refused';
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
  constructor(readonly detail: string | null = null, readonly outcome: Outcome = 'not_sent') {
    super('grant_revoked');
    this.name = 'GrantRevoked';
  }
}

export class SecretUnavailable extends Error {
  constructor(readonly outcome: Outcome = 'not_sent') {
    super('secret_unavailable');
    this.name = 'SecretUnavailable';
  }
}

export class RefreshBusy extends Error {
  constructor(readonly outcome: Outcome = 'not_sent') {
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

/** A person has to sign in to the provider before the call can be made: it is not connected yet, or it no longer accepts the sign-in it had. `cause` is what it answered, if it was asked. */
export class ConnectRequired extends Error {
  constructor(/** The provider's name, as a person knows it. */ readonly provider: string, /** The page of your app where the person connects it. */ readonly url: string,
    readonly outcome: Outcome = 'not_sent', options?: ErrorOptions) {
    super('connect_required', options);
    this.name = 'ConnectRequired';
  }
}

/** A person has to say yes to the call before it is made. Nothing was done. */
export class ApprovalRequired extends Error {
  constructor(readonly tool: string, /** What `find` and `answer` take. */ readonly id: string, /** The page of your app where the person reads the call and answers. */ readonly url: string) {
    super('approval_required');
    this.name = 'ApprovalRequired';
  }
}

/** The person said no to the call. Nothing was done. */
export class ApprovalDenied extends Error {
  constructor(readonly tool: string) {
    super('approval_denied');
    this.name = 'ApprovalDenied';
  }
}

/** The call was made, and its result is held back: it has something that is not to be shown, and what exactly cannot be told. */
export class ResultBlocked extends Error {
  constructor() {
    super('result_blocked');
    this.name = 'ResultBlocked';
  }
}

/** @internal The errors a call can end with that say what became of it. */
export const hasOutcome = (error: unknown): error is ProviderHttpError | GrantRevoked | RefreshBusy | SecretUnavailable | ConnectRequired =>
  error instanceof ProviderHttpError || error instanceof GrantRevoked || error instanceof RefreshBusy || error instanceof SecretUnavailable || error instanceof ConnectRequired;
const PROVIDER_CODES: readonly string[] = ['rejected', 'rate_limited', 'unavailable', 'not_found', 'request_failed', 'invalid_response'] satisfies ProviderErrorCode[];
export type FailureCode = ProviderErrorCode | 'grant_revoked' | 'refresh_busy' | 'secret_unavailable' | 'unknown';
/** @internal The code of an error for a report, which holds no other text: an app's own callback can throw one with a code of its making. */
export const failureCode = (error: unknown): FailureCode => (error instanceof ProviderHttpError ? PROVIDER_CODES.includes(error.code) ? error.code : 'unknown'
  : error instanceof GrantRevoked ? 'grant_revoked' : error instanceof RefreshBusy ? 'refresh_busy' : error instanceof SecretUnavailable ? 'secret_unavailable' : 'unknown');
/** @internal What an error from outside the call, such as that of a token's renewal, is to the call. It may be another call's too, so it is left as it is and is the cause. */
export function withOutcome(error: unknown, outcome: Outcome): unknown {
  if (!hasOutcome(error) || error.outcome === outcome) return error;
  const copy = error instanceof ProviderHttpError ? new ProviderHttpError(error.code, error.status, error.detail, { retryAfterMs: error.retryAfterMs, requestId: error.requestId, outcome })
    : error instanceof GrantRevoked ? new GrantRevoked(error.detail, outcome) : error instanceof RefreshBusy ? new RefreshBusy(outcome)
      : error instanceof ConnectRequired ? new ConnectRequired(error.provider, error.url, outcome) : new SecretUnavailable(outcome);
  return Object.assign(copy, { cause: error });
}
