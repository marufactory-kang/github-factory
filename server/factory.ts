// Everyone who has the page open, the repositories being watched, and what each person may see of them.
import type { IssueDraft, LogLine, OrderForm, Person, RunLog, Snapshot, StepLog } from '../shared/types.ts';
import { isEmptyPlan, isLinkOnly, planOf, targetOf } from '../shared/order.ts';
import { words, type Text, type Words } from '../shared/text.ts';
import { config } from './config.ts';
import { forget, gh, GitHubError } from './github.ts';
import { JiraError, readCard } from './jira.ts';
import { endSession, isLive, type Session } from './session.ts';
import { MAX_REPOS, store } from './store.ts';
import { Watch } from './watch.ts';

interface Line { send: (s: Snapshot) => void; end: () => void }
interface Guest { session: Session; seat: number; say: Text; /** Repositories this person is an admin of, and when GitHub last said so. */ admin: Map<number, number>; checkedAt: number; /** Each open page with the session it was opened with. */ lines: Map<Line, Session>; leaving?: NodeJS.Timeout }
const SEATS = 4, RECHECK = 5 * 60_000, TRUST = 30 * 60_000;
export class Refusal extends Error {
  status: number;
  words: Words;
  constructor(status: number, said: Words) { super(said.en); this.status = status; this.words = said; }
}
const refused = (e: unknown, known: Record<number, Words>): never => {
  if (e instanceof GitHubError) throw new Refusal(e.status === 401 ? 401 : 400, known[e.status] ?? words(`GitHub refused the request. ${e.message}`, `GitHub가 요청을 거절했습니다. ${e.message}`));
  throw e;
};

const guests = new Map<string, Guest>();
const log: (LogLine & { repo: number | null })[] = [];
let lineId = 0;
const write = (name: string, text: Words, repo: number | null, bad = false, at = new Date().toISOString()) => {
  log.push({ id: ++lineId, at, name, text, bad, repo });
  log.sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id);
  log.length = Math.min(log.length, 200);
};
const watches = new Map<number, Watch>();
const watch = (id: number) => {
  let w = watches.get(id);
  if (!w) {
    // A look that was under way when the repository was removed has nothing left to report.
    const made = new Watch(store.repos().find((r) => r.id === id)!, (repo, text, bad, at) => { if (watches.get(id) === made) write(repo.full.split('/')[1]!, text, repo.id, bad, at); });
    w = made; watches.set(id, w);
  }
  return w;
};

const people = (): Person[] => [...guests].map(([login, g]) => ({ login, seat: g.seat, say: g.say }));
const snapshot = (login: string, g: Guest): Snapshot => ({
  me: login, demo: config.demo, jira: !!config.jira,
  // What someone does in a repository the reader cannot see stays hidden; only their presence shows.
  people: people().map((p) => ({ ...p, say: p.login === login || sharedSay(p.login, g) ? p.say : '' })),
  repos: store.repos().filter((r) => g.admin.has(r.id)).map((r) => watch(r.id).view),
  log: log.filter((l) => l.repo === null || g.admin.has(l.repo)).slice(0, 12).map(({ repo: _, ...l }) => l),
});
const saidAbout = new Map<string, number>();
const sharedSay = (login: string, g: Guest) => { const id = saidAbout.get(login); return id !== undefined && g.admin.has(id); };

let queued = false;
const broadcast = () => {
  if (queued) return;
  queued = true;
  setImmediate(() => { queued = false; for (const [login, g] of guests) { const s = snapshot(login, g); for (const l of g.lines.keys()) l.send(s); } });
};
const note = (login: string, repo: number, text: Words) => {
  const g = guests.get(login);
  if (!g) return;
  g.say = text; saidAbout.set(login, repo); broadcast();
  setTimeout(() => { if (g.say === text) { g.say = ''; broadcast(); } }, 3500).unref();
};

const isAdmin = async (s: Session, full: string) => {
  try { const r = await gh<{ id: number; full_name: string; permissions?: { admin?: boolean } }>(s, `/repos/${full}`); return { id: r.id, full: r.full_name, admin: r.permissions?.admin === true }; } catch (e) {
    if (e instanceof GitHubError && [403, 404, 451].includes(e.status)) return null;
    throw e;
  }
};
/** Issues that came from a card: its number stands in the title, or in the line this page puts under the text. */
interface ApiIssue { number: number; title: string; body: string | null; html_url: string; pull_request?: unknown }
const madeFrom = async (s: Session, full: string, key: string) => {
  const own = new RegExp(`(?<![\\w-])${key}(?![\\w-])`, 'i'), below = `Jira: [${key}](`;
  // The search knows old issues but takes a while to learn of new ones; the list has those.
  const [recent, found] = await Promise.all([
    gh<ApiIssue[]>(s, `/repos/${full}/issues?state=all&sort=created&direction=desc&per_page=50`),
    gh<{ items: ApiIssue[] }>(s, `/search/issues?per_page=20&q=${encodeURIComponent(`repo:${full} is:issue "${key}"`)}`).then((r) => r.items, () => []),
  ]);
  const all = new Map([...found, ...recent].filter((i) => !i.pull_request && (own.test(i.title) || i.body?.includes(below))).map((i) => [i.number, { n: i.number, url: i.html_url }]));
  return [...all.values()].sort((a, b) => b.n - a.n);
};
const NO_ISSUES = words('Issues are turned off for this repository on GitHub.', 'GitHub에서 이 저장소의 이슈 기능이 꺼져 있습니다.');
const recheck = async (login: string, g: Guest) => {
  g.checkedAt = Date.now();
  const asked = g.session;
  let refusedToken = false;
  await Promise.all(store.repos().map(async (r) => {
    const got = await isAdmin(g.session, r.full).catch((e: unknown) => { if (e instanceof GitHubError && e.status === 401) refusedToken = true; return undefined; });
    if (got === undefined) { if (Date.now() - (g.admin.get(r.id) ?? 0) > TRUST) g.admin.delete(r.id); return; } // no answer: keep what was known, for a while
    if (got?.admin && got.id === r.id) { g.admin.set(r.id, Date.now()); store.rename(r.id, got.full); } else g.admin.delete(r.id);
  }));
  // GitHub no longer accepts the token: it was revoked or has run out. A newer sign-in may have replaced it meanwhile.
  if (refusedToken && g.session.token === asked.token) { endSession(asked); g.admin.clear(); if (guests.get(login) === g) factory.leave(login); }
};

/** A page stays open for days, a session does not: closes the pages whose session has ended. */
const sweep = (login: string, g: Guest) => {
  for (const [line, s] of g.lines) if (!isLive(s)) { g.lines.delete(line); line.end(); }
  if (isLive(g.session)) return;
  const other = [...g.lines.values()][0]; // signed in elsewhere as well
  if (other) { g.session = other; g.checkedAt = 0; } else if (guests.get(login) === g) factory.leave(login);
};

export const factory = {
  /** Someone opened the page. Returns what to call when they close it. */
  async join(session: Session, line: Line): Promise<() => void> {
    const login = session.login;
    let g = guests.get(login);
    if (g) { clearTimeout(g.leaving); g.leaving = undefined; if (g.session.token !== session.token) g.checkedAt = 0; g.session = session; } else {
      const seat = Array.from({ length: SEATS }, (_, i) => i).find((i) => ![...guests.values()].some((x) => x.seat === i)) ?? -1;
      g = { session, seat, say: '', admin: new Map(), checkedAt: 0, lines: new Map() };
      guests.set(login, g); write(login, words('arrived', '접속'), null);
    }
    const guest = g;
    guest.lines.set(line, session);
    if (Date.now() - guest.checkedAt > 10_000) await recheck(login, guest);
    sweep(login, guest); // GitHub may have taken a while to answer
    for (const r of store.repos()) if (guest.admin.has(r.id)) watch(r.id).poke();
    broadcast();
    return () => {
      guest.lines.delete(line);
      // A reload closes the page for a moment. That is not leaving.
      if (!guest.lines.size && guests.get(login) === guest) guest.leaving = setTimeout(() => this.leave(login), 4000);
    };
  },
  leave(login: string) {
    const g = guests.get(login);
    if (!g) return;
    clearTimeout(g.leaving); guests.delete(login);
    const open = [...g.lines.keys()];
    g.lines.clear(); // each line is ended once, also when someone still holds on to this guest
    for (const l of open) l.end();
    forget(login); write(login, words('left', '나감'), null); broadcast();
  },
  renew(session: Session) {
    const g = guests.get(session.login);
    if (!g) return;
    g.session = session; g.lines.forEach((s, line) => { if (s.id === session.id) g.lines.set(line, session); });
  },
  /** Ends this session at once, on every page opened with it. Returns the tokens it held, to be revoked. */
  signOut(s: Session): Session[] {
    const g = guests.get(s.login), held = [s, ...(g ? [g.session, ...g.lines.values()] : [])].filter((x) => x.id === s.id);
    endSession(s);
    if (g) sweep(s.login, g);
    return [...new Map(held.map((x) => [x.token, x])).values()];
  },

  async register(s: Session, name: string) {
    const full = name.trim().replace(/^https:\/\/github\.com\//, '').replace(/(\.git)?\/?$/, '');
    if (!/^[\w.-]+\/[\w.-]+$/.test(full)) throw new Refusal(400, words('Enter it as owner/repo.', 'owner/repo 형식으로 입력해 주세요.'));
    const got = await isAdmin(s, full).catch((e: unknown) => refused(e, {}));
    if (!got) throw new Refusal(400, words('Repository not found. Check the name and your access to it.', '저장소를 찾을 수 없습니다. 이름과 접근 권한을 확인해 주세요.'));
    if (!got.admin) throw new Refusal(403, words('You can only add repositories you are an admin of.', '내가 admin인 저장소만 등록할 수 있습니다.'));
    if (!store.repos().some((r) => r.id === got.id)) {
      if (store.repos().length >= MAX_REPOS) throw new Refusal(400, words(`You can add up to ${MAX_REPOS} repositories.`, `저장소는 ${MAX_REPOS}개까지 등록할 수 있습니다.`));
      store.addRepo(got.id, got.full); write(got.full.split('/')[1]!, words('robot assigned', '담당자 배치'), got.id);
    }
    await Promise.all([...guests].map(([login, g]) => recheck(login, g)));
    watch(got.id).poke(); broadcast();
    return { id: got.id };
  },
  /** Takes a repository out for everyone. Nothing changes on GitHub. */
  async remove(s: Session, id: number) {
    const { saved } = await this.allowed(s, id);
    store.removeRepo(id); watches.delete(id);
    for (let i = log.length - 1; i >= 0; i--) if (log[i]!.repo === id) log.splice(i, 1);
    write(saved.full.split('/')[1]!, words(`removed (${s.login})`, `등록 해제 (${s.login})`), id);
    broadcast();
  },
  /** Permission is asked anew for everything that changes something. */
  async allowed(s: Session, id: number) {
    const repo = store.repos().find((r) => r.id === id), got = repo && (await isAdmin(s, repo.full).catch((e: unknown) => refused(e, {})));
    if (!got?.admin || got.id !== id || !store.repos().includes(repo!)) throw new Refusal(404, words('You do not have access to this repository.', '이 저장소를 볼 권한이 없습니다.'));
    return watch(id);
  },
  async form(s: Session, id: number, ref?: string): Promise<OrderForm> {
    const w = await this.allowed(s, id);
    try {
      const [f, branches, tags] = await Promise.all([w.forms(s, ref), gh<{ name: string }[]>(s, `${w.path}/branches?per_page=100`), gh<{ name: string }[]>(s, `${w.path}/tags?per_page=100`)]);
      return { ...f, branches: branches.map((b) => b.name), tags: tags.map((t) => t.name) };
    } catch (e) { return refused(e, {}); }
  },
  async deploy(s: Session, id: number, order: { workflow: number; ref: string; values: Record<string, string> }): Promise<{ key: string }> {
    const w = await this.allowed(s, id), form = await this.form(s, id, order.ref), wf = form.workflows.find((x) => x.id === order.workflow);
    if (!wf) throw new Refusal(400, words('This branch has no workflow that can be started by hand.', '이 브랜치에는 직접 실행할 수 있는 워크플로가 없습니다.'));
    const values: Record<string, string> = {};
    for (const i of wf.inputs) {
      const v = order.values[i.key] ?? i.def;
      if (i.type === 'choice' && !i.options.includes(v)) throw new Refusal(400, words(`Choose ${i.label} again.`, `${i.label} 값을 다시 골라 주세요.`));
      if (i.type === 'boolean' && v !== 'true' && v !== 'false') throw new Refusal(400, words(`Choose ${i.label} again.`, `${i.label} 값을 다시 골라 주세요.`));
      if (i.required && !v) throw new Refusal(400, words(`Fill in ${i.label}.`, `${i.label} 값을 입력해 주세요.`));
      values[i.key] = v;
    }
    const plan = planOf(wf, values, form), target = targetOf(wf, values);
    if (isEmptyPlan(plan)) throw new Refusal(400, words('There is nothing to deploy. Turn on at least one option.', '배포할 내용이 없습니다. 항목을 하나 이상 켜 주세요.'));
    const got = await gh<{ workflow_run_id?: number } | null>(s, `${w.path}/actions/workflows/${wf.id}/dispatches`, { method: 'POST', body: { ref: order.ref, inputs: values } })
      .catch((e: unknown) => refused(e, { 403: words('GitHub refused to start it. Check your access to the repository and whether the organization allows this OAuth app.', 'GitHub가 실행을 거절했습니다. 저장소 권한이나 조직의 OAuth 앱 허용 설정을 확인해 주세요.') }));
    if (got?.workflow_run_id) store.addOrder({ run: got.workflow_run_id, target, linkOnly: isLinkOnly(plan) });
    note(s.login, id, target ? words(`${target} deploy requested`, `${target} 배포 요청`) : words('Deploy requested', '배포 요청'));
    [500, 2500, 5000].forEach((ms) => setTimeout(() => w.poke(), ms).unref());
    return { key: got?.workflow_run_id ? `deploy:${got.workflow_run_id}` : '' };
  },
  /** How far a deploy is, step by step. */
  async runLog(s: Session, id: number, key: string): Promise<RunLog> {
    const w = await this.allowed(s, id), run = /^deploy:(\d{1,20})$/.exec(key)?.[1];
    if (!run) throw new Refusal(400, words('There is no log for this.', '로그가 없는 항목입니다.'));
    return w.log(s, run).catch((e: unknown) => refused(e, { 404: words('This deploy is no longer on GitHub.', 'GitHub에 이 배포가 없습니다.') }));
  },
  /** What one step wrote, or null when GitHub has nothing for it (yet). */
  async stepLog(s: Session, id: number, job: number, step: number): Promise<{ log: StepLog | null }> {
    const w = await this.allowed(s, id);
    if (!Number.isSafeInteger(job) || !Number.isSafeInteger(step) || job < 1 || step < 1) throw new Refusal(400, words('There is no log for this.', '로그가 없는 항목입니다.'));
    return { log: await w.stepLog(s, job, step).catch((e: unknown) => refused(e, {})) };
  },
  async rerun(s: Session, id: number, key: string) {
    const w = await this.allowed(s, id), ids = w.failedRuns(key);
    if (!ids.length) throw new Refusal(400, words('There is no failure to rerun. It may have been rerun already.', '다시 실행할 실패가 없습니다. 이미 다시 실행했을 수 있습니다.'));
    for (const run of ids) await gh(s, `${w.path}/actions/runs/${run}/rerun-failed-jobs`, { method: 'POST' }).catch((e: unknown) => refused(e, {}));
    note(s.login, id, words('Rerun requested', '다시 실행 요청'));
    [500, 2500, 5000].forEach((ms) => setTimeout(() => w.poke(), ms).unref());
  },
  /** Reads a Jira card and writes it out as an issue, for the reader to check. Without a card the issue starts empty. */
  async card(s: Session, id: number, typed: string | null): Promise<IssueDraft> {
    const w = await this.allowed(s, id), card = typed === null ? null : await readCard(typed).catch((e: unknown) => { throw e instanceof JiraError ? new Refusal(400, e.words) : e; });
    try {
      const repo = await gh<{ full_name: string; private: boolean; has_issues: boolean }>(s, w.path);
      if (!repo.has_issues) throw new Refusal(400, NO_ISSUES);
      if (!card) return { key: '', title: '', body: '', open: !repo.private, same: [] };
      return { key: card.key, title: `[${card.key}] ${card.summary}`.slice(0, 256), body: `${card.body.slice(0, 60_000)}${card.body ? '\n\n---\n' : ''}Jira: [${card.key}](${card.url})`, open: !repo.private, same: await madeFrom(s, repo.full_name, card.key) };
    } catch (e) { return refused(e, {}); }
  },
  /** Creates the issue as the person who asked. `known` are the issues of this card they were told about. */
  async issue(s: Session, id: number, order: { key: string; title: string; body: string; known: number[] }) {
    const w = await this.allowed(s, id), title = order.title.trim();
    if (order.key && !/^[A-Z][A-Z\d_]*-\d+$/.test(order.key)) throw new Refusal(400, words('Read the card again.', '카드를 다시 불러와 주세요.'));
    if (!title) throw new Refusal(400, words('Enter a title.', '제목을 입력해 주세요.'));
    if (title.length > 256 || order.body.length > 65_536) throw new Refusal(400, words('The text is too long for GitHub. Shorten it.', 'GitHub에 올리기에 너무 깁니다. 내용을 줄여 주세요.'));
    try {
      const other = order.key && (await madeFrom(s, w.path.slice('/repos/'.length), order.key)).find((i) => !order.known.includes(i.n));
      if (other) throw new Refusal(409, words(`Issue #${other.n} was just made from this card. Read the card again to check.`, `이 카드로 만든 이슈가 방금 생겼습니다(#${other.n}). 카드를 다시 불러와 확인해 주세요.`));
      const made = await gh<{ number: number; html_url: string }>(s, `${w.path}/issues`, { method: 'POST', body: { title, body: order.body } });
      note(s.login, id, words(`Issue #${made.number} created`, `이슈 #${made.number} 생성`));
      [300, 2500, 6000].forEach((ms) => setTimeout(() => w.poke(), ms).unref());
      return { n: made.number, url: made.html_url };
    } catch (e) { return refused(e, { 403: words('GitHub refused to create it. Check your access to the repository.', 'GitHub가 이슈 생성을 거절했습니다. 저장소 권한을 확인해 주세요.'), 410: NO_ISSUES }); }
  },
  /** Demo only: look right away instead of waiting for the next round. */
  pokeAll() { watches.forEach((w) => w.poke()); },
};

// ---- the round: one look at a time per repository, borrowed from anyone signed in who is an admin of it
const round = () => {
  for (const [login, g] of guests) sweep(login, g);
  for (const [login, g] of guests) if (Date.now() - g.checkedAt > RECHECK) void recheck(login, g).then(broadcast);
  for (const r of store.repos()) {
    const w = watch(r.id), who = [...guests.values()].find((g) => g.admin.has(r.id));
    if (!who || w.busy || Date.now() < w.due) continue;
    w.busy = true;
    void w.look(who.session).then((changed) => { if (w.refused) who.checkedAt = 0; if (changed) broadcast(); }).finally(() => { w.busy = false; });
  }
};
setInterval(round, 500).unref();
