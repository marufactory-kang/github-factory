import type { CSSProperties } from 'react';
import type { Gate } from '../engine/factory.ts';

export type Trouble = '' | 'cancelled' | 'failed' | 'offline';
const WORDS: Record<Trouble, string> = {
  '': 'GitHub 로그인 화면으로 이동합니다. 로그인하면 내가 admin인 저장소만 보입니다.',
  cancelled: 'GitHub에서 로그인을 취소했습니다. 다시 시도해 주세요.',
  failed: '로그인을 마치지 못했습니다. 다시 시도해 주세요.',
  offline: '서버에 연결할 수 없습니다. 잠시 뒤 새로고침해 주세요.',
};
export const SignIn = ({ gate, trouble, style }: { gate: Gate; trouble: Trouble; style: CSSProperties }) => {
  const label = { check: 'GitHub에서 확인하는 중', in: '들어가는 중', leave: '나가는 중' }[gate as string];
  return (
    <section className="signin" aria-labelledby="signin-title" style={style}>
      <h2 id="signin-title">로그인</h2>
      <p>저장소의 배포와 PR을 공장에서 보고 처리합니다.</p>
      {label ? <button type="button" className="go wide" disabled>{label}</button> : <a className="go wide" href="/auth/login">GitHub로 로그인</a>}
      <p aria-live="polite" className={`note${trouble && !label ? ' bad' : ''}`}>{label ? '' : WORDS[trouble]}</p>
    </section>
  );
};
