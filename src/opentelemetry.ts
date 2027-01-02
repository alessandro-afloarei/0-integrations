import { context, SpanKind, SpanStatusCode, trace, type Tracer } from '@opentelemetry/api';
import type { CallEvent } from './client.js';
import type { ConnectionCall } from './handler.js';

/**
 * For `onCall` of `integrations()` or of `client()`: a span for each call to a provider, and under it one for each request the call took. They are part of the
 * trace the call was made in. Needs `@opentelemetry/api`.
 */
export function callSpans(tracer: Tracer = trace.getTracer('0-integrations')): (call: CallEvent & Partial<ConnectionCall>) => void {
  // By OpenTelemetry's conventions a call that was given up on purpose is no error.
  return ({ provider, operation, path, startedAt, durationMs, errorCode, detail, requestId, requests, connectionId, tenantId, ownerId, purpose, actor }) => {
    const aborted = errorCode === 'aborted', call = tracer.startSpan(`${provider} ${operation ?? purpose ?? 'call'}`, { startTime: startedAt, attributes: {
      'integrations.provider': provider, 'integrations.operation': operation ?? undefined, 'integrations.purpose': purpose, 'integrations.connection_id': connectionId ?? undefined,
      'integrations.tenant_id': tenantId, 'integrations.owner_id': ownerId, 'integrations.actor': actor ?? undefined, 'integrations.request_id': requestId ?? undefined,
      'integrations.error_detail': detail ?? undefined, 'integrations.aborted': aborted || undefined, 'error.type': aborted ? undefined : errorCode ?? undefined } });
    const within = trace.setSpan(context.active(), call);
    for (const [at, { method: sent, host, startedAt: sentAt, durationMs: took, status }] of requests.entries()) {
      const { hostname, port } = new URL(`https://${host}`), failed = status === null ? !aborted : status >= 400;
      // What a redirect to another host asks for there is not the declared path.
      const template = host === requests[0]?.host ? path : null, request = tracer.startSpan(template === null ? sent : `${sent} ${template}`, { kind: SpanKind.CLIENT, startTime: sentAt, attributes: {
        'http.request.method': sent, 'server.address': hostname, 'server.port': Number(port || 443), 'url.template': template ?? undefined,
        'http.response.status_code': status ?? undefined, 'http.request.resend_count': at === 0 ? undefined : at,
        'error.type': failed ? status === null ? 'no_answer' : String(status) : undefined } }, within);
      if (failed) request.setStatus({ code: SpanStatusCode.ERROR });
      request.end(sentAt + took);
    }
    if (errorCode !== null && !aborted) call.setStatus({ code: SpanStatusCode.ERROR, message: errorCode });
    call.end(startedAt + durationMs);
  };
}
