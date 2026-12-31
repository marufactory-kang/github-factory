import { useState, type FormEvent, type RefObject } from 'react';
import type { Repo, Snapshot } from '../../shared/types.ts';
import { api, messageOf } from '../api.ts';
import { failedRun, PULL_WORD, type Factory, type Worker } from '../engine/factory.ts';
import { Robot } from '../scene/Figures.tsx';

const when = (iso: string) => {
  const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return days < 1 ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : days === 1 ? '어제' : `${d.getMonth() + 1}/${d.getDate()}`;
};
/** What one repository needs right now, in a few words. */
const statusOf = (w: Worker, r: Repo): [string, boolean] => {
  if (r.error) return [r.error, true];
  if (!r.ready) return ['GitHub에서 불러오는 중', false];
  if (w.task) return [w.task, w.kind === 'fail' || w.ci === 'bad'];
  if (w.mode !== 'idle') return ['충전실로 가는 중', false];
  const failed = failedRun(r), p = (['review', 'merge', 'fix', 'ci'] as const).map((st) => r.pulls.filter((x) => x.status === st)).find((l) => l.length);
  if (failed) return [`${failed.kind === 'deploy' ? '배포' : failed.pr ? `PR #${failed.pr} 테스트` : `${failed.ref} 푸시 테스트`} 실패`, true];
  return p ? [`${p.length > 1 ? `PR ${p.length}건` : `PR #${p[0]!.n}`} ${PULL_WORD[p[0]!.status]}`, false] : ['충전 중', false];
};

const Row = ({ f, w, r, open }: { f: Factory; w: Worker; r: Repo; open: (n: number) => void }) => {
  const [asked, setAsked] = useState(''), [error, setError] = useState('');
  const [status, red] = statusOf(w, r), picked = f.selected === r.id, failed = failedRun(r), at = failed && `${failed.key}/${failed.attempt}`, turn = r.pulls.find((p) => p.status === 'review') ?? r.pulls.find((p) => p.status === 'merge');
  const again = async () => { setAsked(at!); setError(''); try { await api.rerun(r.id, failed!.key); } catch (e) { setAsked(''); setError(messageOf(e)); } };
  return (
    <>
      <div className={`row${picked ? ' picked' : ''}`}>
        <button type="button" className="who" aria-pressed={picked} onClick={() => { f.selected = r.id; f.up(); }}>
          <svg width="30" height="44" viewBox="-15 -64 30 66" aria-hidden="true"><Robot w={{ tone: w.tone[0], dark: w.tone[1], eyes: true, shut: false, tool: false, sheet: false }} /></svg>
          <span className="grow"><strong>{r.name}</strong><span className={red ? 'bad' : ''}>{status}</span></span>
          {!failed && !turn && <span className="room">{f.room(w)}</span>}
        </button>
        {failed ? <button type="button" className="again" disabled={asked === at} onClick={again} aria-label={`${r.name} 다시 실행`}>{asked === at ? '요청함' : '다시 실행'}</button>
          : turn ? <button type="button" className="ghost small" onClick={() => open(turn.n)} aria-label={`${r.name} PR #${turn.n} ${turn.status === 'merge' ? '머지하기' : '리뷰하기'}`}>{turn.status === 'merge' ? '머지하기' : '리뷰하기'}</button> : null}
      </div>
      {error && <p className="note bad" role="alert">{error}</p>}
    </>
  );
};

const Register = ({ f }: { f: Factory }) => {
  const [name, setName] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true); setError('');
    try { const { id } = await api.register(name); f.selected = id; f.up(); setName(''); } catch (x) { setError(messageOf(x)); }
    setBusy(false);
  };
  return (
    <>
      <form className="add" onSubmit={add}>
        <label>저장소 이름<input type="text" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="예: owner/repo" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-describedby="add-note" /></label>
        <button type="submit" className="ghost" disabled={busy}>{busy ? '확인 중' : '등록'}</button>
      </form>
      <p id="add-note" aria-live="polite" className={`note${error ? ' bad' : ''}`}>{error || '내가 admin인 저장소만 등록하고 볼 수 있습니다.'}</p>
    </>
  );
};

const DEMO = [['fail', '배포 실패'], ['pr', 'PR 열림'], ['issue', '이슈 등록'], ['next', '리뷰 진행'], ['push', 'develop 푸시'], ['cifail', 'CI 실패']] as const;

export const Home = ({ f, s, heading, signOut, order, remove, pull }: { f: Factory; s: Snapshot; heading: RefObject<HTMLHeadingElement | null>; signOut: () => void; order: (repo: number) => void; remove: (repo: number) => void; pull: (repo: number, n: number) => void }) => {
  const sel = s.repos.find((r) => r.id === f.selected), tests = !!sel?.runs.some((r) => r.kind === 'ci');
  return (
    <div className="home" style={f.fresh ? { animation: 'show .7s ease-out' } : undefined}>
      <section>
        <div className="top"><h2 ref={heading} tabIndex={-1}>담당자</h2><button type="button" className="link" onClick={signOut}>로그아웃</button></div>
        {!s.repos.length && <p className="hint">아직 담당할 저장소가 없습니다. 저장소를 등록하면 로봇이 한 대씩 배치됩니다.</p>}
        {s.repos.map((r) => { const w = f.workers.find((x) => x.id === r.id); return w && <Row key={r.id} f={f} w={w} r={r} open={(n) => pull(r.id, n)} />; })}
        {s.repos.length < 8 && <Register f={f} />}
      </section>
      {s.log.length > 0 && (
        <section>
          <h2>작업 일지</h2>
          <ol className="log">{s.log.slice(0, 6).map((l) => <li key={l.id}><time dateTime={l.at}>{when(l.at)}</time><span className={l.bad ? 'bad' : ''}><strong>{l.name}</strong>{l.text}</span></li>)}</ol>
        </section>
      )}
      {sel && (
        <section>
          <h2>일 맡기기</h2>
          <button type="button" className="go wide" disabled={!sel.canDeploy} onClick={() => order(sel.id)}><strong>{sel.name}</strong> 배포하기</button>
          {sel.ready && !sel.canDeploy && !sel.error && <p className="note">이 저장소에는 직접 실행할 수 있는 워크플로가 없습니다.</p>}
          {s.demo && <><p className="note">움직임을 확인하는 테스트 이벤트</p><div className="tests">{DEMO.filter(([t]) => tests || (t !== 'push' && t !== 'cifail')).map(([t, label]) => <button key={t} type="button" className="ghost" onClick={() => void api.demo(t, sel.id).catch(() => {})}>{label}</button>)}</div></>}
          <button type="button" className="link" onClick={() => remove(sel.id)} aria-label={`${sel.name} 저장소 빼기`}>저장소 빼기</button>
        </section>
      )}
    </div>
  );
};
