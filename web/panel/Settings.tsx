// Which repositories the factory looks after, and the language of the page.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { Snapshot } from '../../shared/types.ts';
import type { Text } from '../../shared/text.ts';
import { api, messageOf } from '../api.ts';
import type { Factory } from '../engine/factory.ts';
import { language, LANGS, setLanguage, show, t } from '../lang.ts';

const Register = ({ f }: { f: Factory }) => {
  const [name, setName] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState<Text>('');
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
        <label>{t('Repository name', '저장소 이름')}<input type="text" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder={t('e.g. owner/repo', '예: owner/repo')} autoComplete="off" autoCapitalize="off" spellCheck={false} aria-describedby="add-note" /></label>
        <button type="submit" className="ghost" disabled={busy}>{busy ? t('Checking', '확인 중') : t('Add', '등록')}</button>
      </form>
      <p id="add-note" aria-live="polite" className={`note${error ? ' bad' : ''}`}>{show(error) || t('You can add and see only repositories you are an admin of.', '내가 admin인 저장소만 등록하고 볼 수 있습니다.')}</p>
    </>
  );
};

export const Settings = ({ f, s, remove, close }: { f: Factory; s: Snapshot; remove: (repo: number) => void; close: () => void }) => {
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);
  return (
    <section className="sheet" aria-labelledby="settings-title" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
      <h2 id="settings-title" ref={head} tabIndex={-1}>{t('Settings', '설정')}</h2>
      <div className="repos">
        <h3>{t('Repositories', '등록한 저장소')}</h3>
        {s.repos.length ? <ul>{s.repos.map((r) => <li key={r.id}><span className="grow"><strong>{r.name}</strong><span>{r.full.split('/')[0]}</span></span><button type="button" className="ghost small" onClick={() => remove(r.id)} aria-label={t(`Remove ${r.name}`, `${r.name} 빼기`)}>{t('Remove', '빼기')}</button></li>)}</ul> : <p className="fine">{t('No repositories yet.', '아직 등록한 저장소가 없습니다.')}</p>}
      </div>
      {s.repos.length < 8 ? <div className="repos"><h3>{t('Add a repository', '저장소 등록')}</h3><Register f={f} /></div> : <p className="fine">{t('You can add up to 8 repositories. Remove one to add another.', '저장소는 8개까지 등록할 수 있습니다. 새로 등록하려면 하나를 빼 주세요.')}</p>}
      <fieldset className="repos">
        <legend><h3>{t('Language', '언어')}</h3></legend>
        <div className="radios">{LANGS.map(([value, name]) => <label key={value} lang={value} className={value === language() ? 'on' : ''}><input type="radio" name="language" value={value} checked={value === language()} onChange={() => setLanguage(value)} />{name}</label>)}</div>
      </fieldset>
      <div className="acts"><button type="button" className="ghost" onClick={close}>{t('Close', '닫기')}</button></div>
    </section>
  );
};
