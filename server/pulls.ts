import type { PullStatus, RunState } from '../shared/types.ts';

export interface Review { user: { login: string } | null; state: string; commit_id: string | null; submitted_at?: string }

/** Where a pull request stands, from its reviews and the CI result of its newest commit. */
export const judge = (head: string, author: string, reviews: Review[], ci: RunState | null): { status: PullStatus; round: number } => {
  const last = new Map<string, Review>();
  for (const r of reviews) if (r.user && r.user.login !== author && ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(r.state)) last.set(r.user.login, r);
  const asked = reviews.some((r) => r.state === 'CHANGES_REQUESTED' && r.commit_id !== head), now = [...last.values()];
  const round = asked ? 2 : 1;
  if (ci === 'queued' || ci === 'waiting' || ci === 'running') return { status: 'ci', round };
  if (ci === 'bad' || ci === 'cancelled') return { status: 'cifail', round };
  // A request for changes is answered by a new commit; then it is the reviewer's turn again.
  if (now.some((r) => r.state === 'CHANGES_REQUESTED')) return { status: now.some((r) => r.state === 'CHANGES_REQUESTED' && r.commit_id === head) ? 'fix' : 'review', round };
  return { status: now.some((r) => r.state === 'APPROVED') ? 'merge' : 'review', round };
};
