import { expect, test } from 'vitest';
import { readable, stepState } from '../server/log.ts';

const at = '2026-01-02T03:04:05.1234567Z ';
test('times, colours and group marks are taken off, and errors stand out', () => {
  expect(readable(`\uFEFF${at}##[group]Run npm test\n${at}\x1b[36;1mnpm test\x1b[0m\n${at}##[endgroup]\n${at}##[warning]old\n${at}##[error]exit code 1.\r\n${at}\n`)).toEqual({ cut: false, lines: [['cmd', 'Run npm test'], ['', 'npm test'], ['warn', 'old'], ['bad', 'exit code 1.']] });
});
test('of a line that writes over itself only the last state is kept', () => {
  expect(readable(`${at}10%\r50%\r100%\r\n${at}\x1b]0;title\x07done\x08`).lines).toEqual([['', '100%'], ['', 'done']]);
});
test('blank lines inside stay, indents too, and unknown marks keep their text', () => {
  expect(readable(`${at}a\n${at}\n${at}  b\n${at}##[notice]c`).lines).toEqual([['', 'a'], ['', ''], ['', '  b'], ['', 'c']]);
});
test('a long log keeps its end and says so', () => {
  const long = readable(Array.from({ length: 1500 }, (_, i) => `${at}${i}`).join('\n'));
  expect([long.cut, long.lines.length, long.lines[0]![1], long.lines.at(-1)![1]]).toEqual([true, 1000, '500', '1499']);
  expect(readable(`5Z half\n${at}whole`, true)).toEqual({ cut: true, lines: [['', 'whole']] });
  expect(readable(at + 'x'.repeat(5000)).lines[0]![1]).toHaveLength(2001);
});
test('step states, also the ones GitHub does not document', () => {
  expect([['queued', null], ['pending', null], ['in_progress', null], ['completed', 'success'], ['completed', 'failure'], ['completed', 'skipped'], ['completed', 'cancelled']].map(([status, conclusion]) => stepState({ status: status!, conclusion: conclusion! }))).toEqual(['wait', 'wait', 'run', 'ok', 'bad', 'skip', 'stop']);
});
