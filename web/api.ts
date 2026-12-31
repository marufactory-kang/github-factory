import { words, type Text, type Words } from '../shared/text.ts';
import type { IssueDraft, OrderForm, OrderValues, RunLog, Snapshot, StepLog } from '../shared/types.ts';

const FAILED = words('The request could not be handled.', '요청을 처리하지 못했습니다.');
export class ApiError extends Error {
  status: number;
  words: Words;
  constructor(status: number, said: Words) { super(said.en); this.status = status; this.words = said; }
}
const call = async <T>(path: string, body?: unknown): Promise<T> => {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new ApiError(0, words('Cannot reach the server. Try again in a moment.', '서버에 연결할 수 없습니다. 잠시 뒤 다시 시도해 주세요.')); });
  const got = (await res.json().catch(() => ({}))) as T & { error?: Words };
  if (!res.ok) throw new ApiError(res.status, got.error ?? FAILED);
  return got;
};
export const api = {
  me: () => call<{ login: string }>('/api/me').then((r) => r.login, (e: unknown) => { if (e instanceof ApiError && e.status === 401) return ''; throw e; }),
  ping: () => call('/api/ping', {}),
  logout: () => call('/api/logout', {}),
  register: (name: string) => call<{ id: number }>('/api/repos', { name }),
  form: (id: number, ref?: string) => call<OrderForm>(`/api/repos/${id}/form${ref ? `?ref=${encodeURIComponent(ref)}` : ''}`),
  deploy: (id: number, order: { workflow: number; ref: string; values: OrderValues }) => call<{ key: string }>(`/api/repos/${id}/deploy`, order),
  runLog: (id: number, run: string) => call<RunLog>(`/api/repos/${id}/log?run=${encodeURIComponent(run)}`),
  stepLog: (id: number, job: number, step: number) => call<{ log: StepLog | null }>(`/api/repos/${id}/log?job=${job}&step=${step}`).then((r) => r.log),
  rerun: (id: number, key: string) => call(`/api/repos/${id}/rerun`, { key }),
  remove: (id: number) => call(`/api/repos/${id}/remove`, {}),
  /** Without a card number: an empty draft. */
  card: (id: number, key?: string) => call<IssueDraft>(`/api/repos/${id}/card${key === undefined ? '' : `?key=${encodeURIComponent(key)}`}`),
  issue: (id: number, order: { key: string; title: string; body: string; known: number[] }) => call<{ n: number; url: string }>(`/api/repos/${id}/issue`, order),
  demo: (type: string, repo: number) => call('/api/demo', { type, repo }),
};
/** Listens for news. The browser reconnects by itself; `lost` says when it has to. */
export const listen = (on: { news: (s: Snapshot) => void; lost: (yes: boolean) => void; out: () => void }) => {
  const live = new EventSource('/api/live');
  live.onopen = () => on.lost(false);
  live.onmessage = (e) => on.news(JSON.parse(e.data as string) as Snapshot);
  live.addEventListener('out', () => { live.close(); on.out(); });
  live.onerror = () => { on.lost(true); void api.me().then((login) => { if (!login) { live.close(); on.out(); } }, () => {}); };
  const beat = setInterval(() => void api.ping().catch(() => {}), 10 * 60_000); // keeps a token that expires alive
  return () => { clearInterval(beat); live.close(); };
};
export const messageOf = (e: unknown): Text => (e instanceof ApiError ? e.words : FAILED);
