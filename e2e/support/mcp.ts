import { Client, StreamableHTTPClientTransport, type OAuthClientProvider } from '@modelcontextprotocol/client';
import { onTestFinished } from 'vitest';
import { loopbackFetch } from './world.js';

/** An MCP client of that protocol, connected until the test is over. */
export async function openMcp(url: string, mode: 'auto' | 'legacy' = 'auto', headers: Record<string, string> = {}): Promise<Client> {
  const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode } });
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { fetch: loopbackFetch, requestInit: { headers } }));
  onTestFinished(() => client.close());
  return client;
}

/** Where an assistant on the person's own machine has them sent back. */
export const REDIRECT = 'http://127.0.0.1:9/callback';

/** An assistant that signs its person in with OAuth, and what it keeps between the steps. It starts with nothing but the endpoint's address, and its own published id if it has one. */
export function assistant(resource: string, name: string, published?: string) {
  const kept: { client?: unknown; tokens?: unknown; verifier?: string; consent?: URL } = {};
  const provider: OAuthClientProvider = { redirectUrl: REDIRECT, ...(published === undefined ? {} : { clientMetadataUrl: published }),
    clientMetadata: { client_name: name, redirect_uris: [REDIRECT], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' },
    clientInformation: () => kept.client as ReturnType<OAuthClientProvider['clientInformation']>, saveClientInformation: client => { kept.client = client; },
    tokens: () => kept.tokens as ReturnType<OAuthClientProvider['tokens']>, saveTokens: tokens => { kept.tokens = tokens; },
    saveCodeVerifier: verifier => { kept.verifier = verifier; }, codeVerifier: () => kept.verifier ?? '',
    // A renewal that is refused makes an assistant forget its tokens and ask the person again.
    invalidateCredentials: what => { if (what === 'tokens' || what === 'all') delete kept.tokens; },
    redirectToAuthorization: url => { kept.consent = url; } };
  const connect = () => {
    const transport = new StreamableHTTPClientTransport(new URL(resource), { authProvider: provider, fetch: loopbackFetch });
    const client = new Client({ name: 'kit-client', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
    return { transport, client, connected: client.connect(transport) };
  };
  return { kept, connect };
}
