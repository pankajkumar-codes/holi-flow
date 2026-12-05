/**
 * Verifies a Google Identity Services ID token (RS256 JWT) with WebCrypto, so the
 * Worker needs no SDK. Google's public keys are cached per isolate.
 */
export interface GoogleIdentity {
  sub: string;
  email: string | null;
}

const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
let cache: { keys: JsonWebKey[]; until: number } | null = null;

const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), (c) => c.charCodeAt(0));

async function keys(now: number): Promise<JsonWebKey[]> {
  if (cache && cache.until > now) return cache.keys;
  const r = await fetch(CERTS);
  const j = (await r.json()) as { keys: JsonWebKey[] };
  cache = { keys: j.keys, until: now + 3600_000 };
  return j.keys;
}

export async function verifyGoogleIdToken(token: string, clientId: string, now = Date.now()): Promise<GoogleIdentity | null> {
  try {
    const [h, p, s] = token.split('.');
    if (!h || !p || !s) return null;
    const header = JSON.parse(new TextDecoder().decode(b64url(h))) as { alg: string; kid: string };
    if (header.alg !== 'RS256') return null;
    const jwk = (await keys(now)).find((k) => (k as { kid?: string }).kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64url(s), new TextEncoder().encode(`${h}.${p}`));
    if (!ok) return null;
    const c = JSON.parse(new TextDecoder().decode(b64url(p))) as {
      iss: string; aud: string; exp: number; sub: string; email?: string; email_verified?: boolean;
    };
    if (c.iss !== 'accounts.google.com' && c.iss !== 'https://accounts.google.com') return null;
    if (c.aud !== clientId || c.exp * 1000 < now || !c.sub) return null;
    return { sub: c.sub, email: c.email && c.email_verified ? c.email : null };
  } catch {
    return null;
  }
}
