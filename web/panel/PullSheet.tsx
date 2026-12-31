import { useEffect, useRef } from 'react';
import type { Pull, Repo } from '../../shared/types.ts';
import { PULL_WORD } from '../engine/factory.ts';
import { Steps, type Step } from './Steps.tsx';

const stepsOf = (p: Pull): Step[] => {
  const test = p.status === 'ci' || p.status === 'cifail', merge = p.status === 'merge';
  return [
    !p.hasCi ? { name: 'CI 테스트', note: '이 저장소에는 없음', state: 'skip' } : { name: 'CI 테스트', note: p.status === 'ci' ? '진행 중' : p.status === 'cifail' ? '실패' : '통과', state: test ? 'now' : 'done' },
    { name: '사람 리뷰', note: test ? '' : merge ? '승인' : p.status === 'fix' ? '변경 요청' : p.round > 1 ? '수정 후 다시 대기' : '기다리는 중', state: test ? 'later' : merge ? 'done' : 'now' },
    { name: '머지', note: merge ? '기다리는 중' : '', state: merge ? 'now' : 'later' },
  ];
};
export const PullSheet = ({ list, at, pick, close }: { list: { repo: Repo; p: Pull }[]; at: { repo: number; n: number }; pick: (repo: number, n: number) => void; close: () => void }) => {
  const head = useRef<HTMLHeadingElement>(null), { repo, p } = list.find((x) => x.repo.id === at.repo && x.p.n === at.n) ?? list[0]!;
  useEffect(() => head.current?.focus(), [repo.id, p.n]);
  return (
    <div className="home">
      <section>
        <h2>열린 PR</h2>
        {list.map((x) => <button key={`${x.repo.id}-${x.p.n}`} type="button" className={`item${x.p === p ? ' picked' : ''}`} aria-pressed={x.p === p} onClick={() => pick(x.repo.id, x.p.n)}><strong>{x.repo.name}</strong><span>#{x.p.n}</span><span className="right">{PULL_WORD[x.p.status]}</span></button>)}
      </section>
      <section className="sheet" aria-labelledby="pull-title" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
        <div><h2 id="pull-title" ref={head} tabIndex={-1}>PR 검토서</h2><p><strong>{repo.name}</strong> <span className="soft">PR #{p.n}</span></p><p className="title">{p.title}</p><p className="fine">{p.from}에서 {p.base}으로</p></div>
        <Steps title="검수 순서" list={stepsOf(p)} />
        {p.status === 'fix' && <p className="fine">작성자가 수정 커밋을 올리면 {p.hasCi ? 'CI 테스트를 다시 하고 ' : ''}리뷰 칸으로 옮깁니다.</p>}
        <div className="acts"><button type="button" className="ghost" onClick={close}>닫기</button><a className="go" href={p.url} target="_blank" rel="noreferrer">GitHub에서 {p.status === 'review' ? '리뷰하기' : p.status === 'merge' ? '머지하기' : '보기'}</a></div>
      </section>
    </div>
  );
};
