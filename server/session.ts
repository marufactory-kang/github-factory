// The session lives in an encrypted cookie, so no GitHub token is ever written to disk.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

export interface Session {
  login: string;
  id: string;
  /** Milliseconds; signing in again is needed after this, whatever happens to the token. */
  ends: number;
  token: string;
  /** Present when GitHub hands out tokens that expire. */
  refresh?: string;
  /** Milliseconds; when the token stops working. */
  until?: number;
}

// A signed-out cookie may still be lying around somewhere. Its session stays refused until it would have ended anyway.
const over = new Map<string, number>();
export const endSession = (s: Session) => { over.forEach((ends, id) => { if (ends < Date.now()) over.delete(id); }); over.set(s.id, s.ends); };
export const isLive = (s: Session | null): s is Session => !!s?.id && s.ends > Date.now() && !over.has(s.id);

const keyOf = (secret: string, purpose: string) => createHash('sha256').update(`${purpose}\0${secret}`).digest();
export const seal = (data: unknown, secret: string, purpose = 'session') => {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', keyOf(secret, purpose), iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
};
export const unseal = <T>(sealed: string | undefined, secret: string, purpose = 'session'): T | null => {
  try {
    const b = Buffer.from(sealed ?? '', 'base64url'), d = createDecipheriv('aes-256-gcm', keyOf(secret, purpose), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')) as T;
  } catch { return null; }
};
