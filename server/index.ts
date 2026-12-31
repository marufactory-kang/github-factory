import { createHash, randomBytes } from 'node:crypto';
import { createReadStream, existsSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { words } from '../shared/text.ts';
import { config } from './config.ts';
import { factory, Refusal } from './factory.ts';
import { freshen, GitHubError, openSession, revoke } from './github.ts';
import { isLive, seal, unseal, type Session } from './session.ts';

const SECURE = config.appUrl.startsWith('https:'), WEEK = 7 * 24 * 3600, CALLBACK = `${config.appUrl}/auth/callback`;
const cookie = (name: string, value: string, age: number) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${SECURE ? '; Secure' : ''}`;
const cookieOf = (req: IncomingMessage, name: string) => req.headers.cookie?.split(/;\s*/).find((c) => c.startsWith(`${name}=`))?.slice(name.length + 1);
const json = (res: ServerResponse, status: number, body: unknown) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
const go = (res: ServerResponse, to: string, cookies: string[] = []) => { res.writeHead(302, { location: to, 'set-cookie': cookies, 'cache-control': 'no-store' }); res.end(); };
const bodyOf = async (req: IncomingMessage): Promise<Record<string, unknown>> => {
  let text = '';
  for await (const part of req) { text += part; if (text.length > 100_000) throw new Refusal(413, words('The request is too large.', '요청이 너무 큽니다.')); }
  try { const v: unknown = JSON.parse(text || '{}'); return v && typeof v === 'object' ? (v as Record<string, unknown>) : {}; } catch { throw new Refusal(400, words('The request could not be read.', '요청을 읽을 수 없습니다.')); }
};

/** The caller's session, renewed if needed. A renewed one goes back out as a cookie. */
const signedIn = async (req: IncomingMessage, res: ServerResponse): Promise<Session> => {
  const old = unseal<Session>(cookieOf(req, 'factory'), config.secret);
  if (!isLive(old)) throw new Refusal(401, words('Please sign in.', '로그인이 필요합니다.'));
  const s = await freshen(old).catch((e: unknown) => { throw e instanceof GitHubError ? new Refusal(401, words('Your sign-in has expired.', '로그인이 만료됐습니다.')) : e; });
  if (!isLive(s)) { void revoke(s); throw new Refusal(401, words('Please sign in.', '로그인이 필요합니다.')); } // signed out while GitHub was answering
  if (s !== old) { res.setHeader('set-cookie', cookie('factory', seal(s, config.secret), WEEK)); factory.renew(s); }
  return s;
};

const auth = async (req: IncomingMessage, res: ServerResponse, url: URL) => {
  if (url.pathname === '/auth/login') {
    const state = randomBytes(16).toString('base64url'), verifier = randomBytes(32).toString('base64url');
    const to = new URL(`${config.webUrl}/login/oauth/authorize`);
    to.search = new URLSearchParams({ client_id: config.clientId, redirect_uri: CALLBACK, scope: 'repo', state, code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' }).toString();
    return go(res, to.href, [cookie('factory_try', seal({ state, verifier }, config.secret, 'try'), 600)]);
  }
  if (url.pathname === '/auth/callback') {
    const clear = cookie('factory_try', '', 0), tried = unseal<{ state: string; verifier: string }>(cookieOf(req, 'factory_try'), config.secret, 'try'), code = url.searchParams.get('code');
    if (url.searchParams.get('error')) return go(res, '/?login=cancelled', [clear]);
    if (!tried || !code || url.searchParams.get('state') !== tried.state) return go(res, '/?login=failed', [clear]);
    try {
      const s = await openSession(code, tried.verifier, CALLBACK, WEEK * 1000);
      return go(res, '/?login=done', [clear, cookie('factory', seal(s, config.secret), WEEK)]);
    } catch (e) { console.error('login failed:', e instanceof Error ? e.message : e); return go(res, '/?login=failed', [clear]); }
  }
  json(res, 404, { error: words('There is nothing at this address.', '없는 주소입니다.') });
};

const api = async (req: IncomingMessage, res: ServerResponse, url: URL) => {
  // Only this page may ask for changes.
  if (req.method !== 'GET' && req.headers.origin !== config.appUrl) throw new Refusal(403, words('This request is not allowed.', '허용되지 않은 요청입니다.'));
  const path = url.pathname;
  // Signing out always works, also when GitHub cannot be reached or the token could not be renewed.
  if (req.method === 'POST' && path === '/api/logout') {
    const s = unseal<Session>(cookieOf(req, 'factory'), config.secret);
    if (isLive(s)) for (const held of factory.signOut(s)) void revoke(held);
    res.setHeader('set-cookie', cookie('factory', '', 0));
    return json(res, 200, {});
  }
  const s = await signedIn(req, res), repo = /^\/api\/repos\/(\d+)\/(form|deploy|rerun|remove|card|issue|log)$/.exec(path);
  if (req.method === 'GET' && path === '/api/me') return json(res, 200, { login: s.login });
  if (req.method === 'POST' && path === '/api/ping') return json(res, 200, {});
  if (req.method === 'GET' && path === '/api/live') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    res.write('retry: 3000\n\n');
    let last = '', gone = false, leave = () => {};
    const put = (text: string) => { if (!res.writableEnded && !res.destroyed) res.write(text); };
    const beat = setInterval(() => put(': \n\n'), 25_000);
    res.on('error', () => {}); // the page went away while something was being written; 'close' follows
    res.on('close', () => { gone = true; clearInterval(beat); leave(); });
    leave = await factory.join(s, {
      send: (snap) => { const next = JSON.stringify(snap); if (next !== last) { last = next; put(`data: ${next}\n\n`); } },
      end: () => { if (!res.writableEnded) res.end('event: out\ndata: {}\n\n'); },
    });
    if (gone) leave();
    return;
  }
  if (req.method === 'POST' && path === '/api/repos') return json(res, 200, await factory.register(s, String((await bodyOf(req)).name ?? '')));
  if (repo) {
    const id = Number(repo[1]);
    if (req.method === 'GET' && repo[2] === 'form') return json(res, 200, await factory.form(s, id, url.searchParams.get('ref') ?? undefined));
    if (req.method === 'POST' && repo[2] === 'deploy') {
      const b = await bodyOf(req), given = b.values && typeof b.values === 'object' ? Object.entries(b.values) : [];
      return json(res, 200, await factory.deploy(s, id, { workflow: Number(b.workflow), ref: String(b.ref ?? ''), values: Object.fromEntries(given.map(([k, v]) => [k, String(v)])) }));
    }
    if (req.method === 'GET' && repo[2] === 'log') {
      const q = url.searchParams;
      return json(res, 200, q.has('step') ? await factory.stepLog(s, id, Number(q.get('job')), Number(q.get('step'))) : await factory.runLog(s, id, q.get('run') ?? ''));
    }
    if (req.method === 'GET' && repo[2] === 'card') return json(res, 200, await factory.card(s, id, url.searchParams.get('key')));
    if (req.method === 'POST' && repo[2] === 'issue') {
      const b = await bodyOf(req);
      return json(res, 200, await factory.issue(s, id, { key: String(b.key ?? ''), title: String(b.title ?? ''), body: String(b.body ?? ''), known: Array.isArray(b.known) ? b.known.map(Number) : [] }));
    }
    if (req.method === 'POST' && repo[2] === 'remove') { await factory.remove(s, id); return json(res, 200, {}); }
    if (req.method === 'POST' && repo[2] === 'rerun') { await factory.rerun(s, id, String((await bodyOf(req)).key ?? '')); return json(res, 200, {}); }
  }
  if (config.demo && req.method === 'POST' && path === '/api/demo') {
    await fetch(`${config.apiUrl}/demo`, { method: 'POST', body: JSON.stringify(await bodyOf(req)) }); factory.pokeAll();
    return json(res, 200, {});
  }
  json(res, 404, { error: words('There is nothing at this address.', '없는 주소입니다.') });
};

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const DIST = resolve('dist');
const files = (_req: IncomingMessage, res: ServerResponse, url: URL) => {
  let path = '/';
  try { path = decodeURIComponent(url.pathname); } catch { throw new Refusal(400, words('The address could not be read.', '주소를 읽을 수 없습니다.')); }
  const asked = join(DIST, normalize(path)), page = join(DIST, 'index.html');
  const file = asked.startsWith(`${DIST}/`) && extname(asked) && existsSync(asked) ? asked : page;
  if (!existsSync(file)) return json(res, 503, { error: words('Run npm run build first.', '먼저 npm run build를 실행해 주세요.') });
  res.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY',
    'cache-control': file === page ? 'no-cache' : 'public, max-age=31536000, immutable',
    'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
  });
  createReadStream(file).pipe(res);
};

const server = createServer();
const vite = config.production ? null : await (await import('vite')).createServer({
  configFile: 'vite.config.ts',
  configLoader: 'native', // the default writes a temporary module, which node --watch takes for a change: it would restart for ever
  server: { middlewareMode: true, hmr: { server } },
});
server.on('request', (req, res) => {
  const run = async () => {
    const url = URL.parse(req.url ?? '/', config.appUrl);
    if (!url) throw new Refusal(400, words('The address could not be read.', '주소를 읽을 수 없습니다.'));
    if (url.pathname.startsWith('/auth/')) return auth(req, res, url);
    if (url.pathname.startsWith('/api/')) return api(req, res, url);
    if (vite) return vite.middlewares(req, res);
    files(req, res, url);
  };
  run().catch((e: unknown) => {
    if (res.headersSent) return res.end();
    if (e instanceof Refusal) return json(res, e.status, { error: e.words });
    console.error(e); json(res, 500, { error: words('Something went wrong on the server. Try again in a moment.', '서버에서 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.') });
  });
});
server.listen(config.port, config.host, () => console.log(`GitHub Factory: ${config.appUrl}${config.demo ? ' (데모)' : ''}`));
