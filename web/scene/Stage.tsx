// Everything on the left: the heading and the factory with whoever is moving about in it.
import type { CSSProperties, ReactNode } from 'react';
import type { Factory, Mover, Walker, Worker } from '../engine/factory.ts';
import { DESKS, DESK_Y, HOME, LOOK, MACHINE_LAMP, depth, px, py } from '../engine/world.ts';
import { language, many, show, t } from '../lang.ts';
import { Chair, Desk, Door, Veil } from './Door.tsx';
import { Robot, Someone } from './Figures.tsx';
import { Back, Belt, Lettering, LineLettering, Machines, Tables } from './Floor.tsx';
import { Parcel } from './Parcel.tsx';

const Spot = ({ x, y, z = 0, zi, ms = 0, children }: { x: number; y: number; z?: number; zi: number; ms?: number; children: ReactNode }) => (
  <div className="spot" style={{ zIndex: Math.floor(zi), transform: `translate(${px(x, y)}px, ${py(x, y, z)}px)`, transition: `transform ${Math.round(ms)}ms linear` }}>{children}</div>
);
const Figure = ({ m, busy, ring, antic, pick, children }: { m: Mover; busy?: boolean; ring?: boolean; antic?: string; pick?: () => void; children: ReactNode }) => (
  <Spot x={m.x} y={m.y} z={m.z} zi={m.zi} ms={m.ms}>
    <svg className={`figure ${m.mode}${busy ? ' busy' : ''}${antic ? ` a-${antic}` : ''}${pick ? ' can' : ''}`} onClick={pick} width="80" height="80" viewBox="0 0 80 80" aria-hidden="true">
      <g transform="translate(40 70)">
        <ellipse rx="14" ry="7" fill="#23272B" opacity=".2" />
        {ring && <ellipse rx="19" ry="10" fill="none" stroke="#8C7242" strokeWidth="2" />}
        <g className="all"><g style={{ transform: `scaleX(${m.face === '+x' || m.face === '-y' ? 1 : -1})` }}>{children}</g></g>
      </g>
    </svg>
  </Spot>
);

export const Stage = ({ f, cam, lost, pulls, openPulls, pick }: { f: Factory; cam: ReturnType<Factory['camera']>; lost: boolean; pulls: number; openPulls: () => void; /** Clicking a robot; the list beside the scene does the same for the keyboard. */ pick?: (repo: number) => void }) => {
  const s = f.snap, inside = !f.gate, count = (kind: string) => f.workers.filter((w) => w.kind === kind).length, people = [f.me, ...f.others].filter((u) => u.seat >= 0 || u === f.me);
  const names = s?.people.map((p) => p.login).sort((a, b) => Number(b === s.me) - Number(a === s.me)) ?? [], sayOf = (login: string) => s?.people.find((p) => p.login === login)?.say ?? '';
  const boxes = f.rack.flatMap((b) => (b ? [b] : [])).concat(f.boxes), seen = [0, 0, 0], head: CSSProperties = f.gate ? { visibility: 'hidden' } : f.fresh ? { animation: 'show .5s ease-out 1.3s both' } : {};
  // Shown only while there is still nothing to do, so a job that comes in ends it at once.
  const antic = (m: Worker | Walker) => (inside && !f.hush && m.antic && f.idling(m) ? m.antic : null);
  const failing = s?.repos.filter((r) => f.workers.find((w) => w.id === r.id)?.failBox || r.pulls.some((p) => p.status === 'cifail')).length ?? 0;
  return (
    <div className="scene" style={cam.ground}>
      <header className="head">
        <h1 style={{ opacity: f.gate ? 0 : 1, transition: `opacity .5s ${f.gate ? '0s' : f.fresh ? '1.2s' : '0s'}` }}>GitHub Factory</h1>
        <div style={head}>
          <p>{t(`${many(count('deploy'), 'deploy')}, ${many(count('pr'), 'PR')} in hand, ${many(failing, 'failure')} to check`, `배포 ${count('deploy')}건, PR 처리 ${count('pr')}건, 확인할 실패 ${failing}건`)}<br />{lost ? <span role="status" className="bad">{t('Connection lost, reconnecting', '연결이 끊겨 다시 연결하는 중')}</span> : names.length > 2 ? t(`${names[0]} and ${names.length - 1} others online`, `${names[0]} 외 ${names.length - 1}명 접속 중`) : t(`${names.join(', ')} online`, `${names.join(', ')} 접속 중`)}</p>
          <div className="links">
            {pulls > 0 && <button type="button" className="link" onClick={openPulls}>{t(`View ${many(pulls, 'open PR')}`, `열린 PR ${pulls}건 보기`)}</button>}
            <button type="button" className="link" onClick={() => { f.paused = !f.paused; f.up(); }}>{f.paused ? t('Resume motion', '다시 움직이기') : t('Pause motion', '움직임 멈추기')}</button>
          </div>
        </div>
      </header>
      <div className="stage" ref={f.stageRef} style={cam.stage}>
        <div className="frame" style={cam.frame}>
          <div className="drawing" style={cam.drawing}>
            <Back docks={HOME.map((_, i) => { const w = f.workers.find((x) => x.i === i); return w ? w.mode === 'idle' : null; })} lamps={f.lamps()} alarm={count('fail') > 0} />
            <Lettering lang={language()} />
            {f.papers.filter((p) => p.col >= 0).map((p) => {
              const i = seen[p.col]!++, x = 4.11 + p.col * 0.84 + (i % 2) * 0.38, z = 1.86 - Math.floor(i / 2) * 0.42;
              return i > 3 ? null : (
                <Spot key={`${p.repo}-${p.n}`} x={x} y={0.07} z={z} zi={1}>
                  <svg className="paper" width="20" height="34" viewBox="0 0 20 34" aria-hidden="true"><g transform="matrix(.866 .5 0 1 0 0)">
                    <path d="M0 0h16.5v19.5H0z" fill="#FBFBF9" /><path d="M0 0h16.5v4.5H0z" fill={p.tone} /><path d="M2.5 8.2h9M2.5 11.4h11M2.5 14.6h7" stroke="#8D918E" strokeWidth="1.3" />
                    {p.col === 2 && <><circle cx="13.5" cy="16.5" r="4.6" fill="#4F6652" /><path d="M11.2 16.6l1.7 1.6l3 -3.2" fill="none" stroke="#FFFFFF" strokeWidth="1.4" /></>}
                  </g></svg>
                </Spot>
              );
            })}
            {DESKS.map((x, seat) => {
              const u = people.find((v) => v.seat === seat && v.mode === 'sit'), z = Math.floor(depth(x, DESK_Y));
              return (
                <div key={x}>
                  <Spot x={x} y={DESK_Y} zi={z - 1}><svg className="chair" width="80" height="80" viewBox="-40 -60 80 80" aria-hidden="true"><Chair /></svg></Spot>
                  <Spot x={x} y={DESK_Y} zi={z + 1}><svg className="desk" width="100" height="90" viewBox="-30 -50 100 90" aria-hidden="true"><Desk mine={u === f.me} lit={!!u} cup={!(u && antic(u)?.pose === 'sip')} slip={!!u && !!sayOf(u.login)} /></svg></Spot>
                </div>
              );
            })}
            {f.workers.map((w) => { const front = w.face[0] === '+', play = antic(w)?.pose, idle = w.mode === 'idle' && (!play || play === 'nap'); return <Figure key={w.id} m={w} antic={play} ring={f.selected === w.id && inside} pick={pick && (() => pick(w.id))}><Robot w={{ tone: w.tone[0], dark: w.tone[1], eyes: front && !idle, shut: front && idle, tool: w.tool, sheet: w.paper }} /></Figure>; })}
            <div aria-hidden="true" className="veil" style={cam.veil}><Veil light={cam.doorOpen} /></div>
            <div aria-hidden="true" className="spot" style={{ zIndex: cam.doorZ }}><Door open={cam.doorOpen} /></div>
            {people.map((u) => { const look = LOOK[Math.max(0, u.seat) % LOOK.length]!, front = u.face[0] === '+', sit = u.mode === 'sit', play = antic(u)?.pose; return <Figure key={u === f.me ? 'me' : u.login} m={u} antic={play} busy={sit && !!sayOf(u.login)}><Someone w={{ tone: look[0], dark: look[1], hair: look[2], eyes: front, back: !front, legs: !sit, sit, bag: !sit, cup: play === 'sip' }} /></Figure>; })}
            <Tables sheets={f.desks} letters={f.letters} />
            <Belt running={f.belt > 0} />
            <LineLettering lang={language()} />
            <Machines act={f.act} lamp1={MACHINE_LAMP[f.lamp[1]!]} lamp3={MACHINE_LAMP[f.lamp[3]!]} />
            {boxes.map((b) => <Spot key={b.id} x={b.x} y={b.y} z={b.z} zi={b.zi} ms={b.ms}><svg className="parcel" width="100" height="100" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(50 76)"><Parcel b={f.parcel(b)} /></g></svg></Spot>)}
            {inside && f.workers.map((w) => {
              const picked = f.selected === w.id, [x, y, z] = f.tag(w), red = w.kind === 'fail' || w.ci === 'bad', chip = w.ci ? 'CI' : w.kind === 'deploy' || w.kind === 'fail' ? w.chip : '';
              return !w.task && !picked ? null : (
                <Spot key={w.id} x={w.x} y={w.y} z={w.z} zi={z ?? (picked ? 210 : 200)} ms={w.ms}>
                  <div className={`tag${red ? ' red' : picked ? ' dark' : ''}`} style={{ bottom: 70, transform: `translate(${x}, ${y}px)` }}><strong>{w.name}</strong>{chip && <span className="chip">{chip}</span>}{w.task && <div>{show(w.task)}</div>}</div>
                </Spot>
              );
            })}
            {inside && !f.hush && people.filter((u) => u.inside).map((u) => <Spot key={u.login} x={u.x} y={u.y} z={u.z} zi={205} ms={u.ms}><div className={`tag${u === f.me ? ' dark' : ''}`} style={{ top: 0, transform: u.mode === 'sit' ? 'translate(calc(-100% + 8px), 18px)' : 'translate(-50%, calc(-100% - 70px))' }}><strong>{u.login}</strong>{sayOf(u.login) && <div>{show(sayOf(u.login))}</div>}</div></Spot>)}
            {[...f.workers, ...people].map((m) => { const a = antic(m), bot = 'name' in m; return a && <Spot key={bot ? m.id : m.login} x={m.x} y={m.y} z={m.z} zi={220}><div aria-hidden="true" className="balloon" style={{ bottom: bot ? (f.selected === m.id ? 112 : 72) : 70 }}>{show(a.says)}</div></Spot>; })}
          </div>
        </div>
      </div>
    </div>
  );
};
