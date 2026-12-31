// Turns the text GitHub keeps for one step of a run into lines a person can read.
import type { LogStep, StepLog } from '../shared/types.ts';

const LINES = 1000, WIDE = 2000;
const ESCAPES = /\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?|\x1b[@-_]/g;
const KIND = { group: 'cmd', command: 'cmd', error: 'bad', warning: 'warn' } as const;

/** `cut`: the start of the text is already missing, so its first line is only a piece. */
export const readable = (text: string, cut = false): StepLog => {
  const all = text.replace(/^\uFEFF/, '').split('\n').slice(cut ? 1 : 0).flatMap((raw): StepLog['lines'] => {
    const bare = raw.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z ?/, '').replace(ESCAPES, '');
    // A progress bar writes over itself: only what stood there last counts.
    const last = bare.split('\r').findLast((x) => x.trim()) ?? '', plain = last.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');
    const [, mark = '', said = plain] = /^##\[(\w+)\](.*)$/.exec(plain) ?? [];
    return mark === 'endgroup' ? [] : [[KIND[mark as keyof typeof KIND] ?? '', said.length > WIDE ? `${said.slice(0, WIDE)}…` : said]];
  });
  while (all.length && !all.at(-1)![1].trim()) all.pop();
  return { lines: all.slice(-LINES), cut: cut || all.length > LINES };
};

export const stepState = (s: { status: string; conclusion: string | null }): LogStep['state'] =>
  s.status === 'in_progress' ? 'run' : s.status !== 'completed' ? 'wait' : s.conclusion === 'skipped' ? 'skip' : s.conclusion === 'cancelled' ? 'stop' : s.conclusion === 'success' || s.conclusion === 'neutral' || !s.conclusion ? 'ok' : 'bad';
