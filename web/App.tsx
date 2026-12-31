import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { api, listen } from './api.ts';
import { language, onLanguage, t } from './lang.ts';
import { deployAt, Factory } from './engine/factory.ts';
import { Stage } from './scene/Stage.tsx';
import { Home } from './panel/Home.tsx';
import { IssueSheet } from './panel/IssueSheet.tsx';
import { LogSheet } from './panel/LogSheet.tsx';
import { OrderSheet } from './panel/OrderSheet.tsx';
import { PullSheet } from './panel/PullSheet.tsx';
import { RemoveSheet } from './panel/RemoveSheet.tsx';
import { Settings } from './panel/Settings.tsx';
import { SignIn, type Trouble } from './panel/SignIn.tsx';

type Open = { what: 'settings' } | { what: 'order' | 'issue' | 'remove'; repo: number } | { what: 'log'; repo: number; key: string } | { what: 'pull'; repo: number; n: number } | null;
const factory = new Factory();

export const App = () => {
  useSyncExternalStore(factory.subscribe, factory.read); useSyncExternalStore(onLanguage, language);
  const [open, setOpen] = useState<Open>(null), [trouble, setTrouble] = useState<Trouble>(''), [lost, setLost] = useState(false), [inside, setInside] = useState(false), [stuck, setStuck] = useState(false), [wide, setWide] = useState(false);
  const back = useRef<HTMLElement | null>(null), home = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const stop = factory.mount(), told = new URLSearchParams(location.search).get('login');
    if (told) history.replaceState(null, '', '/');
    let alive = true;
    api.me().then((login) => {
      if (!alive) return;
      if (!login && (told === 'cancelled' || told === 'failed')) setTrouble(told);
      factory.start(login, told === 'done'); setInside(!!login);
    }, () => { if (alive) { setTrouble('offline'); factory.start('', false); } });
    return () => { alive = false; stop(); };
  }, []);
  useEffect(() => {
    if (!inside) return;
    return listen({ news: (s) => factory.sync(s), lost: setLost, out: () => { setInside(false); setOpen(null); factory.drop(); } });
  }, [inside]);
  const entered = !factory.gate;
  useEffect(() => { if (entered && factory.fresh) home.current?.focus({ preventScroll: true }); }, [entered]);

  const show = (next: Open) => { if (!open) back.current = document.activeElement as HTMLElement | null; setOpen(next); };
  const shut = (to = '') => { setOpen(null); requestAnimationFrame(() => (document.getElementById(to) ?? (back.current?.isConnected ? back.current : home.current))?.focus({ preventScroll: true })); };
  const signOut = async () => {
    setStuck(false); setInside(false); // stop listening first: the server closes the line, which would skip the walk out
    try { await api.logout(); } catch { setStuck(true); setInside(true); return; } // still signed in, so stay and say so
    setOpen(null); await factory.leave();
  };

  const s = factory.snap, cam = factory.camera(), pulls = s?.repos.flatMap((r) => r.pulls.map((p) => ({ repo: r, p }))) ?? [];
  const chosen = open && 'repo' in open && s?.repos.find((r) => r.id === open.repo);
  const gone = (open?.what === 'order' || open?.what === 'issue' || open?.what === 'remove' || open?.what === 'log') && !!s && !chosen; // someone took the repository out meanwhile
  useEffect(() => { if (gone) { if (open?.what === 'remove') setOpen({ what: 'settings' }); else shut(); } }, [gone]);
  // A robot at work on a deploy, or stuck with one, opens its log.
  const press = (id: number) => { factory.selected = id; factory.up(); const r = s?.repos.find((x) => x.id === id), run = r && deployAt(r); if (run) show({ what: 'log', repo: id, key: run.key }); else if (open) shut(); };
  return (
    <div className={`page${factory.paused ? ' paused' : ''}`}>
      <Stage f={factory} cam={cam} pick={factory.gate || (open && open.what !== 'log') ? undefined : press} lost={lost} pulls={pulls.length} openPulls={() => { const first = pulls.find((x) => x.p.status === 'review') ?? pulls[0]; if (first) show({ what: 'pull', repo: first.repo.id, n: first.p.n }); }} />
      <main className={`panel${wide && open?.what === 'log' && chosen ? ' wide' : ''}`} style={{ justifyContent: factory.gate ? 'center' : 'flex-start' }}>
        {factory.gate ? (factory.gate === 'wait' ? null : <SignIn gate={factory.gate} trouble={trouble} style={cam.signIn} />)
          : !s ? <p className="hint" role="status">{t('Loading the factory.', '공장 상태를 불러오는 중입니다.')}</p>
          : open?.what === 'order' && chosen ? <OrderSheet key={chosen.id} repo={chosen} by={s.me} close={shut} sent={(key) => { if (key) setOpen({ what: 'log', repo: chosen.id, key }); else shut(); }} />
          : open?.what === 'log' && chosen ? <LogSheet key={chosen.id} repo={chosen} at={open.key} pick={(key) => setOpen({ what: 'log', repo: chosen.id, key })} wide={wide} widen={() => setWide(!wide)} close={shut} />
          : open?.what === 'issue' && chosen ? <IssueSheet key={chosen.id} repo={chosen} by={s.me} jira={s.jira} close={shut} />
          : open?.what === 'remove' && chosen ? <RemoveSheet key={chosen.id} repo={chosen} close={() => setOpen({ what: 'settings' })} />
          : open?.what === 'settings' ? <Settings f={factory} s={s} remove={(repo) => setOpen({ what: 'remove', repo })} close={() => shut('settings')} />
          : open?.what === 'pull' && pulls.length ? <PullSheet list={pulls} at={open} pick={(repo, n) => setOpen({ what: 'pull', repo, n })} close={shut} />
          : <Home f={factory} s={s} heading={home} stuck={stuck} signOut={signOut} order={(repo) => show({ what: 'order', repo })} log={(repo, key) => show({ what: 'log', repo, key })} issue={(repo) => show({ what: 'issue', repo })} settings={() => show({ what: 'settings' })} pull={(repo, n) => show({ what: 'pull', repo, n })} />}
      </main>
    </div>
  );
};
