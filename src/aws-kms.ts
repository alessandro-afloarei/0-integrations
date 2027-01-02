import { sleep } from './http.js';
import { backoffMs } from './http-response.js';
import { isRecord, parseJson } from './rules.js';
import { sha256, signedHeaders } from './sigv4.js';
import { remoteKeys, type KeySource } from './vault.js';

export type AwsCredentials = { accessKeyId: string; secretAccessKey: string; sessionToken?: string | undefined };

const TIMEOUT_MS = 10_000, TRIES = 3, MAX_WAIT_MS = 2000;
// What is over in a moment, though AWS answers it with a 400.
const PASSING = /^(?:Throttling|ThrottlingException|TooManyRequestsException)$/u;

// AWS in China and its European sovereign cloud are apart from the rest, with names of their own.
const domainOf = (region: string) => (region.startsWith('cn-') ? 'amazonaws.com.cn' : region.startsWith('eusc-') ? 'amazonaws.eu' : 'amazonaws.com');

/**
 * Keys that stay in AWS KMS: it wraps and unwraps each tenant's key, and the app never has the key itself. `keys` are the KMS keys by version, as an ARN, an id or an
 * alias, and the highest wraps what is new. The role needs `kms:Encrypt` and `kms:Decrypt` on them. The tenant's id is the encryption context, which CloudTrail shows.
 */
export function awsKms({ region, keys, credentials, local, endpoint = `https://kms.${region}.${domainOf(region)}`, fetch: send = fetch }: { region: string; keys: Readonly<Record<number, string>>;
  /** Asked before each request, as the providers of the AWS SDK are: `fromNodeProviderChain()` from `@aws-sdk/credential-providers` fits. */
  credentials: () => Promise<AwsCredentials>;
  /** The keys your app held itself before, as `keySource` makes them, with lower versions. They are needed until `rewrapAllTenantKeys` has run. */
  local?: KeySource; endpoint?: string; fetch?: typeof fetch }): KeySource {
  if (!/^[a-z0-9-]+$/u.test(region)) throw new TypeError('region_invalid');
  const url = new URL(endpoint);

  const ask = async (action: 'Encrypt' | 'Decrypt', body: object): Promise<Record<string, unknown>> => {
    const text = JSON.stringify(body);
    for (let tries = 1; ; tries++) {
      const { accessKeyId, secretAccessKey, sessionToken } = await credentials();
      const headers = new Headers({ 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': `TrentService.${action}`, 'x-amz-content-sha256': sha256(text), ...sessionToken !== undefined && { 'x-amz-security-token': sessionToken } });
      for (const [name, value] of signedHeaders({ accessKey: accessKeyId, secret: secretAccessKey, region, service: 'kms' }, 'POST', url, headers, new Date())) headers.set(name, value);
      const answered = await send(url, { method: 'POST', headers, body: text, redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS) })
        .then(async response => ({ ok: response.ok, status: response.status, body: parseJson(await response.text()) }))
        // An answer that breaks off half way is none either.
        .catch((error: unknown) => ({ ok: false, status: 0, body: undefined, error }));
      const answer = isRecord(answered.body) ? answered.body : {};
      if (answered.ok) return answer;
      // `com.amazonaws.kms#AccessDeniedException`, of which only the last part is a name.
      const type = (typeof answer.__type === 'string' ? answer.__type : '').split('#').at(-1) ?? '';
      if (tries < TRIES && (answered.status === 0 || answered.status >= 500 || PASSING.test(type))) { await sleep(backoffMs(MAX_WAIT_MS, tries - 1)); continue; }
      // The message of AWS names the account and the key, and is left out.
      throw new Error(`kms_failed: ${/^\w{1,64}$/u.test(type) ? type : answered.status === 0 ? 'unreachable' : String(answered.status)}`, 'error' in answered ? { cause: answered.error } : undefined);
    }
  };
  const bytesOf = (value: unknown) => {
    if (typeof value !== 'string' || value === '') throw new Error('kms_failed: invalid_answer');
    return new Uint8Array(Buffer.from(value, 'base64'));
  };
  const base64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64');
  return remoteKeys({ versions: keys, ...local && { local },
    wrap: async (key, KeyId, tenantId) => bytesOf((await ask('Encrypt', { KeyId, Plaintext: base64(key), EncryptionContext: { tenant: tenantId } })).CiphertextBlob),
    unwrap: async (wrapped, KeyId, tenantId) => bytesOf((await ask('Decrypt', { KeyId, CiphertextBlob: base64(wrapped), EncryptionContext: { tenant: tenantId } })).Plaintext) });
}
