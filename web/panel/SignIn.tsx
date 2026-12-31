import type { CSSProperties } from 'react';
import { words, type Words } from '../../shared/text.ts';
import type { Gate } from '../engine/factory.ts';
import { show, t } from '../lang.ts';

export type Trouble = '' | 'cancelled' | 'failed' | 'offline';
const WORDS: Record<Trouble, Words> = {
  '': words('You will go to GitHub to sign in. You then see only the repositories you are an admin of.', 'GitHub 로그인 화면으로 이동합니다. 로그인하면 내가 admin인 저장소만 보입니다.'),
  cancelled: words('Sign-in was cancelled on GitHub. Please try again.', 'GitHub에서 로그인을 취소했습니다. 다시 시도해 주세요.'),
  failed: words('Sign-in did not finish. Please try again.', '로그인을 마치지 못했습니다. 다시 시도해 주세요.'),
  offline: words('Cannot reach the server. Reload the page in a moment.', '서버에 연결할 수 없습니다. 잠시 뒤 새로고침해 주세요.'),
};
export const SignIn = ({ gate, trouble, style }: { gate: Gate; trouble: Trouble; style: CSSProperties }) => {
  const label = { check: t('Checking with GitHub', 'GitHub에서 확인하는 중'), in: t('Going in', '들어가는 중'), leave: t('Leaving', '나가는 중') }[gate as string];
  return (
    <section className="signin" aria-labelledby="signin-title" style={style}>
      <h2 id="signin-title">{t('Sign in', '로그인')}</h2>
      <p>{t('Watch and handle your repositories’ deploys and PRs in a factory.', '저장소의 배포와 PR을 공장에서 보고 처리합니다.')}</p>
      {label ? <button type="button" className="go wide" disabled>{label}</button> : <a className="go wide" href="/auth/login">{t('Sign in with GitHub', 'GitHub로 로그인')}</a>}
      <p aria-live="polite" className={`note${trouble && !label ? ' bad' : ''}`}>{label ? '' : show(WORDS[trouble])}</p>
    </section>
  );
};
