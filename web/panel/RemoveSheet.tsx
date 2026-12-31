// Asks once before a repository leaves the factory, because it leaves for everyone.
import { useEffect, useRef, useState } from 'react';
import type { Repo } from '../../shared/types.ts';
import type { Text } from '../../shared/text.ts';
import { api, messageOf } from '../api.ts';
import { show, t } from '../lang.ts';

export const RemoveSheet = ({ repo, close }: { repo: Repo; close: () => void }) => {
  const [busy, setBusy] = useState(false), [error, setError] = useState<Text>(''), head = useRef<HTMLHeadingElement>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; head.current?.focus(); return () => { alive.current = false; }; }, []);
  const send = async () => {
    setBusy(true); setError('');
    // The news that it is gone may arrive first and take this sheet away.
    try { await api.remove(repo.id); if (alive.current) close(); } catch (e) { if (alive.current) { setError(messageOf(e)); setBusy(false); } }
  };
  return (
    <section className="sheet" aria-labelledby="remove-title" onKeyDown={(e) => { if (e.key === 'Escape' && !busy) close(); }}>
      <div><h2 id="remove-title" ref={head} tabIndex={-1}>{t('Remove this repository?', '저장소를 뺄까요?')}</h2><p><strong>{repo.full}</strong></p></div>
      <p className="fine">{t('It leaves the factory for everyone. The repository on GitHub and any running work stay as they are, and you can add it again at any time.', '다른 접속자의 공장에서도 함께 사라집니다. GitHub 저장소와 진행 중인 작업은 그대로이고, 언제든 다시 등록할 수 있습니다.')}</p>
      {error && <p role="alert" className="fine bad">{show(error)}</p>}
      <div className="acts"><button type="button" className="ghost" disabled={busy} onClick={close}>{t('Cancel', '취소')}</button><button type="button" className="go" disabled={busy} onClick={() => void send()}>{busy ? t('Removing', '빼는 중') : t('Remove repository', '저장소 빼기')}</button></div>
    </section>
  );
};
