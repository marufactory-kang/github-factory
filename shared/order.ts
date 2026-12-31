import { words } from './text.ts';
import { evaluate } from './expr.ts';
import type { OrderForm, OrderValues, OrderWorkflow } from './types.ts';

export const STATIONS = [words('Checkout', '체크아웃'), words('Build', '빌드'), words('Artifact', '아티팩트'), words('Upload', '서버 업로드'), words('Link', '링크 연결')];
export const isProd = (target: string) => /prod|운영/i.test(target);

/** The input that says where a deploy goes: the choice that offers production, or else the first choice. */
export const targetInput = (wf: OrderWorkflow) => {
  const choices = wf.inputs.filter((i) => i.type === 'choice');
  return choices.find((i) => i.options.some(isProd)) ?? choices[0];
};
export const targetOf = (wf: OrderWorkflow, values: OrderValues) => values[targetInput(wf)?.key ?? ''] ?? '';
export const blankValues = (wf: OrderWorkflow): OrderValues => Object.fromEntries(wf.inputs.map((i) => [i.key, i.def]));

/** For each of the five stations: null when the workflow has none, else whether it will run. A condition that cannot be read counts as running. */
export const planOf = (wf: OrderWorkflow, values: OrderValues, form: Pick<OrderForm, 'ref' | 'tags'>): (boolean | null)[] => {
  const ctx = { values, booleans: wf.inputs.filter((i) => i.type === 'boolean').map((i) => i.key), ref: form.ref, isTag: form.tags.includes(form.ref) };
  return STATIONS.map((_, k) => {
    const s = wf.stations.find((x) => x.k === k);
    return s ? s.when.some((w) => evaluate(w, ctx) !== false) : null;
  });
};
/** Nothing would reach a server: neither the upload nor the link runs. */
export const isEmptyPlan = (plan: (boolean | null)[]) => (plan[3] !== null || plan[4] !== null) && !plan[3] && !plan[4];
export const isLinkOnly = (plan: (boolean | null)[]) => plan[3] === false && plan[4] === true;
