// Reads the `if:` conditions of a workflow well enough to show, before a deploy starts, which steps will run.
// The answer is true, false, or null when it depends on something only GitHub knows.

type Value = string | number | boolean | null | undefined;
const UNKNOWN = Symbol('unknown');
type Got = Value | typeof UNKNOWN;

export interface ExprContext {
  /** Input values as text, the way the form holds them. */
  values: Record<string, string>;
  /** Keys whose input type is boolean. */
  booleans: string[];
  ref: string;
  isTag: boolean;
}

const TOKEN = /\s*(?:(&&|\|\||==|!=|<=|>=|[!<>(),[\]])|'((?:[^']|'')*)'|(-?\d+(?:\.\d+)?)|([A-Za-z_][\w.*-]*))/y;
type Token = { op: string } | { text: string } | { num: number } | { name: string };

const scan = (src: string): Token[] => {
  const out: Token[] = [];
  TOKEN.lastIndex = 0;
  while (src.slice(TOKEN.lastIndex).trim()) {
    const m = TOKEN.exec(src);
    if (!m) throw new Error('unreadable expression');
    if (m[1] !== undefined) out.push({ op: m[1] });
    else if (m[2] !== undefined) out.push({ text: m[2].replaceAll("''", "'") });
    else if (m[3] !== undefined) out.push({ num: Number(m[3]) });
    else out.push({ name: m[4]! });
  }
  return out;
};

const truth = (v: Got): boolean | null => (v === UNKNOWN ? null : !(v === false || v === 0 || v === '' || v === null || v === undefined || Number.isNaN(v)));
const num = (v: Value): number => (v === null || v === undefined || v === '' ? 0 : typeof v === 'boolean' ? Number(v) : Number(v));
// GitHub compares text without regard to case, and turns values of different types into numbers.
const same = (a: Value, b: Value): boolean =>
  typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : typeof a === typeof b && typeof a === 'boolean' ? a === b : num(a) === num(b);

export const evaluate = (source: string, ctx: ExprContext): boolean | null => {
  const src = source.trim();
  if (!src) return true;
  try {
    const tokens = scan(/^\$\{\{(?:(?!\}\}).)*\}\}$/s.test(src) ? src.slice(3, -2) : src.replace(/\$\{\{(.*?)\}\}/gs, '($1)'));
    let at = 0;
    const isOp = (op: string) => { const t = tokens[at]; return !!t && 'op' in t && t.op === op; };
    const eat = (op: string) => { if (!isOp(op)) return false; at++; return true; };
    const need = (op: string) => { if (!eat(op)) throw new Error(`expected ${op}`); };

    const lookup = (path: string): Got => {
      const p = path.toLowerCase(), key = path.replace(/^(github\.event\.)?inputs\./i, '');
      const got = Object.entries(ctx.values).find(([k]) => k.toLowerCase() === key.toLowerCase())?.[1];
      if (p === 'true' || p === 'false') return p === 'true';
      if (p === 'null') return null;
      if (p.startsWith('github.event.inputs.')) return got ?? '';
      if (p.startsWith('inputs.')) return ctx.booleans.some((b) => b.toLowerCase() === key.toLowerCase()) ? got === 'true' : got ?? '';
      if (p === 'github.event_name') return 'workflow_dispatch';
      if (p === 'github.ref_name') return ctx.ref;
      if (p === 'github.ref_type') return ctx.isTag ? 'tag' : 'branch';
      if (p === 'github.ref') return (ctx.isTag ? 'refs/tags/' : 'refs/heads/') + ctx.ref;
      return UNKNOWN;
    };
    const call = (name: string, args: Got[]): Got => {
      const fn = name.toLowerCase();
      if (fn === 'success' || fn === 'always') return true;
      if (fn === 'failure' || fn === 'cancelled') return false;
      if (args.includes(UNKNOWN)) return UNKNOWN;
      const [a, b] = args.map((v) => String(v ?? '').toLowerCase());
      if (fn === 'contains') return a!.includes(b!);
      if (fn === 'startswith') return a!.startsWith(b!);
      if (fn === 'endswith') return a!.endsWith(b!);
      return UNKNOWN;
    };
    const unit = (): Got => {
      if (eat('!')) { const v = truth(unit()); return v === null ? UNKNOWN : !v; }
      if (eat('(')) { const v = or(); need(')'); return v; }
      const t = tokens[at++];
      if (!t || 'op' in t) throw new Error('unexpected end');
      if ('text' in t) return t.text;
      if ('num' in t) return t.num;
      if (eat('(')) {
        const args: Got[] = [];
        while (!eat(')')) { args.push(or()); if (!isOp(')')) need(','); }
        return call(t.name, args);
      }
      // a['b'] reads the same as a.b
      let path = t.name;
      while (eat('[')) { const k = or(); need(']'); path = k === UNKNOWN ? 'unknown' : `${path}.${String(k)}`; }
      return lookup(path);
    };
    const compare = (): Got => {
      const a = unit(), t = tokens[at];
      if (!t || !('op' in t) || !['==', '!=', '<', '>', '<=', '>='].includes(t.op)) return a;
      at++;
      const b = unit();
      if (a === UNKNOWN || b === UNKNOWN) return UNKNOWN;
      if (t.op === '==') return same(a, b);
      if (t.op === '!=') return !same(a, b);
      const x = num(a), y = num(b);
      return t.op === '<' ? x < y : t.op === '>' ? x > y : t.op === '<=' ? x <= y : x >= y;
    };
    // As in GitHub, && and || hand back one of their sides. An unknown side only matters when the other one does not settle it.
    const and = (): Got => {
      let a = compare();
      while (eat('&&')) { const b = compare(), l = truth(a), r = truth(b); a = l === false ? a : l === true ? b : r === false ? false : UNKNOWN; }
      return a;
    };
    const or = (): Got => {
      let a = and();
      while (eat('||')) { const b = and(), l = truth(a), r = truth(b); a = l === true ? a : l === false ? b : r === true ? true : UNKNOWN; }
      return a;
    };
    const v = or();
    if (at < tokens.length) throw new Error('left over');
    return truth(v);
  } catch {
    return null;
  }
};
