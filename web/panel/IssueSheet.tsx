// Makes a GitHub issue: from a Jira card, whose text can be checked first, or written by hand.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { IssueDraft, Repo } from '../../shared/types.ts';
import type { Text } from '../../shared/text.ts';
import { api, messageOf } from '../api.ts';
import { show, t } from '../lang.ts';

const Out = ({ url, children }: { url: string; children: string }) => <a href={url} target="_blank" rel="noreferrer">{children}</a>;

export const IssueSheet = ({ repo, by, jira, close }: { repo: Repo; by: string; jira: boolean; close: () => void }) => {
  const [card, setCard] = useState(''), [draft, setDraft] = useState<IssueDraft | null>(null), [title, setTitle] = useState(''), [body, setBody] = useState('');
  const [made, setMade] = useState<{ n: number; url: string } | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState<Text>('');
  const head = useRef<HTMLHeadingElement>(null), field = useRef<HTMLInputElement>(null), alive = useRef(true);
  // A text to check is read from the top. An empty one is typed into.
  useEffect(() => { ((!made && !draft?.key && field.current) || head.current)?.focus(); }, [draft, made]);

  const run = async (job: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError('');
    try { await job(); } catch (e) { if (alive.current) setError(messageOf(e)); }
    if (alive.current) setBusy(false);
  };
  const start = (key?: string) => run(async () => { const d = await api.card(repo.id, key); if (alive.current) { setDraft(d); setTitle(d.title); setBody(d.body); } });
  const read = (e: FormEvent) => { e.preventDefault(); if (card.trim()) void start(card); };
  useEffect(() => { alive.current = true; if (!jira) void start(); return () => { alive.current = false; }; }, []);
  const send = (e: FormEvent) => { e.preventDefault(); if (draft && title.trim()) void run(async () => { const m = await api.issue(repo.id, { key: draft.key, title, body, known: draft.same.map((i) => i.n) }); if (alive.current) setMade(m); }); };
  const back = () => { setDraft(null); setError(''); }, touched = !!draft && !made && (title !== draft.title || body !== draft.body);
  const note = (words = '') => <p aria-live="polite" className={`fine note${error ? ' bad' : ''}`}>{show(error) || words}</p>;

  return (
    <section className="sheet" aria-labelledby="issue-title" onKeyDown={(e) => { if (e.key === 'Escape' && !busy && !touched) close(); }}>
      {made ? (
        <>
          <div><h2 id="issue-title" ref={head} tabIndex={-1}>{t(`Issue #${made.n} created`, `이슈 #${made.n} 생성 완료`)}</h2><p><strong>{repo.name}</strong></p><p className="title">{title}</p></div>
          <div className="acts"><button type="button" className="ghost" onClick={close}>{t('Close', '닫기')}</button><a className="go" href={made.url} target="_blank" rel="noreferrer">{t('Open on GitHub', 'GitHub에서 보기')}</a></div>
        </>
      ) : !draft && !jira ? (
        <>
          <div><h2 id="issue-title" ref={head} tabIndex={-1}>{t('Create an issue', '이슈 생성하기')}</h2><p><strong>{repo.name}</strong></p></div>
          {note(busy ? t('Checking the repository.', '저장소를 확인하는 중입니다.') : '')}
          <div className="acts"><button type="button" className="ghost" onClick={close}>{t('Cancel', '취소')}</button>{!busy && <button type="button" className="go" onClick={() => void start()}>{t('Try again', '다시 시도')}</button>}</div>
        </>
      ) : !draft ? (
        <form onSubmit={read}>
          <div><h2 id="issue-title" ref={head} tabIndex={-1}>{t('Create an issue', '이슈 생성하기')}</h2><p><strong>{repo.name}</strong></p></div>
          <label className="label">{t('Jira card number', 'Jira 카드 번호')}<input type="text" ref={field} value={card} onChange={(e) => { setCard(e.target.value); setError(''); }} placeholder={t('e.g. ABC-123', '예: ABC-123')} autoComplete="off" autoCapitalize="characters" spellCheck={false} /></label>
          {note(busy ? t('Reading the card from Jira.', 'Jira에서 카드를 읽는 중입니다.') : t('You can check and change the text before the issue is made.', '이슈를 만들기 전에 내용을 확인하고 고칠 수 있습니다.'))}
          <div className="acts"><button type="button" className="ghost" onClick={close}>{t('Cancel', '취소')}</button><button type="submit" className="go" disabled={busy || !card.trim()}>{busy ? t('Reading', '읽는 중') : t('Read the card', '카드 불러오기')}</button></div>
          <button type="button" className="link" disabled={busy} onClick={() => void start()}>{t('Write it without a card', 'Jira 카드 없이 직접 작성')}</button>
        </form>
      ) : (
        <form onSubmit={send}>
          <div><h2 id="issue-title" ref={head} tabIndex={-1}>{draft.key ? t('Check the issue', '이슈 내용 확인') : t('Write an issue', '이슈 작성')}</h2><p><strong>{repo.name}</strong> <span className="soft">{draft.key}</span></p><p className="fine">{t(`Created as ${by}.`, `${by} 계정으로 만듭니다.`)}</p></div>
          {draft.same.length > 0 && <p className="warn" role="status">{t('This card already has an issue:', '이 카드로 만든 이슈가 이미 있습니다:')} {draft.same.slice(0, 5).map((i) => <Out key={i.n} url={i.url}>{`#${i.n}`}</Out>)}</p>}
          {draft.open && <p className="warn">{t('This repository is public. Anyone will be able to read this text.', '공개 저장소입니다. 아래 내용을 누구나 볼 수 있게 됩니다.')}</p>}
          <label className="label">{t('Title', '제목')}<input type="text" ref={field} value={title} maxLength={256} autoComplete="off" onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="label">{t('Text', '내용')}<textarea value={body} rows={12} onChange={(e) => setBody(e.target.value)} /></label>
          {note(draft.key ? t('Attachments stay in Jira.', '첨부 파일은 옮기지 않습니다. Jira 링크에서 볼 수 있습니다.') : jira ? '' : t('With Jira connected in .env, a card number can fill this in.', '.env에 Jira를 연결하면 카드 번호로 내용을 채울 수 있습니다.'))}
          <div className="acts"><button type="button" className="ghost" disabled={busy} onClick={jira ? back : close}>{jira ? t('Back', '돌아가기') : t('Cancel', '취소')}</button><button type="submit" className="go" disabled={busy || !title.trim()}>{busy ? t('Creating', '만드는 중') : draft.same.length ? t('Create another issue', '그래도 이슈 생성') : t('Create issue', '이슈 생성')}</button></div>
        </form>
      )}
    </section>
  );
};
