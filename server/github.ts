import { config } from './config.ts';
import { randomUUID } from 'node:crypto';
import type { Session } from './session.ts';

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
const cache = new Map<string, { tag: string; body: unknown }>();
const KEEP = 2000;

/** One call to the REST API. Reads are conditional: an unchanged answer does not count against the user's rate limit. */
export const gh = async <T>(s: Pick<Session, 'login' | 'token'>, path: string, init: { method?: string; body?: unknown; raw?: boolean } = {}): Promise<T> => {
  const read = !init.method, key = `${s.login} ${path}`, old = read ? cache.get(key) : undefined;
  const res = await fetch(config.apiUrl + path, {
    method: init.method ?? 'GET',
    signal: AbortSignal.timeout(15_000),
    headers: {
      accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      authorization: `Bearer ${s.token}`,
      'user-agent': 'github-factory',
      'x-github-api-version': '2026-03-10',
      ...(old ? { 'if-none-match': old.tag } : {}),
      ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
  });
  if (res.status === 304 && old) return old.body as T;
  if (!res.ok) {
    const said = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new GitHubError(res.status, said?.message ?? res.statusText);
  }
  const body = res.status === 204 ? null : init.raw ? await res.text() : await res.json().catch(() => null);
  const tag = res.headers.get('etag');
  if (read && tag) { cache.delete(key); cache.set(key, { tag, body }); if (cache.size > KEEP) cache.delete(cache.keys().next().value!); }
  return body as T;
};
/** The end of a log, at most `keep` characters of it, or null when GitHub has none (yet). Logs are not kept in memory. */
export const ghLog = async (s: Pick<Session, 'token'>, path: string, keep = 400_000): Promise<{ text: string; cut: boolean } | null> => {
  // GitHub answers with a link to its file store. fetch follows it and leaves the token behind, as that is another host.
  const res = await fetch(config.apiUrl + path, { signal: AbortSignal.timeout(30_000), headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${s.token}`, 'user-agent': 'github-factory', 'x-github-api-version': '2026-03-10' } });
  if (res.status === 404 || res.status === 410) { await res.body?.cancel(); return null; }
  if (!res.ok) { const said = (await res.json().catch(() => null)) as { message?: string } | null; throw new GitHubError(res.status, said?.message ?? res.statusText); }
  let text = '', cut = false;
  const read = new TextDecoder();
  for await (const part of res.body ?? []) { text += read.decode(part, { stream: true }); if (text.length > 2 * keep) { text = text.slice(-keep); cut = true; } }
  return text.length > keep ? { text: text.slice(-keep), cut: true } : { text, cut };
};
export const forget = (login: string) => { for (const k of cache.keys()) if (k.startsWith(`${login} `)) cache.delete(k); };

interface TokenAnswer { access_token?: string; refresh_token?: string; expires_in?: number; error?: string }
const askToken = async (body: Record<string, string>) => {
  const res = await fetch(`${config.webUrl}/login/oauth/access_token`, {
    method: 'POST', signal: AbortSignal.timeout(15_000),
    headers: { accept: 'application/json', 'content-type': 'application/json', 'user-agent': 'github-factory' },
    body: JSON.stringify({ client_id: config.clientId, client_secret: config.clientSecret, ...body }),
  });
  const got = (await res.json().catch(() => ({}))) as TokenAnswer;
  if (!got.access_token) throw new GitHubError(401, got.error ?? 'no token');
  return { token: got.access_token, ...(got.refresh_token ? { refresh: got.refresh_token } : {}), ...(got.expires_in ? { until: Date.now() + got.expires_in * 1000 } : {}) };
};
export const openSession = async (code: string, verifier: string, redirect: string, lasts: number): Promise<Session> => {
  const t = await askToken({ code, code_verifier: verifier, redirect_uri: redirect });
  const me = await gh<{ login: string }>({ login: '', token: t.token }, '/user', {});
  return { login: me.login, id: randomUUID(), ends: Date.now() + lasts, ...t };
};

// A refresh token works once, so tabs that ask at the same moment share one answer.
const renewing = new Map<string, Promise<Session>>();
/** The same session, with a new token when the old one is about to stop working. */
export const freshen = (s: Session): Promise<Session> => {
  if (!s.refresh || !s.until || s.until - Date.now() > 20 * 60_000) return Promise.resolve(s);
  const key = s.refresh, going = renewing.get(key);
  if (going) return going;
  const next = askToken({ grant_type: 'refresh_token', refresh_token: key }).then((t) => ({ login: s.login, id: s.id, ends: s.ends, ...t }));
  renewing.set(key, next);
  next.then(() => setTimeout(() => renewing.delete(key), 60_000).unref(), () => renewing.delete(key));
  return next;
};
export const revoke = async (s: Session) => {
  const send = () => fetch(`${config.apiUrl}/applications/${config.clientId}/token`, {
    method: 'DELETE', signal: AbortSignal.timeout(5000),
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'github-factory', authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString('base64')}` },
    body: JSON.stringify({ access_token: s.token }),
  }).then((r) => (r.ok || r.status === 404 || r.status === 422 ? '' : String(r.status)), () => 'no answer'); // 404, 422: already gone
  const failed = (await send()) && (await send());
  if (failed) console.error('could not revoke a token at sign-out:', failed);
};
