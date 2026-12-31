// The log of a deploy. GitHub hands out what a step wrote once the step has ended, so finished steps are added one after another
// while the running one shows how long it has been at it.
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { LogStep, Repo, Run, RunLog, RunState, StepLog } from '../../shared/types.ts';
import type { Text } from '../../shared/text.ts';
import { api, messageOf } from '../api.ts';
import { show, t } from '../lang.ts';

const SOON = 2500, LATER = 10_000, TRIES = 6;
const active = (s: RunState) => s === 'queued' || s === 'waiting' || s === 'running';
const ended = (s: LogStep) => s.state === 'ok' || s.state === 'bad' || s.state === 'stop';
const lasted = (ms: number) => { const s = Math.max(0, Math.round(ms / 1000)), two = (n: number) => String(n).padStart(2, '0'); return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
const took = (s: LogStep) => (s.from && s.to ? lasted(Date.parse(s.to) - Date.parse(s.from)) : '');
const STATE = (s: RunState) => ({ queued: t('Waiting to start', '시작 대기 중'), waiting: t('Waiting for approval on GitHub', 'GitHub에서 승인 대기 중'), running: t('Running', '진행 중'), ok: t('Finished', '완료'), bad: t('Failed', '실패'), cancelled: t('Cancelled', '취소됨') })[s];
const when = (iso: string) => { const d = new Date(iso), time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; return d.toDateString() === new Date().toDateString() ? time : `${d.getMonth() + 1}/${d.getDate()} ${time}`; };
const nameOf = (r: Run) => `${r.target ? `${r.target} ` : ''}${r.ref} ${when(r.at)} ${STATE(r.state)}`;

/** `gone`: GitHub has no log for it. Left out while it may still come. */
type Got = StepLog | 'gone' | undefined;
const Wrote = memo(({ log }: { log: Got }) => {
  if (!log) return <p>{t('Getting the log.', '로그를 가져오는 중입니다.')}</p>;
  if (log === 'gone') return <p>{t('GitHub has no log for this step.', 'GitHub에 이 단계의 로그가 없습니다.')}</p>;
  return <>{log.cut && <p>{t('Only the end is shown. The whole log is on GitHub.', '뒷부분만 표시합니다. 전체 로그는 GitHub에 있습니다.')}</p>}{log.lines.length ? <pre>{log.lines.map(([kind, text], i) => (kind ? <span key={i} className={kind}>{`${text}\n`}</span> : `${text}\n`))}</pre> : <p>{t('It wrote nothing.', '출력이 없습니다.')}</p>}</>;
});

export const LogSheet = ({ repo, at, pick, wide, widen, close }: { repo: Repo; at: string; pick: (key: string) => void; wide: boolean; widen: () => void; close: () => void }) => {
  const runs = repo.runs.filter((r) => r.kind === 'deploy').sort((a, b) => b.at.localeCompare(a.at)), run = runs.find((r) => r.key === at);
  const [info, setInfo] = useState<(RunLog & { ahead: number }) | null>(null), [logs, setLogs] = useState<ReadonlyMap<string, Got>>(new Map()), [error, setError] = useState<Text>(''), [, tick] = useState(0);
  const head = useRef<HTMLHeadingElement>(null), box = useRef<HTMLDivElement>(null), follow = useRef(true), touched = useRef(false);
  useEffect(() => head.current?.focus(), []);

  const attempt = run?.attempt ?? 1;
  useEffect(() => {
    let on = true, timer = 0;
    const got = new Map<string, Got>(), tries = new Map<string, number>();
    setInfo(null); setLogs(new Map()); setError(''); follow.current = true; touched.current = false;
    const look = async () => {
      let wait = SOON;
      if (!document.hidden) try {
        const next = await api.runLog(repo.id, at);
        if (!on) return;
        setInfo({ ...next, ahead: Date.now() - Date.parse(next.now) }); setError('');
        const want = next.jobs.flatMap((j) => j.steps.filter((s) => ended(s) && !got.has(`${j.id}/${s.n}`)).map((s) => ({ job: j.id, s }))).sort((a, b) => Number(b.s.state === 'bad') - Number(a.s.state === 'bad'));
        while (want.length) {
          await Promise.all(want.splice(0, 4).map(async ({ job, s }) => {
            const id = `${job}/${s.n}`, log = await api.stepLog(repo.id, job, s.n);
            if (log) got.set(id, log); else { const n = (tries.get(id) ?? 0) + 1; tries.set(id, n); if (n >= TRIES) got.set(id, 'gone'); } // it can take a moment after the step has ended
          }));
          if (!on) return;
          setLogs(new Map(got));
        }
        if (!active(next.state) && next.jobs.every((j) => j.steps.every((s) => !ended(s) || got.has(`${j.id}/${s.n}`)))) return; // all there is
      } catch (e) { if (!on) return; setError(messageOf(e)); wait = LATER; }
      timer = window.setTimeout(look, wait);
    };
    void look();
    return () => { on = false; clearTimeout(timer); };
  }, [repo.id, at, attempt]);

  const going = !info || active(info.state);
  useEffect(() => { if (!going) return; const i = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(i); }, [going]);

  // The newest lines stay in view, or the end of the step that failed, until the reader scrolls away.
  const part = (id: string) => box.current?.querySelector<HTMLElement>(`[data-step="${id}"]`);
  const bad = info?.jobs.flatMap((j) => j.steps.filter((s) => s.state === 'bad').map((s) => `${j.id}/${s.n}`))[0];
  useLayoutEffect(() => {
    const el = box.current, failed = bad && part(bad);
    if (el && follow.current) el.scrollTop = failed ? failed.offsetTop + failed.offsetHeight - el.clientHeight + 8 : el.scrollHeight;
  }, [info, logs, bad, wide]);
  const hand = () => { touched.current = true; };
  const jump = (id: string) => { const to = part(id); if (!to) return; follow.current = false; touched.current = true; box.current!.scrollTop = to.offsetTop; };

  const now = Date.now() - (info?.ahead ?? 0), jobs = info?.jobs ?? [], many = jobs.length > 1, passed = jobs.flatMap((j) => j.steps).filter((s) => s.state === 'skip').length;
  const note = (s: LogStep) => (s.state === 'run' ? (s.from ? lasted(now - Date.parse(s.from)) : '') : s.state === 'bad' ? t(`Failed ${took(s)}`, `실패 ${took(s)}`) : s.state === 'stop' ? t('Cancelled', '취소됨') : took(s));
  return (
    <section className="sheet run" aria-labelledby="log-title" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
      <div>
        <h2 id="log-title" ref={head} tabIndex={-1}>{t('Deploy log', '배포 로그')}</h2>
        <p><strong>{repo.name}</strong> <span className="soft">{run && `${run.target} ${run.ref}`}</span></p>
        <p className={`fine${info?.state === 'bad' ? ' bad' : ''}`} role="status">{info ? STATE(info.state) : t('Reading from GitHub.', 'GitHub에서 불러오는 중입니다.')}</p>
      </div>
      {runs.length > 1 && run && <label className="label">{t('Deploy', '배포')}<select value={at} onChange={(e) => pick(e.target.value)}>{runs.map((r) => <option key={r.key} value={r.key}>{nameOf(r)}</option>)}</select></label>}
      {error && <p className="fine bad" role="alert">{show(error)}</p>}
      {jobs.map((j) => (
        <div key={j.id} className="steps"><h3>{many ? j.name : t('Steps', '작업 순서')}</h3><ol>{j.steps.filter((s) => s.state !== 'skip').map((s) => {
          const look = { ok: 'done', bad: 'failed', stop: 'later', run: 'now', wait: 'later', skip: 'skip' }[s.state];
          return <li key={s.n} className={look}><span aria-hidden="true" /><span>{s.state === 'wait' ? s.name : <button type="button" onClick={() => jump(`${j.id}/${s.n}`)}>{s.name}</button>}</span><span>{note(s)}</span></li>;
        })}</ol></div>
      ))}
      {passed > 0 && <p className="fine passed">{t(`${passed} skipped`, `건너뛴 단계 ${passed}개`)}</p>}
      {jobs.some((j) => j.steps.length > 0) && (
        <div className="console" ref={box} tabIndex={0} role="region" aria-label={t('Log', '로그')} onWheel={hand} onTouchMove={hand} onPointerDown={hand} onKeyDown={hand} onScroll={() => { const el = box.current!; if (touched.current) follow.current = !bad && el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}>
          {jobs.flatMap((j) => j.steps.filter((s) => s.state === 'run' || ended(s)).map((s) => (
            <div key={`${j.id}/${s.n}`} data-step={`${j.id}/${s.n}`}>
              <h4 className={s.state === 'bad' ? 'bad' : ''}><span>{many ? `${j.name}: ${s.name}` : s.name}</span><span>{note(s)}</span></h4>
              {s.state === 'run' ? <p>{t('Running. The log appears when this step ends.', '실행 중입니다. 이 단계가 끝나면 로그가 나옵니다.')}</p> : <Wrote log={logs.get(`${j.id}/${s.n}`)} />}
            </div>
          )))}
        </div>
      )}
      <button type="button" className="link widen" aria-pressed={wide} onClick={widen}>{wide ? t('Narrow view', '좁게 보기') : t('Wide view', '넓게 보기')}</button>
      <div className="acts"><button type="button" className="ghost" onClick={close}>{t('Close', '닫기')}</button>{(info?.url ?? run?.url) && <a className="go" href={info?.url ?? run?.url} target="_blank" rel="noreferrer">{t('View on GitHub', 'GitHub에서 보기')}</a>}</div>
    </section>
  );
};
