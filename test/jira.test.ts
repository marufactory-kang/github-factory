import { expect, test } from 'vitest';
import { markdown, type Adf } from '../server/adf.ts';

Object.assign(process.env, { GITHUB_CLIENT_ID: 'x', GITHUB_CLIENT_SECRET: 'x', SESSION_SECRET: 'x'.repeat(40) });
const { keyIn } = await import('../server/jira.ts');

const txt = (text: string, ...marks: (string | [string, Record<string, unknown>])[]): Adf => ({ type: 'text', text, marks: marks.map((m) => (typeof m === 'string' ? { type: m } : { type: m[0], attrs: m[1] })) });
const p = (...content: Adf[]): Adf => ({ type: 'paragraph', content }), li = (...content: Adf[]): Adf => ({ type: 'listItem', content }), md = (...content: Adf[]) => markdown({ type: 'doc', content });

test('a card number is found in what people type', () => {
  expect([' abc-12 ', 'https://x.atlassian.net/browse/ABC-12?focused=1', 'https://x.atlassian.net/jira/boards/1?selectedIssue=ABC-12', '12', 'ABC', 'ABC-12/../../x', ''].map((s) => keyIn(s, []))).toEqual(['ABC-12', 'ABC-12', 'ABC-12', '', '', 'ABC-12', '']);
  expect([keyIn('12', ['ABC']), keyIn('12', ['ABC', 'XYZ'])]).toEqual(['ABC-12', '']);
});
test('text keeps its marks, and spaces stay outside of them', () => {
  expect(md(p(txt('a '), txt('b ', 'strong'), txt('c', 'em', 'strong'), txt('x`y', 'code'), txt(' z', 'strike')))).toBe('a **b** _**c**_``x`y`` ~~z~~');
  expect(md(p(txt('docs', ['link', { href: 'https://a.b/c(d)' }]), txt(' bad', ['link', { href: 'javascript:alert(1)' }])))).toBe('[docs](https://a.b/c%28d%29) bad');
});
test('nobody on GitHub is called by name, and tags stay readable', () => {
  expect(md(p({ type: 'mention', attrs: { text: '@Mona' } }, txt(' and @octocat, a@b.c, <video> '), txt('@types/node <a>', 'code')))).toBe('Mona and @\u200boctocat, a@b.c, \\<video> `@types/node <a>`');
});
test('a name cannot be slipped in through other parts, and addresses and code stay whole', () => {
  const part = (type: string, attrs: Record<string, unknown>): Adf => ({ type, attrs }), Z = '\u200b';
  expect(md(p(part('mention', { text: '@@octocat' }), txt(' '), part('mention', { text: 'x @octocat <b>' })))).toBe(`octocat x @${Z}octocat \\<b>`);
  expect(md(p(part('emoji', { text: '@octocat' }), txt(' '), part('emoji', { shortName: '<i>' }), txt(' '), part('status', { text: '@octo/team' })))).toBe(`@${Z}octocat \\<i> @${Z}octo/team`);
  expect(md(p(txt('@'), txt('octocat')))).toBe(`@${Z}octocat`);
  // Typed marks are text, never code, so nothing between them is left as it is.
  for (const [given, safe] of [['`@octocat`', `\\\`@${Z}octocat\\\``], ['\\`@octocat', `\\\\\\\`@${Z}octocat`], ['a `b\n\n@octocat` c', `a \\\`b\n\n@${Z}octocat\\\` c`], ['&#64;octocat @&#111;ctocat', '\\&#64;octocat @\\&#111;ctocat'], ['~~~', '\\~\\~\\~'], ['\\<b>', '\\\\\\<b>']] as const) expect(md(p(txt(given)))).toBe(safe);
  expect(md(p(txt('x'), txt('@octocat', 'em')))).toBe(`x_@${Z}octocat_`);
  expect(md(p(txt('a', 'code'), txt('b`c', 'code'), txt('@types/node', 'code')))).toBe(`\`a\`${Z}\`\`b\`c\`\`${Z}\`@types/node\``);
  expect(md(p(txt('https://a.b/@octocat https://<@octocat')))).toBe('https://a.b/%40octocat https://%3C%40octocat');
  expect([md(p(txt('&'), txt('#64;octocat'))), md(p(txt('https://a.b/?x=1&'), txt('#64;octocat')))]).toEqual(['\\&#64;octocat', `https://a.b/?x=1&${Z}#64;octocat`]);
  expect(md(p(txt('https://a.b/?x=1&y=2 R&D')))).toBe('https://a.b/?x=1&y=2 R\\&D');
  expect(['mailto:@octocat', 'mailto:+@octocat', 'mailto:a@b.c?cc=@octocat'].map((url) => md(p(part('inlineCard', { url }))))).toEqual(['', '', '']);
  expect(md(p(txt('~~~')), { type: 'codeBlock', content: [txt('~~~\n@octocat')] })).toBe('\\~\\~\\~\n\n```\n~~~\n@octocat\n```');
  expect(md(p(txt('https://a.b/@x', ['link', { href: 'https://a.b/@x' }]), txt(' '), txt('me', ['link', { href: 'mailto:a@b.c' }])))).toBe('https://a.b/%40x [me](mailto:a@b.c)');
  expect(md({ type: 'blockCard', attrs: { url: 'https://a.b/ @octocat' } }, { type: 'mediaSingle', content: [part('media', { alt: '@octocat.png' })] })).toBe(`https://a.b/%20%40octocat\n\n(Jira attachment: @${Z}octocat.png)`);
});
test('lists nest, and code, quotes and tables keep their shape', () => {
  expect(md({ type: 'orderedList', content: [li(p(txt('one'))), li(p(txt('two')), { type: 'bulletList', content: [li(p(txt('deep')))] })] })).toBe('1. one\n2. two\n   - deep');
  expect(md({ type: 'taskList', content: [{ type: 'taskItem', attrs: { state: 'DONE' }, content: [txt('a')] }, { type: 'taskItem', attrs: { state: 'TODO' }, content: [txt('b')] }] })).toBe('- [x] a\n- [ ] b');
  expect(md({ type: 'codeBlock', attrs: { language: 'js' }, content: [txt('a < b\n```')] })).toBe('````js\na < b\n```\n````');
  expect(md({ type: 'panel', content: [p(txt('x')), p(txt('y'))] })).toBe('> x\n>\n> y');
  const row = (...c: string[]): Adf => ({ type: 'tableRow', content: c.map((s) => ({ type: 'tableCell', content: [p(txt(s))] })) });
  expect(md({ type: 'table', content: [row('h', 'i'), row('a|b')] })).toBe('| h | i |\n| --- | --- |\n| a\\|b |  |');
});
test('attachments are named, unknown parts keep their text, and an empty card is empty', () => {
  expect(md({ type: 'mediaSingle', content: [{ type: 'media', attrs: { alt: 'a.png' } }] }, { type: 'somethingNew', content: [p(txt('kept'))] })).toBe('(Jira attachment: a.png)\n\nkept');
  expect([markdown(null), markdown({ type: 'doc', content: [] })]).toEqual(['', '']);
});
