import { expect, test } from 'vitest';
import { judge, type Review } from '../server/pulls.ts';
import { seal, unseal } from '../server/session.ts';

const by = (login: string, state: string, commit_id = 'new'): Review => ({ user: { login }, state, commit_id });
test.each<[string, Review[], Parameters<typeof judge>[3], string, number]>([
  ['no review', [], null, 'review', 1],
  ['tests running', [], 'running', 'ci', 1],
  ['tests failed', [by('a', 'APPROVED')], 'bad', 'cifail', 1],
  ['changes requested', [by('a', 'CHANGES_REQUESTED')], 'ok', 'fix', 1],
  ['new commit after a request', [by('a', 'CHANGES_REQUESTED', 'old')], 'ok', 'review', 2],
  ['approved after a request', [by('a', 'CHANGES_REQUESTED', 'old'), by('a', 'APPROVED')], 'ok', 'merge', 2],
  ['one approves, another objects', [by('a', 'APPROVED'), by('b', 'CHANGES_REQUESTED')], 'ok', 'fix', 1],
  ['a comment changes nothing', [by('a', 'APPROVED'), by('a', 'COMMENTED')], 'ok', 'merge', 1],
  ['the author does not count', [by('me', 'APPROVED')], 'ok', 'review', 1],
  ['a dismissed approval', [by('a', 'DISMISSED')], 'ok', 'review', 1],
])('%s', (_, reviews, ci, status, round) => expect(judge('new', 'me', reviews, ci)).toEqual({ status, round }));

test('a session opens only with its own key and purpose', () => {
  const s = seal({ login: 'octocat' }, 'k'.repeat(32));
  expect(unseal(s, 'k'.repeat(32))).toEqual({ login: 'octocat' });
  expect(unseal(s, 'x'.repeat(32))).toBeNull(); expect(unseal(s, 'k'.repeat(32), 'try')).toBeNull(); expect(unseal(s.slice(0, -2) + 'AA', 'k'.repeat(32))).toBeNull(); expect(unseal(undefined, 'k')).toBeNull();
});
