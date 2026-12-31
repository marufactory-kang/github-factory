// Moves the robots and people. The server says how things stand on GitHub; this walks the floor until the picture agrees.
import { STATIONS, isProd } from '../../shared/order.ts';
import type { Pull, PullStatus, Repo, Run, Snapshot, StepState } from '../../shared/types.ts';
import { AT_WALL, BELT, BESIDE, CI_LAMP, COL, COME, CY, DECK, DESKS, DESK_Y, DOOR, ENTRY, FAR, FIX_BOX, FIX_X, FRONT, GAP, GLASS, HALL, HOME, INNER, IS_X, LANE, MACHINE_LAMP, NEAR, PASS, PR_X, PULL, SPAN, ST, STEPS, ROOMS, STREET, TABLE, TABLES, WAITS, depth, lane, slot } from './world.ts';
import { words, type Text, type Words } from '../../shared/text.ts';
import { ANTIC_MS, DESK_ANTICS, DOCK_ANTICS, type Antic } from './antics.ts';
import type { ParcelLook } from '../scene/Parcel.tsx';
import { TONE } from './world.ts';

type Face = '+x' | '-x' | '+y' | '-y';
export interface Mover { x: number; y: number; z: number; zi: number; ms: number; face: Face; mode: 'idle' | 'stand' | 'walk' | 'carry' | 'work' | 'sit'; antic?: Antic | null }
export interface Box { id: string; repo: number; key: string; x: number; y: number; z: number; zi: number; ms: number; stage: number; fail: boolean; target: string; linkOnly: boolean; latest: boolean; tone: string }
export interface Worker extends Mover {
  id: number; i: number; name: string; tone: readonly [string, string];
  door: number; kind: '' | 'deploy' | 'fail' | 'pr' | 'ci' | 'issue'; task: Text; tool: boolean; paper: boolean;
  /** The CI badge on the name tag. */
  ci: '' | 'run' | 'ok' | 'bad'; chip: string;
  failBox: Box | null; fixSpot: number; pending: number; q: Promise<void>;
  seeded: boolean; known: Map<string, number>; lastIssue: number;
}
export interface Walker extends Mover { login: string; seat: number; inside: boolean; going: boolean; q: Promise<void> }
/** A pull request's sheet as the floor shows it, which may lag behind GitHub. col: its place on the wall board, or -1. */
interface Paper { repo: number; n: number; col: number; st: PullStatus | 'new'; busy: boolean; tone: string }
export type Gate = 'wait' | 'out' | 'check' | 'in' | 'leave' | '';
type Room = 'st' | 'pr' | 'is' | 'fix';

/** Just inside a room, past the end of the line beside it. */
const IN = INNER - 0.05;
const COLUMN: Record<string, number> = { review: 0, fix: 1, merge: 2 };
const CHECKS = [words('CI: checking out', 'CI 체크아웃 중'), words('CI: setting up', 'CI 환경 준비하는 중'), words('Installing packages', '의존성 설치하는 중'), words('Running tests', '테스트 돌리는 중')];
const over = (r?: Run) => !r || r.state === 'ok' || r.state === 'bad' || r.state === 'cancelled';
const quiet = (r: Run) => over(r) && Date.now() - Date.parse(r.at) > 90_000;

export class Factory {
  snap: Snapshot | null = null;
  gate: Gate = 'wait';
  workers: Worker[] = [];
  me: Walker = this.walker('', 0, true);
  others: Walker[] = [];
  boxes: Box[] = [];
  rack: (Box | null)[] = Array(12).fill(null);
  papers: Paper[] = [];
  desks: { on: boolean; mark: '' | 'ok' | 'bad' | 'fix' }[] = [{ on: false, mark: '' }, { on: false, mark: '' }];
  letters = [false, false];
  act = [false, false, false, false, false];
  lamp: (keyof typeof MACHINE_LAMP)[] = ['off', 'off', 'off', 'off', 'off'];
  belt = 0;
  paused = false;
  still = false;
  hush = false; fresh = false;
  selected = 0;
  // the view
  cover = true; close = false; pace = PULL; door = false; moving = false;
  size = { vw: 1092, page: 0, vh: 900, far: 900, head: 166, scale: 1 };

  private hold: Record<Room, boolean[]> = { st: Array(5).fill(false), pr: [false, false], is: [false, false], fix: [false, false] };
  private next = [0, 0];
  private tower: { repo: number; key: string } | null = null;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private epoch = 0; private turn = 0; private boxNo = 0;
  private listeners = new Set<() => void>();
  private stage: HTMLElement | null = null; private ro: ResizeObserver | null = null;
  version = 0;

  // ---- plumbing
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  read = () => this.version;
  up = () => { this.version++; this.listeners.forEach((f) => f()); };
  private later(f: () => void, ms: number) { const id = setTimeout(() => { this.timers.delete(id); f(); }, ms); this.timers.add(id); }
  /** Waits; longer while the picture is paused, and forever once the floor has been set up anew. */
  private sleep(ms: number) {
    const epoch = this.epoch;
    return new Promise<void>((done) => {
      const go = () => { if (epoch !== this.epoch) return; if (this.paused) this.later(go, 150); else done(); };
      this.later(go, ms);
    });
  }
  private async until(f: () => boolean) { while (!f()) await this.sleep(200); }
  private span(dist: number, speed: number) { return this.still ? 0 : (dist / speed) * 1000; }
  repo = (id: number) => this.snap?.repos.find((r) => r.id === id);
  private run = (id: number, key: string) => this.repo(id)?.runs.find((r) => r.key === key);
  private pull = (p: Paper) => this.repo(p.repo)?.pulls.find((x) => x.n === p.n);

  mount() {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)'), onMq = () => { this.still = mq.matches; }, onSize = () => this.measure();
    onMq(); mq.addEventListener('change', onMq); window.addEventListener('resize', onSize);
    return () => { mq.removeEventListener('change', onMq); window.removeEventListener('resize', onSize); this.timers.forEach(clearTimeout); this.timers.clear(); this.epoch++; };
  }
  stageRef = (el: HTMLElement | null) => {
    this.ro?.disconnect(); this.ro = null; this.stage = el;
    if (el) { this.ro = new ResizeObserver(() => this.measure()); this.ro.observe(el); if (el.previousElementSibling) this.ro.observe(el.previousElementSibling); this.measure(); }
  };

  // ---- the view
  wide = () => document.documentElement.clientWidth >= 1072;
  /** Side by side the scene takes the window's height. Stacked, the door leaves room for the sign-in below it. */
  measure() {
    const el = this.stage;
    if (!el) return;
    const tall = window.innerHeight, vw = el.clientWidth, top = el.previousElementSibling as HTMLElement | null, wide = this.wide();
    const now = { vw, page: wide ? document.documentElement.clientWidth : 0, vh: wide ? tall : Math.round(Math.max(220, Math.min(420, tall * 0.42))), far: wide ? tall : Math.max(300, Math.min(560, tall * 0.56)), head: top?.offsetHeight || 166, scale: Math.max(0.72, Math.min(1.6, vw / 1100, Math.max(0.72, tall / 880))) };
    if ((Object.keys(now) as (keyof typeof now)[]).some((k) => Math.abs(now[k] - this.size[k]) > 0.002)) { this.size = now; this.up(); }
    if (this.cover) el.scrollLeft = 0;
  }
  /** The view moves only between the door and the whole floor, never on load or while the window is being resized. */
  private move(cover: boolean, close = false) {
    const turn = ++this.turn, pace = close ? COME : PULL;
    if (this.stage) this.stage.scrollLeft = 0;
    Object.assign(this, { cover, close, pace, moving: true }); this.up();
    this.later(() => { if (turn === this.turn) { this.moving = false; this.up(); } }, pace + 100);
  }
  private toTop() { if (this.wide()) return; const behavior = this.still ? 'auto' : 'smooth'; window.scrollTo({ top: 0, behavior }); this.stage?.scrollTo({ left: 0, behavior }); }
  camera() {
    const { vw, page, vh, far, scale, head } = this.size, off = !this.cover, view = this.close ? NEAR : FAR, near = Math.min(far / FAR.h, vw / FAR.w) * (this.close ? NEAR.zoom : 1), side = Math.max(0, (vw - 1100 * scale) / 2), r1 = (v: number) => Math.round(v * 10) / 10;
    const glide = (what: string) => (this.moving ? `${what} ${this.pace}ms cubic-bezier(.4,0,.2,1)` : 'none'), fade = this.moving ? (off ? '620ms ease-in-out 60ms' : '800ms ease-out') : '';
    // Where the pair starts, how far the sign-in moves out of the side panel to join the door, and the sideways place of the drawing.
    const art = (SPAN[1] - SPAN[0]) * Math.min(far / FAR.h, vw / FAR.w), pad = Math.max(16, Math.min(34, page * 0.017)), start = (page - art - GAP - (page - vw - 2 * pad)) / 2;
    const camX = page && !this.close ? start - side - SPAN[0] * near : vw / 2 - side - view.x * near;
    // How high the floor sits: nothing is drawn in its top 80, and the arch at 286 stays below the heading. In a narrow scene
    // the first line of the heading (up to 345 across, 68 above its foot) reaches over the name tags in the charging room, so those stay below it.
    const rise = off ? Math.max(8 - 80 * scale, head + 18 - 286 * scale, side + 368 * scale < 345 ? head - 68 - 90 * scale : -Infinity) : 0;
    return {
      signIn: { maxWidth: page ? 'none' : 420, transform: `translateX(${r1(page && this.cover ? Math.min(0, start + art + GAP - vw - pad) : 0)}px)`, opacity: this.close ? 0 : 1, transition: this.close ? 'opacity 350ms ease-out' : glide('transform') },
      veil: { opacity: off ? 0 : 1, visibility: off ? ('hidden' as const) : ('visible' as const), transition: fade ? `opacity ${fade}${off ? ', visibility 0s linear 700ms' : ''}` : 'none' },
      stage: { marginTop: Math.round(rise - head), transition: glide('margin-top'), overflowX: off && !this.moving ? ('auto' as const) : ('hidden' as const) },
      frame: { width: Math.round(1100 * scale), height: off ? Math.round(880 * scale) : vh, transition: glide('height') },
      drawing: { transform: off ? `translate(0px, 0px) scale(${scale})` : `translate(${r1(camX)}px, ${r1(vh / 2 - view.y * near)}px) scale(${near})`, transition: glide('transform') },
      sharp: !off || this.moving,
      doorZ: off && !this.moving ? 125 : 301,
      doorOpen: this.door || [this.me, ...this.others].some((u) => u.mode === 'walk' && u.x === ENTRY),
    };
  }

  // ---- people
  private walker(login: string, seat: number, out: boolean): Walker {
    const at = out ? { x: ENTRY, y: STREET, z: -0.29, face: '+y' as const, mode: 'stand' as const } : { x: DESKS[seat] ?? ENTRY, y: seat < 0 ? PASS : DESK_Y, z: 0, face: '+x' as const, mode: seat < 0 ? ('stand' as const) : ('sit' as const) };
    return { login, seat, ...at, ms: 0, zi: depth(at.x, at.y), inside: !out, going: false, q: Promise.resolve() };
  }
  /** The first answer about who is here: the door, or straight to work. */
  start(login: string, walk: boolean) {
    if (!login) { this.gate = 'out'; this.up(); return; }
    this.me = this.walker(login, 0, walk); this.gate = walk ? 'check' : ''; this.cover = walk;
    this.up();
  }
  /** Signed in: the door opens, the view comes up to it, and the person walks in. */
  private async walkIn() {
    this.gate = 'in'; this.door = true; this.toTop();
    if (this.still) this.up(); else this.move(true, true);
    await this.sleep(450); await this.arrive(this.me);
  }
  private async arrive(u: Walker) {
    await this.step(u, ENTRY, FRONT + 0.9, -0.29); await this.step(u, ENTRY, FRONT + 0.4, -0.15); await this.step(u, ENTRY, FRONT, 0);
    if (u === this.me) this.enter();
    u.inside = true;
    await this.step(u, ENTRY, PASS, 0);
    if (u.seat >= 0) {
      const x = DESKS[u.seat]!;
      await this.step(u, x - 0.42, PASS, 0); await this.step(u, x - 0.42, DESK_Y, 0); await this.step(u, x, DESK_Y, 0);
      Object.assign(u, { mode: 'sit', face: '+x', zi: depth(x, DESK_Y) });
    } else u.mode = 'stand';
    this.up();
  }
  private async depart(u: Walker) {
    if (u.seat >= 0) { const x = DESKS[u.seat]!; await this.step(u, x - 0.42, DESK_Y, 0); await this.step(u, x - 0.42, PASS, 0); }
    await this.step(u, ENTRY, PASS, 0);
    if (u === this.me) this.move(true);
    await this.step(u, ENTRY, FRONT, 0); u.inside = false;
    await this.step(u, ENTRY, FRONT + 0.4, -0.15); await this.step(u, ENTRY, FRONT + 0.9, -0.29); await this.step(u, ENTRY, STREET, -0.29);
  }
  private enter() {
    Object.assign(this, { gate: '', fresh: true, hush: true, door: false }); this.move(false);
    this.later(() => { this.hush = false; this.up(); }, 750); // names wait until the whole floor is in view, or the doorway would cut them
    this.later(() => { this.fresh = false; this.up(); }, 2100);
  }
  /** Walks out of the door. Resolves once the person stands in the street. */
  async leave() {
    if (this.gate) return;
    this.gate = 'leave'; this.paused = false; this.up(); this.toTop();
    this.me.q = this.me.q.then(() => this.depart(this.me)); await this.me.q;
    this.clear(); this.snap = null; this.me = this.walker('', 0, true); this.gate = 'out'; this.up();
  }
  /** The session ended elsewhere: back to the door without a walk. */
  drop() { this.clear(); this.snap = null; Object.assign(this, { me: this.walker('', 0, true), gate: 'out', cover: true, close: false, moving: false, door: false }); this.up(); }

  // ---- taking in what the server says
  sync(s: Snapshot) {
    if (this.gate === 'leave' || this.gate === 'out') return;
    const old = this.snap; this.snap = s;
    const gone = this.workers.filter((w) => !s.repos.some((r) => r.id === w.id));
    if (!old || old.me !== s.me || gone.some((w) => w.pending)) this.setUp(!old); else { gone.forEach((w) => this.dismiss(w)); this.meet(); }
    this.up();
  }
  private clear() {
    this.epoch++; this.timers.forEach(clearTimeout); this.timers.clear();
    Object.assign(this, { workers: [], others: [], boxes: [], rack: Array(12).fill(null), papers: [], desks: this.desks.map(() => ({ on: false, mark: '' })), letters: [false, false], act: this.act.map(() => false), lamp: this.lamp.map(() => 'off'), belt: 0, next: [0, 0], tower: null, moving: false, hush: false, fresh: false, hold: { st: Array(5).fill(false), pr: [false, false], is: [false, false], fix: [false, false] } });
  }
  /** Takes out a robot that has no job in hand, with its papers and boxes. The others carry on. */
  private dismiss(w: Worker) {
    if (w.failBox) this.free('fix', w.fixSpot);
    this.workers = this.workers.filter((x) => x !== w); this.papers = this.papers.filter((p) => p.repo !== w.id); this.boxes = this.boxes.filter((b) => b.repo !== w.id);
    if (!this.boxes.some((b) => b.stage === 5)) for (const col of [0, 1]) { // close the gaps, unless a box is just being put there
      const kept = this.rack.slice(col * 6, col * 6 + 6).filter((b) => b && b.repo !== w.id);
      for (let i = 0; i < 6; i++) { const s = col * 6 + i, b = kept[i]; this.rack[s] = b ? { ...b, ...slot(s), id: `r${s}`, ms: 0 } : null; }
      this.next[col] = kept.length % 6;
    }
    if (this.selected === w.id) this.selected = byName(this.snap!.repos)[0]?.id ?? 0;
  }
  private setUp(first: boolean) {
    const s = this.snap!, mine = s.people.find((p) => p.login === s.me)?.seat ?? 0;
    this.clear();
    const walk = first && this.gate === 'check';
    this.me = this.walker(s.me, mine, walk);
    this.others = s.people.filter((p) => p.login !== s.me && p.seat >= 0).map((p) => this.walker(p.login, p.seat, false));
    if (!s.repos.some((r) => r.id === this.selected)) this.selected = byName(s.repos)[0]?.id ?? 0;
    this.meetRepos();
    void this.fidget(() => [this.me, ...this.others].filter((u) => this.idling(u)), DESK_ANTICS); void this.fidget(() => this.workers.filter((w) => this.idling(w)), DOCK_ANTICS);
    if (walk) void this.walkIn(); else if (!this.gate) this.cover = false;
  }
  private meet() {
    const s = this.snap!;
    for (const p of s.people) if (p.login !== s.me && p.seat >= 0 && !this.others.some((u) => u.login === p.login && !u.going)) {
      const u = this.walker(p.login, p.seat, true);
      this.others.push(u); u.q = u.q.then(() => this.sleep(60)).then(() => this.arrive(u));
    }
    for (const u of this.others) if (!u.going && !s.people.some((p) => p.login === u.login)) {
      u.going = true; u.q = u.q.then(() => this.depart(u)).then(() => { this.others = this.others.filter((x) => x !== u); this.up(); });
    }
    this.meetRepos();
  }
  private meetRepos() {
    this.snap!.repos.forEach((r) => {
      let w = this.workers.find((x) => x.id === r.id);
      if (!w) {
        const i = HOME.findIndex((_, k) => !this.workers.some((x) => x.i === k));
        if (i < 0) return;
        const [x, y] = HOME[i]!;
        w = { id: r.id, i, name: r.name, tone: TONE[r.slot % TONE.length]!, x, y, z: DECK, zi: depth(x, y), ms: 0, face: '+y', mode: 'idle', door: x, kind: '', task: '', tool: false, paper: false, ci: '', chip: '', failBox: null, fixSpot: -1, pending: 0, q: Promise.resolve(), seeded: false, known: new Map(), lastIssue: 0 };
        this.workers.push(w);
        if (!this.repo(this.selected)) this.selected = r.id;
      }
      w.name = r.name;
      if (!r.ready) return;
      if (!w.seeded) { w.seeded = true; this.seed(w, r); }
      this.follow(w, r);
    });
  }
  /** Puts what was already so before the page opened into its place, without a walk. */
  private seed(w: Worker, r: Repo) {
    w.lastIssue = Math.max(0, ...r.issues);
    const deploys = r.runs.filter((x) => x.kind === 'deploy').sort((a, b) => a.at.localeCompare(b.at));
    for (const run of r.runs) if (over(run)) w.known.set(run.key, run.attempt);
    for (const run of deploys) if (run.state === 'ok') this.shelve(this.box(w, run, 5));
    const last = deploys.at(-1), spot = this.hold.fix.indexOf(false);
    if (last && over(last) && last.state !== 'ok' && spot >= 0) {
      const at = Math.max(0, last.steps.indexOf('bad')), b = this.box(w, last, Math.max(1, at)); this.hold.fix[spot] = true;
      Object.assign(b, { fail: true, x: FIX_BOX[spot]!, y: 2.42, z: TABLE, zi: TABLES.fix + 1 + spot }); this.boxes.push(b);
      Object.assign(w, { failBox: b, fixSpot: spot, kind: 'fail', chip: b.target, x: FIX_X[spot]!, y: 1.45, door: DOOR.fix, zi: depth(FIX_X[spot]!, 1.45), mode: 'work', tool: true, task: words('Reading the failure log', '실패 로그 확인 중') });
    }
    for (const p of r.pulls) this.papers.push({ repo: r.id, n: p.n, col: COLUMN[p.status] ?? -1, st: p.status === 'ci' ? 'new' : p.status, busy: false, tone: w.tone[0] });
  }
  /** Compares GitHub with the floor and lines up the walks that bring them together. */
  private follow(w: Worker, r: Repo) {
    for (const run of r.runs) {
      const seen = w.known.get(run.key);
      if (seen === run.attempt) continue;
      w.known.set(run.key, run.attempt);
      if (quiet(run)) continue;
      if (run.kind === 'deploy') this.give(w, () => (w.failBox?.key === run.key ? this.redo(w, run.key) : this.deploy(w, run.key)));
      else if (!run.pr) this.give(w, () => this.push(w, run.key));
    }
    for (const p of r.pulls) {
      let e = this.papers.find((x) => x.repo === r.id && x.n === p.n);
      if (!e) this.papers.push((e = { repo: r.id, n: p.n, col: -1, st: 'new', busy: false, tone: w.tone[0] }));
      if (!e.busy && e.st !== p.status) { const paper = e; paper.busy = true; this.give(w, () => this.tend(w, paper)); }
    }
    for (const e of this.papers) if (e.repo === r.id && !e.busy && !r.pulls.some((p) => p.n === e.n)) { e.busy = true; this.give(w, () => this.tend(w, e)); }
    for (const n of [...r.issues].sort((a, b) => a - b)) if (n > w.lastIssue) { w.lastIssue = n; this.give(w, () => this.issue(w, n)); }
  }

  // ---- passing the time
  /** Free to fool about: charging, or at the desk with nothing just asked of GitHub. */
  idling(m: Worker | Walker) { return 'login' in m ? m.mode === 'sit' && !this.snap?.people.find((p) => p.login === m.login)?.say : m.mode === 'idle' && !m.pending; }
  /** One of them at a time does something for a moment, so the balloons never pile up. */
  private async fidget(who: () => (Worker | Walker)[], antics: Antic[]) {
    const pick = <T>(list: T[], last?: T) => { const rest = list.length > 1 ? list.filter((x) => x !== last) : list; return rest[Math.floor(Math.random() * rest.length)]!; };
    let last: Worker | Walker | undefined, before: Antic | undefined;
    for (;;) {
      await this.sleep(900 + Math.random() * 2200);
      const free = this.gate || this.still || this.hush ? [] : who();
      if (!free.length) continue;
      const m = (last = pick(free, last)); m.antic = before = pick(antics, before); this.up();
      await this.sleep(ANTIC_MS);
      m.antic = null; this.up();
    }
  }

  // ---- one robot, one job at a time
  private give(w: Worker, job: () => Promise<void>) {
    w.pending++;
    w.q = w.q.then(async () => {
      if (w.mode === 'idle') { Object.assign(w, { mode: 'stand', task: words('Checking the request', '작업 요청 확인 중') }); this.up(); await this.sleep(900); }
      await job(); w.pending--;
      if (!w.pending) await this.rest(w);
    });
  }
  private async rest(w: Worker) {
    Object.assign(w, { ci: '', chip: w.failBox?.target ?? '' });
    if (w.failBox) {
      w.kind = 'fail';
      if (Math.hypot(w.x - FIX_X[w.fixSpot]!, w.y - 1.45) > 0.05) { w.task = words('Going back to repair', '수리실로 돌아가는 중'); await this.go(w, FIX_X[w.fixSpot]!, 1.45, DOOR.fix); }
      if (!w.pending) Object.assign(w, { face: '+y', mode: 'work', tool: true, task: words('Reading the failure log', '실패 로그 확인 중') });
    } else {
      Object.assign(w, { kind: '', task: '' });
      const [x, y] = HOME[w.i]!; await this.go(w, x, y, x);
      if (!w.pending) Object.assign(w, { mode: 'idle', face: '+y' });
    }
    this.up();
  }
  private async take(room: Room, only?: number) {
    const h = this.hold[room];
    for (;;) {
      const k = only === undefined ? h.indexOf(false) : h[only] ? -1 : only;
      if (k >= 0) { h[k] = true; return k; }
      await this.sleep(200);
    }
  }
  private free(room: Room, k: number) { this.hold[room][k] = false; }
  private async step(w: Mover, x: number, y: number, z: number, box?: Box) {
    const dx = x - w.x, dy = y - w.y, dist = Math.hypot(dx, dy);
    if (dist < 0.03) return;
    w.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? '+x' : '-x') : dy > 0 ? '+y' : '-y';
    Object.assign(w, { mode: box ? 'carry' : 'walk', ms: this.span(dist, 2.9), zi: depth(Math.max(x, w.x), Math.max(y, w.y)), x, y, z });
    if (box) {
      const o = { '+x': [0.68, 0], '-x': [-0.6, 0], '+y': [0, 0.68], '-y': [0, -0.6] }[w.face];
      Object.assign(box, { ms: w.ms, x: x + o[0]!, y: y + o[1]!, z: z + 0.26, zi: w.zi + (w.face[0] === '+' ? 0.5 : -0.5) });
    }
    this.up(); await this.sleep(w.ms);
  }
  /** To a room or the line, always by way of the hall and the nearer steps. */
  private async go(w: Worker, x: number, y: number, door = 0, box?: Box) {
    w.tool = false;
    const low = y > 4.8, wasLow = w.y > 4.8, end = low ? x : door, up = STEPS.reduce((a, b) => (Math.abs(a - w.x) + Math.abs(a - end) <= Math.abs(b - w.x) + Math.abs(b - end) ? a : b)), to = (a: number, b: number, z = DECK) => this.step(w, a, b, z, box);
    if (y < 3.1 && w.y < 3.1 && door === w.door) { await to(w.x, Math.min(w.y, y)); await to(x, w.y); await to(x, y); w.zi = depth(x, y); return; }
    if (low && wasLow) return to(x, y, 0);
    if (wasLow) { await to(up, w.y, 0); await to(up, 4.7, 0); await to(up, 3.9); await to(up, HALL); } else if (w.y < 3.1) { await to(w.door, w.y); if (w.y < IN) await to(w.door, IN); await to(w.door, HALL); }
    if (low) { await to(up, HALL); await to(up, 3.9); await to(up, 4.7, 0); await to(up, y, 0); await to(x, y, 0); } else { await to(door, HALL); await to(door, IN); await to(door, y); await to(x, y); w.door = door; w.zi = depth(x, y); }
  }

  // ---- pull requests
  /** The left seat faces the signal tower, so work that follows CI waits for it. */
  private seat(ci: boolean) { return this.take('pr', ci ? 0 : this.hold.pr[1] ? undefined : 1); }
  private away(w: Worker, k: number) { this.desks[k] = { on: false, mark: '' }; w.ci = ''; if (k === 0) this.tower = null; this.free('pr', k); }
  private async unhang(w: Worker, e: Paper) {
    w.task = words(`Fetching PR #${e.n}`, `PR #${e.n} 가지러 가는 중`);
    await this.go(w, COL[e.col]!, AT_WALL, DOOR.pr);
    Object.assign(w, { face: '-y', mode: 'stand' }); this.up(); await this.sleep(250);
    e.col = -1; w.paper = true; this.up(); await this.sleep(250);
  }
  private async hang(w: Worker, e: Paper, st: PullStatus) {
    const col = COLUMN[st]!;
    Object.assign(w, { paper: true, task: words(`Moving it to ${WAITS[col]!.en}`, `${WAITS[col]!.ko} 칸으로 옮기는 중`) });
    if (w.y < 3.1 && w.door === DOOR.pr) { await this.step(w, w.x, AT_WALL, DECK); await this.step(w, COL[col]!, AT_WALL, DECK); } else await this.go(w, COL[col]!, AT_WALL, DOOR.pr);
    Object.assign(w, { face: '-y', mode: 'stand', paper: false }); Object.assign(e, { col, st }); this.up();
    await this.sleep(700);
  }
  /** Brings the sheet to a desk, from the wall or from outside. */
  private async lay(w: Worker, e: Paper, ci: boolean) {
    w.task = words(`Going to check PR #${e.n}`, `PR #${e.n} 확인하러 가는 중`);
    const k = await this.seat(ci);
    if (e.col >= 0) { await this.unhang(w, e); await this.step(w, PR_X[k]!, AT_WALL, DECK); await this.step(w, PR_X[k]!, 1.45, DECK); } else if (w.y < 3.1 && w.door === DOOR.pr) await this.step(w, PR_X[k]!, 1.45, DECK); else { w.paper = true; await this.go(w, PR_X[k]!, 1.45, DOOR.pr); }
    this.desks[k] = { on: true, mark: '' }; Object.assign(w, { paper: false, face: '+y', mode: 'stand' }); this.up();
    return k;
  }
  /** Keeps at one pull request until the floor shows it the way GitHub has it. */
  private async tend(w: Worker, e: Paper) {
    w.kind = 'pr';
    for (let p = this.pull(e); p && p.status !== e.st; p = this.pull(e)) {
      if (p.status === 'ci' || p.status === 'cifail') {
        const k = await this.lay(w, e, true), key = () => this.repo(e.repo)?.runs.find((r) => r.kind === 'ci' && r.pr === e.n)?.key ?? '';
        const ok = await this.watch(w, words(`PR #${e.n}`), key, () => this.pull(e)?.status !== 'ci');
        const now = this.pull(e)?.status; e.st = now === 'cifail' ? 'cifail' : 'ci';
        if (now === 'cifail') { this.desks[k]!.mark = 'bad'; this.up(); }
        await this.sleep(ok ? 1200 : 2000); this.away(w, k);
      } else if (p.status === 'review') { if (e.col >= 0) await this.unhang(w, e); await this.hang(w, e, 'review'); } else {
        const k = await this.lay(w, e, false), ok = p.status === 'merge';
        Object.assign(w, { task: ok ? words('Stamping the approval', '승인 도장 찍는 중') : words('Marking the changes', '변경 요청 표시하는 중'), mode: 'work' }); this.up(); await this.sleep(900);
        this.desks[k]!.mark = ok ? 'ok' : 'fix'; w.mode = 'stand'; this.up(); await this.sleep(1300);
        this.away(w, k); await this.hang(w, e, p.status);
      }
    }
    if (!this.pull(e)) {
      if (e.col >= 0) {
        await this.unhang(w, e); w.task = words('Filing it away', '보관함에 넣는 중'); await this.step(w, 5.4, AT_WALL, DECK);
        Object.assign(w, { face: '-y', mode: 'stand' }); this.up(); await this.sleep(500); w.paper = false; this.up(); await this.sleep(700);
      }
      this.papers = this.papers.filter((x) => x !== e);
    }
    e.busy = false; this.up();
  }
  /** Stands by the signal tower until CI is done. Returns whether it passed. */
  private async watch(w: Worker, what: Words, key: () => string, done: () => boolean) {
    Object.assign(w, { face: '-y', mode: 'stand', ci: 'run' });
    while (!done()) {
      const r = this.run(w.id, key()); this.tower = { repo: w.id, key: key() };
      w.task = r?.state === 'running' ? CHECKS[Math.max(0, r.steps.findLastIndex((s) => s === 'run'))]! : words(`${what.en}: waiting for tests`, `${what.ko} 테스트 시작 기다리는 중`);
      this.up(); await this.sleep(250);
    }
    this.tower = { repo: w.id, key: key() };
    const r = this.run(w.id, key()), ok = !r || r.state === 'ok' || !over(r);
    Object.assign(w, { ci: ok ? 'ok' : 'bad', task: words(`${what.en}: tests ${ok ? 'passed' : 'failed'}`, `${what.ko} 테스트 ${ok ? '통과' : '실패'}`) }); this.up();
    return ok;
  }
  private async push(w: Worker, key: string) {
    const ref = this.run(w.id, key)?.ref ?? '', what = words(`${ref} push`, `${ref} 푸시`);
    Object.assign(w, { kind: 'ci', task: words(`Going to check ${what.en}`, `${what.ko} 확인하러 가는 중`) }); this.up();
    const k = await this.seat(true);
    await this.go(w, PR_X[k]!, 1.45, DOOR.pr);
    const ok = await this.watch(w, what, () => key, () => over(this.run(w.id, key)));
    await this.sleep(ok ? 1200 : 2000); this.away(w, k);
  }
  private async issue(w: Worker, n: number) {
    Object.assign(w, { kind: 'issue', task: words(`Going to get issue #${n}`, `이슈 #${n} 받으러 가는 중`) }); this.up();
    const k = await this.take('is');
    await this.go(w, IS_X[k]!, 1.45, DOOR.is);
    this.letters[k] = true; Object.assign(w, { face: '+y', mode: 'work', task: words(`Sorting issue #${n}`, `이슈 #${n} 분류 중`) }); this.up();
    await this.sleep(3600); this.letters[k] = false; this.free('is', k); this.up();
  }

  // ---- deploys
  private box(w: Worker, r: Run, stage = 0): Box {
    return { id: `b${++this.boxNo}`, repo: w.id, key: r.key, x: ST[0]!, y: CY, z: BELT, zi: 80, ms: 0, stage, fail: false, target: r.target, linkOnly: r.linkOnly, latest: r.steps[4] === 'ok', tone: w.tone[0] };
  }
  private shelve(b: Box) {
    const col = isProd(b.target) ? 1 : 0;
    if (this.next[col] === 0) for (let i = 0; i < 6; i++) this.rack[col * 6 + i] = null;
    const s = col * 6 + this.next[col]!; this.next[col] = (this.next[col]! + 1) % 6;
    this.rack[s] = { ...b, ...slot(s), id: `r${s}`, ms: 0 };
    return s;
  }
  private async deploy(w: Worker, key: string) {
    const r = this.run(w.id, key);
    if (!r) return;
    if (w.failBox) { const old = w.failBox; this.boxes = this.boxes.filter((b) => b !== old); this.free('fix', w.fixSpot); Object.assign(w, { failBox: null, fixSpot: -1 }); }
    Object.assign(w, { kind: 'deploy', chip: r.target, paper: true, task: words('Bringing the order', '지시서 들고 가는 중') });
    await this.go(w, ST[0]! + BESIDE[0]!, LANE);
    Object.assign(w, { face: '+y', mode: 'stand', task: words('Waiting for the next slot', '앞 상자 기다리는 중') }); this.up();
    await this.take('st', 0);
    const b = this.box(w, r); this.boxes.push(b); w.paper = false; this.up();
    await this.pack(w, b);
  }
  private async redo(w: Worker, key: string) {
    const b = w.failBox!, r = this.run(w.id, key);
    Object.assign(w, { failBox: null, kind: 'deploy', task: words('Moving the box to the line', '상자를 레일로 옮기는 중') }); b.fail = false;
    await this.go(w, FIX_X[w.fixSpot]!, 1.45, DOOR.fix);
    this.free('fix', w.fixSpot); w.fixSpot = -1;
    await this.go(w, ST[0]! + BESIDE[0]!, LANE, 0, b);
    if (this.hold.st[0]) { Object.assign(w, { mode: 'carry', task: words('Waiting for the next slot', '앞 상자 기다리는 중') }); this.up(); }
    await this.take('st', 0);
    Object.assign(b, { ms: 260, x: ST[0], y: CY, z: BELT, zi: 80, stage: r && r.steps[1] === 'none' ? 3 : 1 }); Object.assign(w, { mode: 'stand', face: '+y' }); this.up(); await this.sleep(260);
    await this.pack(w, b);
  }
  private async ride(w: Worker, b: Box, x: number, off = 0.3) {
    const ms = this.span(Math.abs(x - b.x), 1.7);
    Object.assign(w, { task: words('Moving down the line', '레일 따라 이동 중'), face: '+x', mode: 'walk', ms, x: x + off, zi: lane(w.y) + x + off }); Object.assign(b, { ms, x }); this.belt++;
    this.up(); await this.sleep(ms); this.belt--; w.face = '+y';
  }
  /** Moves the box along at the pace of the real run: a station is done when GitHub says so. */
  private async pack(w: Worker, b: Box) {
    const live = () => this.run(w.id, b.key), at = (k: number): StepState => live()?.steps[k] ?? 'ok', ended = () => over(live());
    const look = () => { const r = live(); if (r) { Object.assign(b, { target: r.target, linkOnly: r.linkOnly, latest: r.steps[4] === 'ok' || r.steps[4] === 'run' }); w.chip = r.target; } };
    const doing = (k: number) => [at(1) === 'none' ? words('Packing repository files', '저장소 파일 담는 중') : words('Unfolding the box', '상자 펴는 중'), words('Packing the code', '코드 담는 중'), words('Taping it shut', '테이프로 봉하는 중'), b.target ? words(`Uploading to ${b.target}`, `${b.target} 서버로 올리는 중`) : words('Uploading to the server', '서버로 올리는 중'), words('Linking the version', '링크 거는 중')][k]!;
    for (let k = 0; k < 5; k++) {
      if (k > 0) {
        if (this.hold.st[k]) { Object.assign(w, { mode: 'stand', task: words('Waiting for the next slot', '앞 상자 기다리는 중') }); this.up(); }
        await this.take('st', k);
        this.later(() => { b.zi = 80 + 2 * k; this.up(); }, this.span(k === 4 ? 0.85 : 0.45, 1.7));
        await this.ride(w, b, ST[k]!, BESIDE[k]);
        this.free('st', k - 1);
      }
      while (at(k) === 'wait' && !ended()) {
        const s = live()!.state;
        Object.assign(w, { mode: 'stand', task: s === 'queued' ? words('Queued on GitHub', 'GitHub 실행 순서 기다리는 중') : s === 'waiting' ? words('Waiting for approval', 'GitHub 승인 기다리는 중') : words('Waiting for the step before', '앞 단계 기다리는 중') }); this.up(); await this.sleep(250);
      }
      look();
      if (at(k) === 'none') continue;
      if (at(k) === 'skip' || at(k) === 'wait') { Object.assign(w, { mode: 'stand', task: words(`${STATIONS[k]!.en} skipped`, `${STATIONS[k]!.ko} 건너뜀`) }); this.up(); await this.sleep(700); b.stage = Math.max(b.stage, k + 1); continue; }
      Object.assign(w, { mode: 'work', task: doing(k) }); this.act[k] = true; this.lamp[k] = 'run'; this.up();
      await this.sleep(k === 3 ? 2000 : 1500); await this.until(() => at(k) !== 'run' || ended());
      this.act[k] = false; look();
      if (at(k) === 'bad') { this.lamp[k] = 'bad'; if (k === 1) b.stage = 2; return this.breakDown(w, b, k); }
      this.lamp[k] = 'ok'; b.stage = Math.max(b.stage, k === 0 && at(1) === 'none' ? 3 : k + 1);
      this.later(() => { if (this.lamp[k] === 'ok') { this.lamp[k] = 'off'; this.up(); } }, 1600);
      this.up(); await this.sleep(350);
    }
    if (!ended()) { Object.assign(w, { mode: 'stand', task: words('Waiting for it to finish', '마무리 기다리는 중') }); this.up(); await this.until(ended); }
    if (live() && live()!.state !== 'ok') return this.breakDown(w, b, 4);
    look(); b.stage = 5;
    this.later(() => { b.zi = 90; this.up(); }, this.span(0.45, 1.7));
    await this.ride(w, b, 10.42);
    const col = isProd(b.target) ? 1 : 0; w.task = b.target ? words(`Stacking it with ${b.target}`, `${b.target} 자리로 옮기는 중`) : words('Taking it to shipping', '출고장으로 옮기는 중');
    await this.step(w, col ? 12.4 : 10.95, LANE, 0, b); this.free('st', 4);
    const s = this.shelve(b), there = this.rack[s]!; this.rack[s] = null;
    Object.assign(b, slot(s), { ms: this.still ? 0 : 520 }); Object.assign(w, { mode: 'carry', face: '+x' }); this.up(); await this.sleep(b.ms + 30);
    this.rack[s] = there; this.boxes = this.boxes.filter((x) => x !== b);
    Object.assign(w, { mode: 'stand', task: b.target ? words(`${b.target} deploy finished`, `${b.target} 배포 완료`) : words('Deploy finished', '배포 완료') }); this.up(); await this.sleep(1100);
  }
  private async breakDown(w: Worker, b: Box, at: number) {
    b.fail = true; Object.assign(w, { mode: 'stand', kind: 'fail', task: this.run(w.id, b.key)?.state === 'cancelled' ? words('Deploy cancelled', '배포 취소됨') : words(`${STATIONS[at]!.en} failed`, `${STATIONS[at]!.ko} 실패`) });
    this.up(); await this.sleep(1300);
    if (!this.hold.fix.includes(false)) { w.task = words('Waiting for a repair bench', '수리실 자리 기다리는 중'); this.up(); }
    const k = await this.take('fix');
    this.later(() => { b.zi = 82 + 2 * at; this.up(); }, this.span(at === 3 ? 0.85 : 0.45, 1.7));
    await this.ride(w, b, ST[at]! + 1.05);
    Object.assign(w, { failBox: b, fixSpot: k, task: words('Taking it to repair', '수리실로 옮기는 중') });
    this.later(() => { this.free('st', at); this.lamp[at] = 'off'; this.up(); }, 500);
    await this.go(w, FIX_X[k]!, 1.45, DOOR.fix, b);
    Object.assign(b, { ms: 220, x: FIX_BOX[k], y: 2.42, z: TABLE, zi: TABLES.fix + 1 + k }); w.mode = 'stand'; this.up(); await this.sleep(220);
  }

  // ---- what the picture and the panel ask
  lamps(): string {
    const r = this.tower && this.run(this.tower.repo, this.tower.key);
    const one = (s: StepState): keyof typeof CI_LAMP => (!r || r.state === 'queued' || r.state === 'waiting' ? 'off' : s === 'run' ? 'run' : s === 'bad' ? 'bad' : s === 'ok' || s === 'skip' || r.state === 'ok' ? 'ok' : 'off');
    return [0, 1, 2, 3].map((k) => one(r ? r.steps[k]! : 'none')).join(' ');
  }
  parcel = (b: Box): ParcelLook => ({ stage: b.stage, linkOnly: b.linkOnly, latest: b.latest, fail: b.fail, target: b.target, prod: isProd(b.target), tone: b.tone });
  room(w: Worker) { return w.y > 4.8 ? (w.x > 10.8 ? ROOMS.ship : ROOMS.line) : w.x < GLASS[0] ? ROOMS.charge : w.x < GLASS[1] ? ROOMS.pr : w.x < GLASS[2] ? ROOMS.issue : ROOMS.fix; }
  /** Where a name tag hangs from its owner: shift and layer. Keeps faces, the wall board and the signal tower clear. */
  tag(w: Worker): [string, number, number?] {
    if (!w.task) return ['-30%', -12];
    if (w.y > 4.8) return ['-14%', 0];
    if (w.failBox && w.x > 12) return w.fixSpot ? [`${-(w.name.length * 6.4 - 58)}px`, -36] : ['-102%', -16];
    if (w.x > GLASS[1]) return ['-82%', 0];
    if (w.x < GLASS[0] || w.y > INNER) return ['-58%', 0];
    return w.y < 1.2 ? ['-92%', 0] : w.x < 6 ? ['calc(-100% + 3px)', 0] : ['-42%', 0, 9];
  }
}

/** The newest thing that failed in a repository and can be started again. */
export const failedRun = (r: Repo): Run | undefined => {
  const bad = (x?: Run) => (x && (x.state === 'bad' || x.state === 'cancelled') ? x : undefined), newest = (list: Run[]) => list.sort((a, b) => b.at.localeCompare(a.at))[0];
  return bad(newest(r.runs.filter((x) => x.kind === 'deploy'))) ?? r.runs.find((x) => x.kind === 'ci' && x.pr !== null && bad(x)) ?? bad(newest(r.runs.filter((x) => x.kind === 'ci' && x.pr === null)));
};
/** In the order of the alphabet, as the list beside the scene shows them. */
export const byName = (list: Repo[]) => [...list].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
/** The deploy a robot is busy with: the one on the line, or the one that failed. */
export const deployAt = (r: Repo): Run | undefined => {
  const going = r.runs.filter((x) => x.kind === 'deploy' && (x.state === 'running' || x.state === 'waiting' || x.state === 'queued')).sort((a, b) => b.at.localeCompare(a.at))[0], failed = failedRun(r);
  return going ?? (failed?.kind === 'deploy' ? failed : undefined);
};
export const PULL_WORD: Record<Pull['status'], Words> = { ci: words('testing', '테스트 중'), cifail: words('tests failed', '테스트 실패'), review: words('needs review', '리뷰 대기'), fix: words('needs changes', '수정 대기'), merge: words('ready to merge', '머지 대기') };
