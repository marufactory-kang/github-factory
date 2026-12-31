import { expect, test } from 'vitest';
import { endSession, isLive, seal, unseal, type Session } from '../server/session.ts';

const secret = 'x'.repeat(40), make = (id: string, ms = 60_000): Session => ({ login: 'octocat', id, ends: Date.now() + ms, token: 't' });
test('a sealed session opens only with its own secret and purpose', () => {
  const s = make('a'), sealed = seal(s, secret);
  expect(unseal(sealed, secret)).toEqual(s);
  expect(unseal(sealed, 'y'.repeat(40))).toBeNull();
  expect(unseal(sealed, secret, 'try')).toBeNull();
  expect(unseal(`${sealed.slice(0, -2)}AA`, secret)).toBeNull();
});
test('a session stops at its end, and at sign-out even if the cookie is kept', () => {
  const s = make('b'), other = make('c');
  expect(isLive(s)).toBe(true);
  endSession(s);
  expect([isLive(s), isLive(other), isLive(make('d', -1)), isLive(null)]).toEqual([false, true, false, false]);
  expect(isLive({ login: 'octocat', token: 't' } as Session)).toBe(false);
});
