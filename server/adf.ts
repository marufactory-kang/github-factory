// Jira keeps descriptions as a document tree (Atlassian Document Format). This writes one as Markdown for GitHub.
export interface Adf { type?: string; text?: string; content?: Adf[]; attrs?: Record<string, unknown>; marks?: { type: string; attrs?: Record<string, unknown> }[] }

const attr = (n: Adf, key: string) => { const v = n.attrs?.[key]; return typeof v === 'string' || typeof v === 'number' ? String(v) : ''; };
/** Characters that could end the address early, or start something else, are written as %xx. */
const site = (s: string) => s.replace(/[\s<>`\\@]|&(?=#?\w+;)/g, encodeURIComponent);
/** Only web addresses, and mail addresses of the plain kind. */
const web = (href: string) => { const s = href.trim(); return /^https?:/i.test(s) ? site(s) : /^mailto:[\w.+-]*[a-z\d]@[a-z\d][a-z\d.-]*$/i.test(s) ? s : ''; };
/**
 * Text as it was typed: nothing in it may become a tag, code or a character code on GitHub.
 * An @name would notify whoever has that name there. An @ at the very end counts too: the name may follow in the next part.
 */
const plain = (s: string) => s.replace(/https?:\/\/[^\s)]+|(?<![a-z\d])@(?=[a-z\d]|$)|[\\<`&~]/gi, (m) => (m === '@' ? '@\u200b' : m.length > 1 ? site(m) : `\\${m}`));
const fence = (s: string, least: number) => '`'.repeat(Math.max(least, ...[...s.matchAll(/`+/g)].map((m) => m[0].length + 1)));
const file = (n: Adf) => `(Jira attachment${attr(n, 'alt') ? `: ${plain(attr(n, 'alt'))}` : ''})`;

const styled = (n: Adf): string => {
  const raw = n.text ?? '', marks = n.marks ?? [], has = (type: string) => marks.some((m) => m.type === type);
  const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw)!;
  if (!core) return raw;
  let s = plain(core!);
  if (has('code')) { const code = core!.replace(/\s*[\r\n]\s*/g, ' '), f = fence(code, 1), pad = /^`|`$/.test(code) ? ' ' : ''; s = f + pad + code + pad + f; }
  if (has('strong')) s = `**${s}**`;
  if (has('em')) s = `_${s}_`;
  if (has('strike')) s = `~~${s}~~`;
  const href = web(String(marks.find((m) => m.type === 'link')?.attrs?.href ?? ''));
  if (href) s = href === web(core!) ? href : `[${s}](${href.replace(/\(/g, '%28').replace(/\)/g, '%29')})`;
  return before + s + after;
};
/** Two parts are kept apart where they would otherwise read as one thing: code next to code, or an address ending in & with a character code going on after it. */
const join = (parts: string[]) => parts.reduce((all, s) => all + ((all.endsWith('`') && s.startsWith('`')) || (/(?<!\\)&#?\w*$/.test(all) && /^[\w#;]/.test(s)) ? '\u200b' : '') + s, '');
const inline = (list: Adf[] = []): string => join(list.map((n) => {
  switch (n.type) {
    case 'text': return styled(n);
    case 'hardBreak': return '\n';
    case 'mention': return plain(attr(n, 'text').replace(/^@+/, ''));
    case 'emoji': return plain(attr(n, 'text') || attr(n, 'shortName'));
    case 'status': return plain(attr(n, 'text'));
    case 'date': { const d = new Date(Number(attr(n, 'timestamp'))); return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10); }
    case 'inlineCard': return web(attr(n, 'url'));
    case 'media': case 'mediaInline': return file(n);
    default: return n.content ? inline(n.content) : plain(n.text ?? '');
  }
}));

const LISTS = ['bulletList', 'orderedList', 'taskList', 'decisionList'];
const item = (mark: string, body: string) => mark + body.replace(/\n(?=.)/g, `\n${' '.repeat(mark.length)}`);
const quote = (s: string) => s.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
const cell = (n: Adf) => blocks(n.content).replace(/\|/g, '\\|').replace(/\n+/g, '<br>');
const block = (n: Adf): string => {
  const kids = n.content ?? [];
  switch (n.type) {
    case 'heading': return `${'#'.repeat(Math.min(6, Math.max(1, Number(attr(n, 'level')) || 1)))} ${inline(kids).replace(/\n/g, ' ')}`;
    case 'bulletList': return kids.map((k) => item('- ', blocks(k.content))).join('\n');
    case 'orderedList': return kids.map((k, i) => item(`${(Number(attr(n, 'order')) || 1) + i}. `, blocks(k.content))).join('\n');
    case 'taskList': return kids.map((k) => (k.type === 'taskList' ? block(k).replace(/^/gm, '  ') : item('- ', `[${attr(k, 'state') === 'DONE' ? 'x' : ' '}] ${inline(k.content)}`))).join('\n');
    case 'decisionList': return kids.map((k) => item('- ', inline(k.content))).join('\n');
    case 'codeBlock': { const code = kids.map((k) => k.text ?? '').join(''), f = fence(code, 3); return `${f}${attr(n, 'language').replace(/[^\w+#-]/g, '')}\n${code}\n${f}`; }
    case 'blockquote': case 'panel': return quote(blocks(kids));
    case 'rule': return '---';
    case 'expand': case 'nestedExpand': return [attr(n, 'title') && `**${plain(attr(n, 'title'))}**`, blocks(kids)].filter(Boolean).join('\n\n');
    case 'table': {
      const rows = kids.map((r) => (r.content ?? []).map(cell)), wide = Math.max(0, ...rows.map((r) => r.length)), row = (r: string[]) => `| ${Array.from({ length: wide }, (_, i) => r[i] ?? '').join(' | ')} |`;
      return wide ? [row(rows[0]!), row(Array<string>(wide).fill('---')), ...rows.slice(1).map(row)].join('\n') : '';
    }
    case 'media': return file(n);
    case 'blockCard': case 'embedCard': return web(attr(n, 'url'));
    case 'paragraph': case 'caption': return inline(kids);
    default: return kids.some((k) => k.type === 'text') ? inline(kids) : n.type === 'text' ? styled(n) : blocks(kids);
  }
};
const blocks = (list: Adf[] = []): string => list.reduce((all, n, i) => {
  const s = block(n);
  // A list inside a list item follows its line directly.
  return !s ? all : !all ? s : all + (LISTS.includes(n.type ?? '') && list[i - 1]?.type === 'paragraph' ? '\n' : '\n\n') + s;
}, '');
export const markdown = (doc: Adf | null | undefined): string => {
  // Before a list at the top level a blank line reads better; inside an item it would loosen the list.
  return (doc?.content ?? []).map(block).filter(Boolean).join('\n\n').trim();
};
