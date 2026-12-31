// Watches one repository on GitHub, with the token of someone who is signed in and an admin of it.
import { config } from './config.ts';
import type { Pull, Repo, Run, RunLog, RunState, StepLog, StepState } from '../shared/types.ts';
import { targetInput } from '../shared/order.ts';
import { words, type Words } from '../shared/text.ts';
import { gh, ghLog, GitHubError } from './github.ts';
import { readable, stepState } from './log.ts';
import { judge, type Review } from './pulls.ts';
import type { Session } from './session.ts';
import { store, type SavedRepo } from './store.ts';
import { ciProgress, deployProgress, parseWorkflow, stationsOf, type JobStep, type Workflow } from './workflow.ts';

interface ApiPull { number: number; title: string; html_url: string; draft?: boolean; updated_at: string; user: { login: string } | null; head: { ref: string; sha: string }; base: { ref: string } }
interface ApiRun { id: number; name: string | null; display_title: string; path: string; event: string; status: string; conclusion: string | null; head_branch: string | null; head_sha: string; html_url: string; run_attempt?: number; updated_at: string; run_started_at?: string; created_at: string; actor: { login: string } | null; triggering_actor?: { login: string } | null }
interface ApiJobs { jobs: { status: string; steps?: JobStep[] }[] }

const MIN = 60_000, WEEK = 7 * 24 * 60 * MIN, RECENT = 10 * MIN, SHELF = 4;
const active = (s: RunState) => s === 'queued' || s === 'waiting' || s === 'running';
const stateOf = (r: Pick<ApiRun, 'status' | 'conclusion'>): RunState =>
  r.status === 'completed' ? (r.conclusion === 'success' || r.conclusion === 'neutral' || r.conclusion === 'skipped' ? 'ok' : r.conclusion === 'cancelled' ? 'cancelled' : 'bad')
    : r.status === 'in_progress' ? 'running' : r.status === 'waiting' || r.status === 'action_required' ? 'waiting' : 'queued';
const worst = (all: RunState[]): RunState => (['bad', 'cancelled', 'running', 'waiting', 'queued'] as const).find((s) => all.includes(s)) ?? 'ok';
const merge = (all: StepState[][]): StepState[] => [0, 1, 2, 3].map((k) => (['bad', 'run', 'wait', 'ok', 'skip'] as const).find((s) => all.some((a) => a[k] === s)) ?? 'none');

export type Say = (repo: SavedRepo, text: Words, bad?: boolean, at?: string) => void;

export class Watch {
  saved: SavedRepo;
  view: Repo;
  /** When to look again, in milliseconds. */
  due = 0;
  busy = false;
  /** GitHub did not accept the token of the last look. */
  refused = false;
  runs: ApiRun[] = [];
  private say: Say;
  private files = new Map<string, { wf: Workflow | null; id: number }>();
  private filesAt = 0;
  private reviews = new Map<number, { at: string; list: Review[] }>();
  private jobs = new Map<number, { at: string; steps: JobStep[] }>();
  private heads = new Map<string, number>();
  private branch = '';

  constructor(saved: SavedRepo, say: Say) {
    this.saved = saved; this.say = say;
    this.view = { id: saved.id, name: saved.full.split('/')[1]!, full: saved.full, slot: saved.slot, ready: false, canDeploy: false, pulls: [], runs: [], issues: [], error: '' };
  }
  get path() { return `/repos/${this.saved.full}`; }
  poke(ms = 0) { this.due = Math.min(this.due, Date.now() + ms); }

  /** Reads everything once. Returns whether anything visible changed. */
  async look(s: Session): Promise<boolean> {
    const before = JSON.stringify(this.view);
    try {
      await this.readFiles(s);
      const [pulls, { workflow_runs }, issues] = await Promise.all([
        gh<ApiPull[]>(s, `${this.path}/pulls?state=open&per_page=50`),
        gh<{ workflow_runs: ApiRun[] }>(s, `${this.path}/actions/runs?per_page=50`),
        gh<{ number: number; pull_request?: unknown }[]>(s, `${this.path}/issues?state=open&sort=created&direction=desc&per_page=20`).catch((e: unknown) => { if (e instanceof GitHubError && e.status === 410) return []; throw e; }), // 410: issues are turned off
      ]);
      this.runs = workflow_runs;
      const open = pulls.filter((p) => !p.draft);
      await Promise.all([
        ...open.map(async (p) => { if (this.reviews.get(p.number)?.at !== p.updated_at) this.reviews.set(p.number, { at: p.updated_at, list: await gh<Review[]>(s, `${this.path}/pulls/${p.number}/reviews?per_page=100`) }); }),
        ...this.wanted(open).map(async (r) => { if (this.jobs.get(r.id)?.at === r.updated_at && r.status === 'completed') return; const got = await gh<ApiJobs>(s, `${this.path}/actions/runs/${r.id}/jobs?per_page=50`); this.jobs.set(r.id, { at: r.updated_at, steps: got.jobs.flatMap((j) => j.steps ?? []) }); }),
      ]);
      const old = this.view, next: Repo = { ...old, ready: true, error: '', canDeploy: [...this.files.values()].some((f) => f.wf?.dispatch), runs: this.shownRuns(open), pulls: [], issues: issues.filter((i) => !i.pull_request).map((i) => i.number) };
      next.pulls = open.map((p) => this.pull(p, next.runs)).sort((a, b) => a.n - b.n);
      for (const k of this.reviews.keys()) if (!open.some((p) => p.number === k)) this.reviews.delete(k);
      for (const k of this.jobs.keys()) if (!workflow_runs.some((r) => r.id === k)) this.jobs.delete(k);
      if (old.ready) await this.tell(s, old, next); else this.recall(next);
      this.view = next; this.refused = false;
    } catch (e) {
      const limited = e instanceof GitHubError && (e.status === 403 || e.status === 429);
      const why = e instanceof GitHubError ? (e.status === 404 ? words('Repository not found', '저장소를 찾을 수 없음') : limited ? words('GitHub rate limit reached', 'GitHub 요청 한도에 걸림') : words(`GitHub error ${e.status}`, `GitHub 오류 ${e.status}`)) : words('Cannot reach GitHub', 'GitHub에 연결할 수 없음');
      this.refused = e instanceof GitHubError && e.status === 401;
      this.view = { ...this.view, error: why };
      this.due = Date.now() + (limited ? 5 * MIN : 30_000);
      return before !== JSON.stringify(this.view);
    }
    const hot = this.view.runs.some((r) => active(r.state)) || this.view.pulls.some((p) => p.status === 'ci');
    this.due = Date.now() + (config.demo ? 1500 : hot ? 4000 : 12_000);
    return before !== JSON.stringify(this.view);
  }

  private async readFiles(s: Session) {
    if (Date.now() - this.filesAt < 5 * MIN) return;
    const [{ workflows }, about] = await Promise.all([
      gh<{ workflows: { id: number; path: string; state: string }[] }>(s, `${this.path}/actions/workflows?per_page=100`),
      gh<{ full_name: string; default_branch: string }>(s, this.path),
    ]);
    this.branch = about.default_branch;
    const list = workflows.filter((w) => w.state === 'active' && w.path.startsWith('.github/'));
    const read = await Promise.all(list.map(async (w) => [w.path, { id: w.id, wf: await this.file(s, w.path, about.default_branch) }] as const));
    this.files = new Map(read); this.filesAt = Date.now();
  }
  private async file(s: Session, path: string, ref: string) {
    try { return parseWorkflow(await gh<string>(s, `${this.path}/contents/${path}?ref=${encodeURIComponent(ref)}`, { raw: true }), path); } catch (e) { if (e instanceof GitHubError && e.status === 404) return null; throw e; }
  }
  /** The workflows a person can start by hand, as they stand on one branch or tag. Deploys come first. */
  async forms(s: Session, ref = this.branch) {
    await this.readFiles(s);
    const all = await Promise.all([...this.files].map(async ([path, f]) => ({ id: f.id, wf: await this.file(s, path, ref || this.branch) })));
    const ready = all.flatMap(({ id, wf }) => (wf?.dispatch ? [{ id, wf }] : []));
    const deploys = ready.filter((x) => x.wf.deploy);
    return { ref: ref || this.branch, workflows: (deploys.length ? deploys : ready).map(({ id, wf }) => ({ id, name: wf.name, inputs: wf.inputs, stations: stationsOf(wf) })) };
  }

  private wfOf(r: ApiRun) { return this.files.get(r.path.split('@')[0]!)?.wf ?? undefined; }
  private isDeploy(r: ApiRun) { const wf = this.wfOf(r); return wf ? wf.deploy : /deploy|release|배포/i.test(`${r.name} ${r.path}`); }
  private isCi(r: ApiRun) { return !this.isDeploy(r) && ['push', 'pull_request', 'pull_request_target', 'merge_group'].includes(r.event) && r.path.startsWith('.github/'); }
  private fresh(r: ApiRun, ms = RECENT) { return Date.now() - Date.parse(r.updated_at) < ms; }
  private deploys() {
    const all = this.runs.filter((r) => this.isDeploy(r) && r.conclusion !== 'skipped'), good = all.filter((r) => stateOf(r) === 'ok').slice(0, SHELF);
    return all.filter((r, i) => active(stateOf(r)) || this.fresh(r) || good.includes(r) || (i === 0 && this.fresh(r, WEEK)));
  }
  /** CI runs worth showing: those of open pull requests, and the newest push. */
  private tests(open: ApiPull[]) {
    const all = this.runs.filter((r) => this.isCi(r)), push = all.find((r) => r.event === 'push' && !open.some((p) => p.head.sha === r.head_sha));
    return all.filter((r) => open.some((p) => p.head.sha === r.head_sha) || (r.event === 'push' && (active(stateOf(r)) || this.fresh(r))) || (push && r.head_sha === push.head_sha && this.fresh(r, WEEK)));
  }
  private wanted(open: ApiPull[]) { return [...this.deploys(), ...this.tests(open)]; }

  private shownRuns(open: ApiPull[]): Run[] {
    const steps = (r: ApiRun) => this.jobs.get(r.id)?.steps ?? [];
    const base = (r: ApiRun) => ({ attempt: r.run_attempt ?? 1, state: stateOf(r), ref: r.head_branch ?? '', url: r.html_url, actor: (r.triggering_actor ?? r.actor)?.login ?? '', at: r.updated_at });
    const out = this.deploys().map((r): Run => {
      const wf = this.wfOf(r), sent = store.order(r.id), done = deployProgress(wf, steps(r)), options = wf ? targetInput({ id: 0, name: wf.name, inputs: wf.inputs, stations: [] })?.options ?? [] : [];
      const target = sent?.target || options.find((o) => new RegExp(`(^|[^a-z0-9])${o.replace(/[^\w가-힣]/g, '\\$&')}([^a-z0-9]|$)`, 'i').test(r.display_title)) || '';
      return { ...base(r), key: `deploy:${r.id}`, kind: 'deploy', target, linkOnly: done[3] === 'skip' || (done[3] === 'wait' && !!sent?.linkOnly), steps: done, pr: null };
    });
    const groups = Map.groupBy(this.tests(open), (r) => r.head_sha);
    for (const [sha, list] of groups) out.push({ ...base(list[0]!), attempt: Math.max(...list.map((r) => r.run_attempt ?? 1)), key: `ci:${sha}`, kind: 'ci', state: worst(list.map(stateOf)), target: '', linkOnly: false, steps: merge(list.map((r) => ciProgress(steps(r)))), pr: open.find((p) => p.head.sha === sha)?.number ?? null });
    return out;
  }
  private pull(p: ApiPull, runs: Run[]): Pull {
    const run = runs.find((r) => r.key === `ci:${p.head.sha}`), hasCi = !!run || [...this.files.values()].some((f) => f.wf?.ci && f.wf.onPull);
    if (!this.heads.has(p.head.sha)) this.heads.set(p.head.sha, this.view.ready ? Date.now() : 0);
    // GitHub needs a moment to start CI on a new commit. Path filters may also mean it never starts.
    const soon = !run && hasCi && Date.now() - this.heads.get(p.head.sha)! < MIN;
    const j = judge(p.head.sha, p.user?.login ?? '', this.reviews.get(p.number)?.list ?? [], run?.state ?? (soon ? 'queued' : null));
    return { n: p.number, title: p.title, from: p.head.ref, base: p.base.ref, url: p.html_url, hasCi, ...j };
  }

  // ---- the work log
  private recall(v: Repo) {
    v.runs.filter((r) => !active(r.state) && !(r.kind === 'ci' && r.pr)).sort((a, b) => a.at.localeCompare(b.at)).slice(-2).forEach((r) => this.say(this.saved, this.ended(r), r.state !== 'ok', r.at));
  }
  private ended(r: Run): Words {
    const [en, ko] = r.state === 'ok' ? ['finished', '완료'] : r.state === 'cancelled' ? ['cancelled', '취소'] : ['failed', '실패'];
    if (r.kind === 'deploy') { const to = r.target ? `${r.target} ` : ''; return words(to ? `${to}deploy ${en}` : `Deploy ${en}`, `${to}배포 ${ko}`); }
    const of = r.pr ? `#${r.pr} ` : r.ref ? `${r.ref} ` : '';
    return words(`${of}${of ? 'tests' : 'Tests'} ${r.state === 'ok' ? 'passed' : en}`, `${of}테스트 ${r.state === 'ok' ? '통과' : ko}`);
  }
  private async tell(s: Session, a: Repo, b: Repo) {
    const say = (t: Words, bad = false) => this.say(this.saved, t, bad);
    for (const p of b.pulls) {
      const old = a.pulls.find((x) => x.n === p.n);
      if (!old) say(words(`#${p.n} opened`, `#${p.n} 열림`));
      else if (old.status !== p.status) { if (p.status === 'fix') say(words(`#${p.n} changes requested`, `#${p.n} 변경 요청`)); if (p.status === 'merge') say(words(`#${p.n} approved`, `#${p.n} 승인`)); }
      if (old && old.round < p.round) say(words(`#${p.n} new commits`, `#${p.n} 수정 커밋`));
    }
    for (const p of a.pulls) if (!b.pulls.some((x) => x.n === p.n)) {
      const now = await gh<{ merged_at: string | null; draft?: boolean }>(s, `${this.path}/pulls/${p.n}`).catch(() => null);
      say(words(`#${p.n} ${now?.merged_at ? 'merged' : now?.draft ? 'back to draft' : 'closed'}`, `#${p.n} ${now?.merged_at ? '머지' : now?.draft ? '초안으로 바뀜' : '닫힘'}`));
    }
    for (const r of b.runs) {
      const old = a.runs.find((x) => x.key === r.key), again = !!old && old.attempt < r.attempt;
      if (!old || again) {
        if (again) say(r.kind === 'deploy' ? words('Deploy rerun', '배포 다시 실행') : words('Tests rerun', '테스트 다시 실행'));
        else if (r.kind === 'deploy') say(r.target ? words(`${r.target} deploy started`, `${r.target} 배포 시작`) : words('Deploy started', '배포 시작'));
        else if (!r.pr) say(words(`Push to ${r.ref}`, `${r.ref}에 푸시`));
      }
      if (!active(r.state) && (!old || again || active(old.state))) say(this.ended(r), r.state !== 'ok');
    }
    for (const n of b.issues) if (n > Math.max(0, ...a.issues) && !a.issues.includes(n)) say(words(`Issue #${n} received`, `이슈 #${n} 접수`));
  }

  // ---- the log of one run. GitHub hands out what a step wrote once that step has ended, also while the run goes on.
  async log(s: Session, run: string): Promise<RunLog> {
    const r = await gh<ApiRun>(s, `${this.path}/actions/runs/${run}`); // first the run, then its jobs: a finished run then never shows unfinished steps
    const { jobs } = await gh<{ jobs: { id: number; name: string; steps?: { number: number; name: string; status: string; conclusion: string | null; started_at?: string | null; completed_at?: string | null }[] }[] }>(s, `${this.path}/actions/runs/${run}/jobs?per_page=100`);
    return { state: stateOf(r), url: r.html_url, now: new Date().toISOString(), jobs: jobs.map((j) => ({ id: j.id, name: j.name, steps: (j.steps ?? []).map((x) => ({ n: x.number, name: x.name, state: stepState(x), from: x.started_at ?? null, to: x.completed_at ?? null })) })) };
  }
  async stepLog(s: Session, job: number, step: number): Promise<StepLog | null> {
    const got = await ghLog(s, `${this.path}/actions/jobs/${job}/steps/${step}/logs`);
    return got && readable(got.text, got.cut);
  }

  /** GitHub run ids behind something the page calls failed. */
  failedRuns(key: string): number[] {
    const [kind, id] = key.split(':');
    return this.runs.filter((r) => (kind === 'deploy' ? String(r.id) === id : this.isCi(r) && r.head_sha === id) && ['bad', 'cancelled'].includes(stateOf(r))).map((r) => r.id);
  }
}
