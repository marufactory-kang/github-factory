// Turns a workflow file into what the factory shows: is it a deploy or CI, what does the form ask, which station does each step belong to.
import { parse } from 'yaml';
import type { OrderInput, OrderStation, StepState } from '../shared/types.ts';

interface Step { name: string; hint: string; when: string }
export interface Workflow {
  name: string;
  dispatch: boolean;
  deploy: boolean;
  ci: boolean;
  onPull: boolean;
  inputs: OrderInput[];
  steps: Step[];
}

const text = (v: unknown) => (v === undefined || v === null ? '' : String(v));
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** Station of the line a deploy step belongs to, or null when nothing tells. */
export const stationOf = (s: string): number | null => {
  if (/checkout|\bclone\b|체크아웃/i.test(s)) return 0;
  if (/symlink|\blink|\bln -|latest|링크/i.test(s.replace(/\S*@latest|\w+-latest/gi, ''))) return 4;
  if (/artifact|archive|\bzip\b|\btar\b|아티팩트|압축/i.test(s)) return 2;
  if (/deploy|upload|rsync|\bscp\b|\bssh\b|\bs3\b|\bsftp\b|publish|배포|업로드/i.test(s)) return 3;
  if (/build|install|set ?up|compile|bundle|cache|\bnpm\b|pnpm|yarn|node|test|lint|빌드|설치|준비/i.test(s)) return 1;
  return null;
};
/** Lamp of the signal tower a CI step belongs to. */
export const lampOf = (s: string): number => {
  if (/checkout|체크아웃/i.test(s)) return 0;
  if (/install|npm ci|pnpm i\b|yarn$|dependenc|의존성|설치/i.test(s)) return 2;
  if (/set ?up|cache|corepack|준비/i.test(s)) return 1;
  return 3;
};

export const parseWorkflow = (source: string, path: string): Workflow | null => {
  let doc: Record<string, unknown>;
  try { doc = rec(parse(source)); } catch { return null; }
  const on = doc.on, events = typeof on === 'string' ? [on] : Array.isArray(on) ? on.map(text) : Object.keys(rec(on));
  const raw = rec(rec(rec(on).workflow_dispatch).inputs);
  const inputs = Object.entries(raw).map(([key, v]): OrderInput => {
    const i = rec(v), type = i.type === 'choice' ? 'choice' : i.type === 'boolean' ? 'boolean' : 'text';
    const options = Array.isArray(i.options) ? i.options.map(text) : [];
    return { key, label: text(i.description) || key, type, options, required: i.required === true, def: type === 'boolean' ? String(text(i.default) === 'true') : text(i.default) || (type === 'choice' ? options[0] ?? '' : '') };
  });
  const steps = Object.values(rec(doc.jobs)).flatMap((j): Step[] => {
    const job = rec(j), outer = text(job.if);
    return (Array.isArray(job.steps) ? job.steps : []).map((s) => {
      const step = rec(s), uses = text(step.uses), run = text(step.run), own = text(step.if), inner = (e: string) => e.trim().replace(/^\$\{\{([^}]*)\}\}$/, '$1');
      // The jobs API names a step without a name after its first line.
      const name = text(step.name) || `Run ${uses || run.trim().split('\n')[0]}`;
      return { name, hint: text(step.name) ? name : `${name}\n${run}`, when: outer && own ? `(${inner(outer)}) && (${inner(own)})` : outer || own };
    });
  });
  const name = text(doc.name) || path.split('/').pop()!, dispatch = events.includes('workflow_dispatch');
  const deploy = /deploy|release|배포/i.test(`${name} ${path}`) || (dispatch && steps.some((s) => stationOf(s.hint) === 3));
  return { name, dispatch, deploy, ci: !deploy && events.some((e) => e === 'push' || e.startsWith('pull_request')), onPull: events.some((e) => e.startsWith('pull_request')), inputs, steps };
};

/** Steps that nothing tells apart belong to the station before them. A file without any known step is one upload. */
const place = (hints: string[]): number[] => {
  let last = -1;
  const found = hints.map((h) => (last = stationOf(h) ?? last));
  return found.every((k) => k < 0) ? found.map(() => 3) : found.map((k) => Math.max(0, k));
};
export const stationsOf = (wf: Workflow): OrderStation[] => {
  const at = place(wf.steps.map((s) => s.hint));
  return [0, 1, 2, 3, 4].flatMap((k) => { const when = wf.steps.filter((_, i) => at[i] === k).map((s) => s.when); return when.length ? [{ k, when }] : []; });
};

export interface JobStep { name: string; status: string; conclusion: string | null }
const HOUSEKEEPING = /^(set up job|complete job|post |initialize containers|stop containers|pre )/i;
const stateOf = (s: JobStep): StepState => (s.status === 'in_progress' ? 'run' : s.status !== 'completed' ? 'wait' : s.conclusion === 'skipped' ? 'skip' : s.conclusion === 'success' || s.conclusion === 'neutral' ? 'ok' : 'bad');
const fold = (all: StepState[]): StepState => {
  if (!all.length) return 'none';
  if (all.includes('bad')) return 'bad';
  if (all.every((s) => s === 'wait')) return 'wait';
  if (all.includes('run') || all.includes('wait')) return 'run';
  return all.every((s) => s === 'skip') ? 'skip' : 'ok';
};
/** Progress of a run as station states. Before GitHub lists the steps, the file tells which stations will come. */
export const deployProgress = (wf: Workflow | undefined, steps: JobStep[]): StepState[] => {
  const real = steps.filter((s) => !HOUSEKEEPING.test(s.name));
  if (!real.length) { const has = wf ? stationsOf(wf).map((s) => s.k) : [0, 3]; return [0, 1, 2, 3, 4].map((k) => (has.includes(k) ? 'wait' : 'none')); }
  const at = place(real.map((s) => wf?.steps.find((w) => w.name === s.name)?.hint ?? s.name));
  return [0, 1, 2, 3, 4].map((k) => fold(real.filter((_, i) => at[i] === k).map(stateOf)));
};
export const ciProgress = (steps: JobStep[]): StepState[] => {
  const real = steps.filter((s) => !HOUSEKEEPING.test(s.name));
  return [0, 1, 2, 3].map((k) => fold(real.filter((s) => lampOf(s.name) === k).map(stateOf)));
};
