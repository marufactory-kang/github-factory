import { useState, type RefObject } from 'react';
import type { Repo, Snapshot } from '../../shared/types.ts';
import { words, type Text } from '../../shared/text.ts';
import { api, messageOf } from '../api.ts';
import { byName, deployAt, failedRun, PULL_WORD, type Factory, type Worker } from '../engine/factory.ts';
import { show, t } from '../lang.ts';
import { Robot } from '../scene/Figures.tsx';

const when = (iso: string) => {
  const d = new Date(iso), days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return days < 1 ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : days === 1 ? t('Yesterday', '어제') : `${d.getMonth() + 1}/${d.getDate()}`;
};
/** What one repository needs right now, in a few words. */
const statusOf = (w: Worker, r: Repo): [string, boolean] => {
  if (r.error) return [show(r.error), true];
  if (!r.ready) return [t('Loading from GitHub', 'GitHub에서 불러오는 중'), false];
  if (w.task) return [show(w.task), w.kind === 'fail' || w.ci === 'bad'];
  if (w.mode !== 'idle') return [t('Going back to charge', '충전실로 가는 중'), false];
  const failed = failedRun(r), p = (['review', 'merge', 'fix', 'ci'] as const).map((st) => r.pulls.filter((x) => x.status === st)).find((l) => l.length);
  if (failed) return [failed.kind === 'deploy' ? t('Deploy failed', '배포 실패') : failed.pr ? t(`PR #${failed.pr} tests failed`, `PR #${failed.pr} 테스트 실패`) : t(`${failed.ref} push tests failed`, `${failed.ref} 푸시 테스트 실패`), true];
  return p ? [p.length > 1 ? t(`${p.length} PRs: ${PULL_WORD[p[0]!.status].en}`, `PR ${p.length}건 ${PULL_WORD[p[0]!.status].ko}`) : `PR #${p[0]!.n} ${show(PULL_WORD[p[0]!.status])}`, false] : [t('Charging', '충전 중'), false];
};

const Row = ({ f, w, r, open, log }: { f: Factory; w: Worker; r: Repo; open: (n: number) => void; log: (key: string) => void }) => {
  const [asked, setAsked] = useState(''), [error, setError] = useState<Text>('');
  const [status, red] = statusOf(w, r), picked = f.selected === r.id, failed = failedRun(r), at = failed && `${failed.key}/${failed.attempt}`, going = failed ? undefined : deployAt(r), turn = r.pulls.find((p) => p.status === 'review') ?? r.pulls.find((p) => p.status === 'merge');
  const again = async () => { setAsked(at!); setError(''); try { await api.rerun(r.id, failed!.key); } catch (e) { setAsked(''); setError(messageOf(e)); } };
  return (
    <>
      <div className={`row${picked ? ' picked' : ''}`}>
        <button type="button" className="who" aria-pressed={picked} onClick={() => { f.selected = r.id; f.up(); }}>
          <svg width="30" height="44" viewBox="-15 -64 30 66" aria-hidden="true"><Robot w={{ tone: w.tone[0], dark: w.tone[1], eyes: true, shut: false, tool: false, sheet: false }} /></svg>
          <span className="grow"><strong>{r.name}</strong><span className={red ? 'bad' : ''}>{status}</span></span>
          {!failed && !going && !turn && <span className="room">{show(f.room(w))}</span>}
        </button>
        {failed ? <button type="button" className="again" disabled={asked === at} onClick={again} aria-label={t(`Rerun ${r.name}`, `${r.name} 다시 실행`)}>{asked === at ? t('Requested', '요청함') : t('Rerun', '다시 실행')}</button>
          : going ? <button type="button" className="ghost small" onClick={() => log(going.key)} aria-label={t(`Deploy log of ${r.name}`, `${r.name} 배포 로그`)}>{t('Log', '로그')}</button>
          : turn ? <button type="button" className="ghost small" onClick={() => open(turn.n)} aria-label={turn.status === 'merge' ? t(`Merge ${r.name} PR #${turn.n}`, `${r.name} PR #${turn.n} 머지하기`) : t(`Review ${r.name} PR #${turn.n}`, `${r.name} PR #${turn.n} 리뷰하기`)}>{turn.status === 'merge' ? t('Merge', '머지하기') : t('Review', '리뷰하기')}</button> : null}
      </div>
      {error && <p className="note bad" role="alert">{show(error)}</p>}
    </>
  );
};

const DEMO = [['fail', words('Fail deploy', '배포 실패')], ['pr', words('Open PR', 'PR 열림')], ['issue', words('Open issue', '이슈 등록')], ['next', words('Move PR on', '리뷰 진행')], ['push', words('Push', 'develop 푸시')], ['cifail', words('Fail CI', 'CI 실패')]] as const;

export const Home = ({ f, s, heading, stuck, signOut, settings, order, log, issue, pull }: { f: Factory; s: Snapshot; heading: RefObject<HTMLHeadingElement | null>; stuck: boolean; signOut: () => void; order: (repo: number) => void; log: (repo: number, key: string) => void; issue: (repo: number) => void; settings: () => void; pull: (repo: number, n: number) => void }) => {
  const sel = s.repos.find((r) => r.id === f.selected), tests = !!sel?.runs.some((r) => r.kind === 'ci'), last = sel && (deployAt(sel) ?? sel.runs.filter((r) => r.kind === 'deploy').sort((a, b) => b.at.localeCompare(a.at))[0]);
  return (
    <div className="home" style={f.fresh ? { animation: 'show .7s ease-out' } : undefined}>
      <section>
        <div className="top"><h2 ref={heading} tabIndex={-1}>{t('Robots', '담당자')}</h2><div className="links"><button type="button" id="settings" className="link" onClick={settings}>{t('Settings', '설정')}</button><button type="button" className="link" onClick={signOut}>{t('Sign out', '로그아웃')}</button></div></div>
        {stuck && <p className="note bad" role="alert">{t('Could not sign out. You are still signed in. Try again in a moment.', '로그아웃하지 못했습니다. 아직 로그인된 상태입니다. 잠시 뒤 다시 시도해 주세요.')}</p>}
        {!s.repos.length && <><p className="hint">{t('No repositories yet. Add one and it gets a robot of its own.', '아직 담당할 저장소가 없습니다. 저장소를 등록하면 로봇이 한 대씩 배치됩니다.')}</p><button type="button" className="go wide first" onClick={settings}>{t('Add a repository', '저장소 등록하기')}</button></>}
        {byName(s.repos).map((r) => { const w = f.workers.find((x) => x.id === r.id); return w && <Row key={r.id} f={f} w={w} r={r} open={(n) => pull(r.id, n)} log={(key) => log(r.id, key)} />; })}
      </section>
      {s.log.length > 0 && (
        <section>
          <h2>{t('Work log', '작업 일지')}</h2>
          <ol className="log">{s.log.slice(0, 6).map((l) => <li key={l.id}><time dateTime={l.at}>{when(l.at)}</time><span className={l.bad ? 'bad' : ''}><strong>{l.name}</strong>{show(l.text)}</span></li>)}</ol>
        </section>
      )}
      {sel && (
        <section>
          <h2>{t('Give work', '일 맡기기')}</h2>
          <button type="button" className="go wide" disabled={!sel.canDeploy} onClick={() => order(sel.id)}>{t('Deploy', '')} <strong>{sel.name}</strong> {t('', '배포하기')}</button>
          {sel.ready && !sel.canDeploy && !sel.error && <p className="note">{t('This repository has no workflow that can be started by hand.', '이 저장소에는 직접 실행할 수 있는 워크플로가 없습니다.')}</p>}
          {last && <button type="button" className="ghost wide next" onClick={() => log(sel.id, last.key)}>{t('View the deploy log', '배포 로그 보기')}</button>}
          <button type="button" className="ghost wide next" onClick={() => issue(sel.id)}>{t('Create an issue', '이슈 생성하기')}</button>
          {s.demo && <><p className="note">{t('Test events, to see things move', '움직임을 확인하는 테스트 이벤트')}</p><div className="tests">{DEMO.filter(([what]) => tests || (what !== 'push' && what !== 'cifail')).map(([what, label]) => <button key={what} type="button" className="ghost" onClick={() => void api.demo(what, sel.id).catch(() => {})}>{show(label)}</button>)}</div></>}
        </section>
      )}
    </div>
  );
};
