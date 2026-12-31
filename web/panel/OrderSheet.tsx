// The order sheet: asks exactly what the repository's workflow file asks, and shows which stations will run.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { blankValues, isEmptyPlan, isLinkOnly, isProd, planOf, STATIONS, targetOf } from '../../shared/order.ts';
import type { OrderForm, OrderInput, OrderValues, OrderWorkflow, Repo } from '../../shared/types.ts';
import type { Text } from '../../shared/text.ts';
import { api, messageOf } from '../api.ts';
import { show, t } from '../lang.ts';
import { Steps } from './Steps.tsx';

const noteOf = (wf: OrderWorkflow, plan: (boolean | null)[]) => {
  if (isEmptyPlan(plan)) return t('There is nothing to deploy yet. Turn on at least one option.', '이대로는 배포할 내용이 없습니다. 항목을 하나 이상 켜 주세요.');
  if (!wf.inputs.length) return t('This workflow asks for nothing else. Just choose the branch.', '입력값이 없는 워크플로라 브랜치만 고르면 됩니다.');
  if (isLinkOnly(plan)) return t('Nothing is uploaded. Only the link moves to the version on the server.', '새로 올리지 않고, 서버에 있는 버전에 링크만 겁니다.');
  return plan[3] && plan[4] === false ? t('Uploads the new version. The link stays on the current one.', '새 버전을 올리고 링크는 지금 버전에 그대로 둡니다.') : plan[3] && plan[4] ? t('Uploads the new version and moves the link to it.', '새 버전을 올리고 링크도 이 버전으로 바꿉니다.') : '';
};

const RefPicker = ({ form, busy, pick }: { form: OrderForm; busy: boolean; pick: (ref: string) => void }) => {
  const [open, setOpen] = useState(false), [find, setFind] = useState(''), button = useRef<HTMLButtonElement>(null), field = useRef<HTMLInputElement>(null);
  const found = [...form.branches, ...form.tags].filter((r) => r.toLowerCase().includes(find.trim().toLowerCase())).slice(0, 60);
  const shut = () => { setOpen(false); setFind(''); button.current?.focus(); }, choose = (r: string) => { shut(); if (r !== form.ref) pick(r); };
  useEffect(() => { if (open) field.current?.focus(); }, [open]);
  return (
    <div className="refs" onKeyDown={(e) => { if (open && e.key === 'Escape') { e.stopPropagation(); shut(); } }}>
      <span id="ref-label" className="label">Use workflow from</span>
      <button type="button" ref={button} className="picker" disabled={busy} aria-expanded={open} aria-labelledby="ref-label ref-value" onClick={() => (open ? shut() : setOpen(true))}><span id="ref-value">{form.ref}</span><svg width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5l5 5l5 -5" fill="none" stroke="#23272B" strokeWidth="1.6" /></svg></button>
      {open && (
        <div className="drop">
          <label className="label">{t('Find a branch or tag', '브랜치나 태그 찾기')}<input type="text" ref={field} value={find} autoComplete="off" onChange={(e) => setFind(e.target.value)} onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); if (found[0]) choose(found[0]); } }} /></label>
          <div className="found">{found.map((r) => <button key={r} type="button" aria-pressed={r === form.ref} onClick={() => choose(r)}><span>{r}</span><span>{form.tags.includes(r) && !form.branches.includes(r) ? t('tag', '태그') : ''}</span></button>)}</div>
          {!found.length && <p className="fine">{t('No branch or tag matches.', '같은 이름의 브랜치나 태그가 없습니다.')}</p>}
        </div>
      )}
    </div>
  );
};

const Radios = ({ label, name, options, value, pick }: { label: string; name: string; options: { value: string; text: string }[]; value: string; pick: (v: string) => void }) => (
  <fieldset><legend className="label">{label}</legend><div className="radios">{options.map((o) => <label key={o.value} className={o.value === value ? 'on' : ''}><input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => pick(o.value)} />{o.text}</label>)}</div></fieldset>
);
const Field = ({ i, value, set }: { i: OrderInput; value: string; set: (v: string) => void }) =>
  i.type === 'boolean' ? <label className="check"><input type="checkbox" checked={value === 'true'} onChange={(e) => set(String(e.target.checked))} />{i.label}</label>
    : i.type === 'choice' && i.options.length <= 4 ? <Radios label={i.label} name={`in-${i.key}`} options={i.options.map((o) => ({ value: o, text: o }))} value={value} pick={set} />
    : <label className="label">{i.label}{i.type === 'choice' ? <select value={value} onChange={(e) => set(e.target.value)}>{i.options.map((o) => <option key={o}>{o}</option>)}</select> : <input type="text" value={value} required={i.required} autoComplete="off" onChange={(e) => set(e.target.value)} />}</label>;

export const OrderSheet = ({ repo, by, close, sent }: { repo: Repo; by: string; close: () => void; /** The deploy has started; empty when GitHub did not say which run it is. */ sent: (key: string) => void }) => {
  const [form, setForm] = useState<OrderForm | null>(null), [wfId, setWf] = useState(0), [values, setValues] = useState<OrderValues>({}), [ask, setAsk] = useState(false), [busy, setBusy] = useState<'' | 'form' | 'send'>('form'), [error, setError] = useState<Text>('');
  const head = useRef<HTMLHeadingElement>(null), alive = useRef(true);
  const load = async (ref?: string) => {
    setBusy('form'); setError('');
    try {
      const f = await api.form(repo.id, ref);
      if (!alive.current) return;
      const wf = f.workflows.find((w) => w.id === wfId) ?? f.workflows[0];
      setForm(f); setWf(wf?.id ?? 0);
      // Another branch may ask for other things. Keep what still fits.
      setValues((old) => (wf ? Object.fromEntries(wf.inputs.map((i) => [i.key, i.key in old && (i.type !== 'choice' || i.options.includes(old[i.key]!)) ? old[i.key]! : i.def])) : {}));
    } catch (e) { if (alive.current) setError(messageOf(e)); }
    if (alive.current) setBusy('');
  };
  useEffect(() => { alive.current = true; void load(); return () => { alive.current = false; }; }, []);
  useEffect(() => head.current?.focus(), [ask]);

  const wf = form?.workflows.find((w) => w.id === wfId), plan = wf && form ? planOf(wf, values, form) : [], target = wf ? targetOf(wf, values) : '', empty = isEmptyPlan(plan), prod = isProd(target);
  const send = async () => {
    setBusy('send'); setError('');
    try { const { key } = await api.deploy(repo.id, { workflow: wfId, ref: form!.ref, values }); if (alive.current) sent(key); } catch (e) { if (alive.current) { setError(messageOf(e)); setBusy(''); } }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); if (!wf || empty || busy) return; if (prod) { setError(''); setAsk(true); } else void send(); };
  const back = () => { setAsk(false); setError(''); }, onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && busy !== 'send') (ask ? back : close)(); };
  const title = <><h2 id="order-title" ref={head} tabIndex={-1}>{ask ? t(`Deploy to ${target}?`, `${target}에 배포할까요?`) : t('Work order', '작업 지시서')}</h2></>;

  if (ask && wf && form) return (
    <section className="sheet dark" aria-labelledby="order-title" onKeyDown={onKey}>
      {title}
      <dl><dt>{t('Repository', '저장소')}</dt><dd>{repo.name}</dd><dt>{form.tags.includes(form.ref) ? t('Tag', '태그') : t('Branch', '브랜치')}</dt><dd>{form.ref}</dd>{wf.inputs.map((i) => [<dt key={i.key}>{i.label}</dt>, <dd key={`${i.key}-v`}>{i.type === 'boolean' ? (values[i.key] === 'true' ? t('On', '켬') : t('Off', '끔')) : values[i.key] || t('Empty', '비어 있음')}</dd>])}<dt>{t('Run as', '실행 계정')}</dt><dd>{by}</dd></dl>
      <p>{t('This starts the deploy on GitHub right away.', '누르면 GitHub에서 바로 배포를 시작합니다.')}</p>
      {error && <p role="alert" className="alert">{show(error)}</p>}
      <div className="acts"><button type="button" className="ghost" disabled={busy === 'send'} onClick={back}>{t('Back', '돌아가기')}</button><button type="button" className="brass" disabled={busy === 'send'} onClick={() => void send()}>{busy === 'send' ? t('Sending', '보내는 중') : t(`Deploy to ${target}`, `${target}에 배포`)}</button></div>
    </section>
  );
  return (
    <section className="sheet" aria-labelledby="order-title" onKeyDown={onKey}>
      <form onSubmit={submit} aria-busy={busy === 'form'}>
        <div>{title}<p><strong>{repo.name}</strong> <span className="soft">{wf?.name}</span></p><p className="fine">{t(`Runs with ${by}’s access.`, `${by} 권한으로 실행합니다.`)}</p></div>
        {form && <RefPicker form={form} busy={!!busy} pick={(r) => void load(r)} />}
        {form && form.workflows.length > 1 && <Radios label={t('Workflow', '워크플로')} name="workflow" options={form.workflows.map((w) => ({ value: String(w.id), text: w.name }))} value={String(wfId)} pick={(v) => { const w = form.workflows.find((x) => x.id === Number(v))!; setWf(w.id); setValues(blankValues(w)); }} />}
        {wf && wf.inputs.length > 0 && <div className="fields">{wf.inputs.map((i) => <Field key={i.key} i={i} value={values[i.key] ?? ''} set={(v) => setValues((old) => ({ ...old, [i.key]: v }))} />)}</div>}
        {wf && <Steps title={t('Steps', '작업 순서')} list={STATIONS.flatMap((name, k) => (plan[k] === null ? [] : [{ name: show(name), note: plan[k] ? (k === 0 ? form!.ref : (k === 3 && target) || t('Runs', '진행')) : t('Skipped', '건너뜀'), state: plan[k] ? ('done' as const) : ('skip' as const) }]))} />}
        <p aria-live="polite" className={`fine note${error ? ' bad' : ''}`}>{show(error) || (busy === 'form' ? t('Reading the workflow file.', '워크플로 파일을 읽는 중입니다.') : form && !wf ? t('This branch has no workflow that can be started by hand.', '이 브랜치에는 직접 실행할 수 있는 워크플로가 없습니다.') : wf ? noteOf(wf, plan) : '')}</p>
        <div className="acts"><button type="button" className="ghost" onClick={close}>{t('Cancel', '취소')}</button><button type="submit" className="go" disabled={!wf || empty || !!busy}>{busy === 'send' ? t('Sending', '보내는 중') : prod && !empty ? t(`Review ${target} deploy`, `${target} 배포 확인`) : target ? t(`Deploy to ${target}`, `${target}에 배포`) : t('Deploy', '배포')}</button></div>
      </form>
    </section>
  );
};
