import crypto from 'crypto';

interface OAuthStatePayload {
  userId: string;
  exp: number;
}

const STATE_TTL_MS = 10 * 60 * 1000;

export function createOAuthState(userId: string): string {
  const payload: OAuthStatePayload = {
    userId,
    exp: Date.now() + STATE_TTL_MS,
  };
  const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = sign(payloadBase64);
  return `${payloadBase64}.${signature}`;
}

export function verifyOAuthState(state: string | null): OAuthStatePayload | null {
  if (!state) return null;

  const [payloadBase64, signature] = state.split('.');
  if (!payloadBase64 || !signature) return null;

  const expected = sign(payloadBase64);
  if (!timingSafeEqual(signature, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString()) as OAuthStatePayload;
    if (!payload.userId || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function sign(payloadBase64: string): string {
  return crypto
    .createHmac('sha256', getStateSecret())
    .update(payloadBase64)
    .digest('base64url');
}

function getStateSecret(): string {
  const secret = process.env.GOOGLE_OAUTH_STATE_SECRET || process.env.CLERK_SECRET_KEY || process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) {
    throw new Error('Missing OAuth state signing secret');
  }
  return secret;
}

function timingSafeEqual(a: string, b: string): boolean {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  if (aBuffer.length !== bBuffer.length) return false;
  return crypto.timingSafeEqual(aBuffer, bBuffer);
}
