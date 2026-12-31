import type { OrderForm, OrderValues, Snapshot } from '../shared/types.ts';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
const call = async <T>(path: string, body?: unknown): Promise<T> => {
  const res = await fetch(path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new ApiError(0, '서버에 연결할 수 없습니다. 잠시 뒤 다시 시도해 주세요.'); });
  const got = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new ApiError(res.status, got.error ?? '요청을 처리하지 못했습니다.');
  return got;
};
export const api = {
  me: () => call<{ login: string }>('/api/me').then((r) => r.login, (e: unknown) => { if (e instanceof ApiError && e.status === 401) return ''; throw e; }),
  ping: () => call('/api/ping', {}),
  logout: () => call('/api/logout', {}),
  register: (name: string) => call<{ id: number }>('/api/repos', { name }),
  form: (id: number, ref?: string) => call<OrderForm>(`/api/repos/${id}/form${ref ? `?ref=${encodeURIComponent(ref)}` : ''}`),
  deploy: (id: number, order: { workflow: number; ref: string; values: OrderValues }) => call(`/api/repos/${id}/deploy`, order),
  rerun: (id: number, key: string) => call(`/api/repos/${id}/rerun`, { key }),
  remove: (id: number) => call(`/api/repos/${id}/remove`, {}),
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
export const messageOf = (e: unknown) => (e instanceof Error ? e.message : '요청을 처리하지 못했습니다.');
