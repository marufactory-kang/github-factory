import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import type { Session } from '../server/session.ts';

Object.assign(process.env, { GITHUB_CLIENT_ID: 'x', GITHUB_CLIENT_SECRET: 'x', SESSION_SECRET: 'x'.repeat(40), GITHUB_API_URL: 'http://127.0.0.1:9', DATA_FILE: join(mkdtempSync(join(tmpdir(), 'factory-test-')), 'factory.json') });
const { factory } = await import('../server/factory.ts');
const { endSession } = await import('../server/session.ts');
const make = (id: string, ms = 60_000): Session => ({ login: 'octocat', id, ends: Date.now() + ms, token: `t-${id}` });
const page = async (s: Session) => { const p = { closed: false }; await factory.join(s, { send: () => {}, end: () => { p.closed = true; } }); return p; };

test('signing out closes every page of that session and leaves other browsers alone', async () => {
  const a = make('a'), b = make('b'), a1 = await page(a), b1 = await page(b), a2 = await page(a);
  expect(factory.signOut(a).map((s) => s.token)).toEqual(['t-a']);
  expect([a1.closed, a2.closed, b1.closed]).toEqual([true, true, false]);
  factory.signOut(b);
  expect(b1.closed).toBe(true);
});
test('a token renewed meanwhile is handed back to be revoked as well', async () => {
  const s = make('c'), p = await page(s);
  factory.renew({ ...s, token: 'newer' });
  expect(factory.signOut(s).map((x) => x.token)).toEqual(['t-c', 'newer']);
  expect(p.closed).toBe(true);
});
test('an open page closes when its session runs out, and an ended session cannot open one', async () => {
  const p = await page(make('d', 300));
  expect(p.closed).toBe(false);
  await expect.poll(() => p.closed, { timeout: 2000 }).toBe(true);
  expect((await page(make('e', -1))).closed).toBe(true);
});
test('a page is closed only once when the session ends while GitHub is still answering', async () => {
  const s = make('f');
  let ends = 0;
  const joining = factory.join(s, { send: () => {}, end: () => { ends++; } });
  factory.leave(s.login); endSession(s);
  await joining;
  expect(ends).toBe(1);
});
