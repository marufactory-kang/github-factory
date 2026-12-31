import { useEffect, useRef } from 'react';
import type { Pull, Repo } from '../../shared/types.ts';
import { PULL_WORD } from '../engine/factory.ts';
import { show, t } from '../lang.ts';
import { Steps, type Step } from './Steps.tsx';

const stepsOf = (p: Pull): Step[] => {
  const test = p.status === 'ci' || p.status === 'cifail', merge = p.status === 'merge';
  return [
    !p.hasCi ? { name: t('CI tests', 'CI 테스트'), note: t('None in this repository', '이 저장소에는 없음'), state: 'skip' } : { name: t('CI tests', 'CI 테스트'), note: p.status === 'ci' ? t('Running', '진행 중') : p.status === 'cifail' ? t('Failed', '실패') : t('Passed', '통과'), state: test ? 'now' : 'done' },
    { name: t('Review', '사람 리뷰'), note: test ? '' : merge ? t('Approved', '승인') : p.status === 'fix' ? t('Changes requested', '변경 요청') : p.round > 1 ? t('Waiting again after changes', '수정 후 다시 대기') : t('Waiting', '기다리는 중'), state: test ? 'later' : merge ? 'done' : 'now' },
    { name: t('Merge', '머지'), note: merge ? t('Waiting', '기다리는 중') : '', state: merge ? 'now' : 'later' },
  ];
};
export const PullSheet = ({ list, at, pick, close }: { list: { repo: Repo; p: Pull }[]; at: { repo: number; n: number }; pick: (repo: number, n: number) => void; close: () => void }) => {
  const head = useRef<HTMLHeadingElement>(null), { repo, p } = list.find((x) => x.repo.id === at.repo && x.p.n === at.n) ?? list[0]!;
  useEffect(() => head.current?.focus(), [repo.id, p.n]);
  return (
    <div className="home">
      <section>
        <h2>{t('Open PRs', '열린 PR')}</h2>
        {list.map((x) => <button key={`${x.repo.id}-${x.p.n}`} type="button" className={`item${x.p === p ? ' picked' : ''}`} aria-pressed={x.p === p} onClick={() => pick(x.repo.id, x.p.n)}><strong>{x.repo.name}</strong><span>#{x.p.n}</span><span className="right">{show(PULL_WORD[x.p.status])}</span></button>)}
      </section>
      <section className="sheet" aria-labelledby="pull-title" onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
        <div><h2 id="pull-title" ref={head} tabIndex={-1}>{t('PR review', 'PR 검토서')}</h2><p><strong>{repo.name}</strong> <span className="soft">PR #{p.n}</span></p><p className="title">{p.title}</p><p className="fine">{t(`${p.from} into ${p.base}`, `${p.from}에서 ${p.base}으로`)}</p></div>
        <Steps title={t('Steps', '검수 순서')} list={stepsOf(p)} />
        {p.status === 'fix' && <p className="fine">{p.hasCi ? t('When the author pushes changes, CI runs again and it moves back to Review.', '작성자가 수정 커밋을 올리면 CI 테스트를 다시 하고 리뷰 칸으로 옮깁니다.') : t('When the author pushes changes, it moves back to Review.', '작성자가 수정 커밋을 올리면 리뷰 칸으로 옮깁니다.')}</p>}
        <div className="acts"><button type="button" className="ghost" onClick={close}>{t('Close', '닫기')}</button><a className="go" href={p.url} target="_blank" rel="noreferrer">{p.status === 'review' ? t('Review on GitHub', 'GitHub에서 리뷰하기') : p.status === 'merge' ? t('Merge on GitHub', 'GitHub에서 머지하기') : t('View on GitHub', 'GitHub에서 보기')}</a></div>
      </section>
    </div>
  );
};
