import { describe, expect, it, vi } from 'vitest';
import { verifyGoogleIdToken } from '../worker/src/google';

const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');

describe('Google ID token check', async () => {
  const kp = (await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'],
  )) as CryptoKeyPair;
  const jwk = { ...(await crypto.subtle.exportKey('jwk', kp.publicKey)), kid: 'k1' };
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ keys: [jwk] })));
  const now = Date.UTC(2026, 11, 5);
  const sign = async (claims: Record<string, unknown>, kid = 'k1') => {
    const data = `${enc({ alg: 'RS256', kid })}.${enc(claims)}`;
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(data));
    return `${data}.${Buffer.from(sig).toString('base64url')}`;
  };
  const good = { iss: 'https://accounts.google.com', aud: 'cid', exp: now / 1000 + 600, sub: '42', email: 'a@b.c', email_verified: true };

  it('accepts a valid token', async () => {
    expect(await verifyGoogleIdToken(await sign(good), 'cid', now)).toEqual({ sub: '42', email: 'a@b.c' });
  });
  it('rejects wrong audience, expiry, issuer, key and tampering', async () => {
    expect(await verifyGoogleIdToken(await sign({ ...good, aud: 'other' }), 'cid', now)).toBeNull();
    expect(await verifyGoogleIdToken(await sign({ ...good, exp: now / 1000 - 1 }), 'cid', now)).toBeNull();
    expect(await verifyGoogleIdToken(await sign({ ...good, iss: 'evil' }), 'cid', now)).toBeNull();
    expect(await verifyGoogleIdToken(await sign(good, 'nope'), 'cid', now)).toBeNull();
    const t = (await sign(good)).split('.');
    expect(await verifyGoogleIdToken(`${t[0]}.${enc({ ...good, sub: '1' })}.${t[2]}`, 'cid', now)).toBeNull();
  });
});
