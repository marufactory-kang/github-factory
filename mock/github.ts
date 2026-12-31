// A small stand-in for GitHub with example repositories, for the demo and the tests. It answers only what the factory asks.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';

const DEPLOY = (build: boolean) => `name: Manual deploy
on:
  workflow_dispatch:
    inputs:
      target:
        description: Deploy target server
        type: choice
        options: [DEV, PROD]
        default: DEV
      release:
        description: Deploy release version
        type: boolean
        default: false
      latest:
        description: Deploy latest version
        type: boolean
        default: false
jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
${build ? `      - name: Build
        if: \${{ inputs.release }}
        run: npm run build
      - name: Upload artifact
        if: \${{ inputs.release }}
        uses: actions/upload-artifact@v5
` : ''}      - name: Deploy to server
        if: \${{ inputs.release }}
        run: ./deploy.sh
      - name: Link latest
        if: \${{ inputs.latest }}
        run: ln -sfn
`;
const TESTS = `name: CI
on:
  push: { branches: [develop] }
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
      - run: npm ci
      - run: npm test
`;
interface Pr { number: number; title: string; from: string; author: string; sha: string; updated: number; reviews: { user: { login: string }; state: string; commit_id: string }[]; merged: boolean; open: boolean }
interface Job { id: number; wf: 'deploy' | 'ci'; event: string; branch: string; sha: string; actor: string; attempt: number; from: number; fail: boolean; created: number; title: string; steps: { name: string; ms: number; skip?: boolean }[] }
interface Repo { id: number; name: string; ci: boolean; build: boolean; admins: string[]; prs: Pr[]; jobs: Job[]; issues: number[]; written: Map<number, { title: string; body: string }>; next: number }

const OWNER = 'octo-org', iso = (ms: number) => new Date(ms).toISOString(), hash = (s: string) => createHash('sha1').update(s).digest('hex');
const TITLES = [['Reorder the caption list', 'feature/caption-order'], ['Keyboard control for the speed menu', 'feature/speed-menu-keys'], ['Retry when the connection drops', 'feature/reconnect'], ['Remove unused styles', 'chore/unused-css'], ['Fix the vanishing full screen button', 'fix/fullscreen-button']];

const p = (...content: unknown[]) => ({ type: 'paragraph', content }), txt = (text: string, ...marks: string[]) => ({ type: 'text', text, marks: marks.map((type) => ({ type })) }), li = (...content: unknown[]) => ({ type: 'listItem', content });
const CARDS: Record<string, unknown> = {
  'DEMO-12': { summary: 'Captions disappear after switching to full screen', description: { type: 'doc', version: 1, content: [
    p(txt('Reported by '), { type: 'mention', attrs: { text: '@Mona' } }, txt('. Captions are gone after '), txt('entering full screen', 'strong'), txt(' while the '), txt('<track>', 'code'), txt(' element is still there.')),
    { type: 'heading', attrs: { level: 3 }, content: [txt('Steps')] },
    { type: 'orderedList', content: [li(p(txt('Play a video with captions'))), li(p(txt('Press the full screen button')), { type: 'bulletList', content: [li(p(txt('also with the F key')))] })] },
    { type: 'mediaSingle', content: [{ type: 'media', attrs: { type: 'file', alt: 'captions.png' } }] },
  ] } },
  'DEMO-7': { summary: 'Update the player icon', description: null },
};

export const startMock = (port: number, speed = 1) => {
  let runId = 9000, shas = 0;
  const base = `http://127.0.0.1:${port}`, sha = () => hash(`c${++shas}`), codes = new Map<string, { login: string; challenge: string }>();
  const all = ['octocat', 'hubot', 'monalisa'];
  const repos: Repo[] = [['video-player', false, true, all], ['video-player-next', false, true, all], ['player-sdk', false, true, ['octocat', 'hubot']], ['player-controller', true, false, ['octocat', 'hubot']], ['read-only', false, true, []]]
    .map(([name, ci, build, admins], i) => ({ id: 501 + i, name: name as string, ci: ci as boolean, build: build as boolean, admins: admins as string[], prs: [], jobs: [], issues: [], written: new Map(), next: 57 + i * 20 }));

  const deploySteps = (r: Repo, release: boolean, latest: boolean) => [
    { name: 'Run actions/checkout@v5', ms: 3000 }, ...(r.build ? [{ name: 'Build', ms: 5000, skip: !release }, { name: 'Upload artifact', ms: 3000, skip: !release }] : []),
    { name: 'Deploy to server', ms: 6000, skip: !release }, { name: 'Link latest', ms: 3000, skip: !latest },
  ];
  const ciSteps = [{ name: 'Run actions/checkout@v5', ms: 2000 }, { name: 'Run actions/setup-node@v5', ms: 2000 }, { name: 'Run npm ci', ms: 3600 }, { name: 'Run npm test', ms: 7000 }];
  const addDeploy = (r: Repo, by: string, ref: string, v: { target: string; release: boolean; latest: boolean }, fail = false, ago = 0) => {
    const j: Job = { id: ++runId, wf: 'deploy', event: 'workflow_dispatch', branch: ref, sha: sha(), actor: by, attempt: 1, from: Date.now() - ago, fail, created: Date.now() - ago, title: `Manual deploy ${v.target}`, steps: deploySteps(r, v.release, v.latest) };
    r.jobs.unshift(j); return j;
  };
  const addCi = (r: Repo, by: string, branch: string, commit: string, event: string, fail = false, ago = 0) => { if (r.ci) r.jobs.unshift({ id: ++runId, wf: 'ci', event, branch, sha: commit, actor: by, attempt: 1, from: Date.now() - ago, fail, created: Date.now() - ago, title: event, steps: ciSteps }); };
  const addPr = (r: Repo, fail = false) => {
    const n = ++r.next, [title, from] = TITLES[n % TITLES.length]!, p: Pr = { number: n, title: title!, from: from!, author: 'monalisa', sha: sha(), updated: Date.now(), reviews: [], merged: false, open: true };
    r.prs.push(p); addCi(r, p.author, p.from, p.sha, 'pull_request', fail); return p;
  };
  const turn = (r: Repo, p: Pr, type: string, by: string) => {
    p.updated = Date.now();
    if (type === 'approve' || type === 'change') p.reviews.push({ user: { login: by }, state: type === 'approve' ? 'APPROVED' : 'CHANGES_REQUESTED', commit_id: p.sha });
    if (type === 'commit') { p.sha = sha(); addCi(r, p.author, p.from, p.sha, 'pull_request'); }
    if (type === 'merge') { p.open = false; p.merged = true; addCi(r, by, 'develop', sha(), 'push'); }
  };
  // Progress is worked out from the clock whenever someone asks.
  const progress = (j: Job) => {
    let t = j.from + 1200 / speed, at = t, stopped = false;
    const now = Date.now(), last = j.steps.findLastIndex((s) => !s.skip && !/latest/i.test(s.name));
    const steps = j.steps.map((s, i) => {
      if (stopped) return { name: s.name, status: 'completed', conclusion: 'skipped' };
      const from = t, end = (t += s.skip ? 0 : s.ms / speed), started_at = iso(from), completed_at = iso(end);
      if (now < from) return { name: s.name, status: 'queued', conclusion: null };
      at = from;
      if (now < end) return { name: s.name, status: 'in_progress', conclusion: null, started_at };
      at = end;
      if (s.skip) return { name: s.name, status: 'completed', conclusion: 'skipped' };
      if (j.fail && i === last) { stopped = true; return { name: s.name, status: 'completed', conclusion: 'failure', started_at, completed_at }; }
      return { name: s.name, status: 'completed', conclusion: 'success', started_at, completed_at };
    });
    const done = steps.every((s) => s.status === 'completed');
    return { steps, at, status: done ? 'completed' : now < j.from + 1200 / speed ? 'queued' : 'in_progress', conclusion: done ? (stopped ? 'failure' : 'success') : null };
  };
  const jobOf = (j: Job) => {
    const g = progress(j), began = iso(j.from + 1200 / speed);
    return { id: j.id * 100 + j.attempt, name: j.wf === 'ci' ? 'test' : 'deploy', status: g.status, conclusion: g.conclusion, steps: g.status === 'queued' ? [] : [{ name: 'Set up job', status: 'completed', conclusion: 'success', started_at: began, completed_at: began }, ...g.steps].map((s, i) => ({ number: i + 1, ...s })) };
  };
  /** Like GitHub: only for a step that ran and has ended, and a moment later. */
  const written = (j: Job, step: number) => {
    const s = jobOf(j).steps.find((x) => x.number === step) as { name: string; conclusion: string | null; completed_at?: string } | undefined, end = s?.completed_at ? Date.parse(s.completed_at) : Infinity;
    if (!s || !['success', 'failure'].includes(s.conclusion ?? '') || Date.now() < end + 600) return null;
    const run = s.name.startsWith('Run ') ? s.name : `Run ${s.name === 'Build' ? 'npm run build' : s.name === 'Deploy to server' ? './deploy.sh' : s.name.toLowerCase()}`, blue = (x: string) => `\x1b[36;1m${x}\x1b[0m`;
    const said = s.name === 'Set up job' ? ['Current runner version: \'2.331.0\'', '##[group]Operating System', 'Ubuntu', '24.04.3', 'LTS', '##[endgroup]', 'Complete job name: deploy']
      : [`##[group]${run}`, blue(run.slice(4)), 'shell: /usr/bin/bash -e {0}', '##[endgroup]', ...(s.name === 'Build' ? ['vite v8.4.6 building for production...', 'transforming 10%\rtransforming 60%\r\x1b[32mtransforming 100%\x1b[0m', ...Array.from({ length: 40 }, (_, i) => `dist/assets/chunk-${hash(String(i)).slice(0, 8)}.js   ${(i * 7.3 + 2).toFixed(2)} kB`), '##[warning]Some chunks are larger than 500 kB', '\x1b[32m✓ built in 4.12s\x1b[39m']
        : /checkout/.test(s.name) ? [`Syncing repository: ${OWNER}/demo`, 'token: ***', `HEAD is now at ${j.sha.slice(0, 7)}`] : s.name === 'Deploy to server' ? ['Connecting to the server', 'Copying 42 files <dist>', ...(s.conclusion === 'failure' ? ['rsync: connection unexpectedly closed (0 bytes received so far)', '##[error]Process completed with exit code 12.'] : ['Copied 42 files', 'Restarted'])] : ['Done'])];
    return `\uFEFF${said.map((x, i) => `${iso(end - (said.length - i) * 20).replace('Z', '0000Z')} ${x}`).join('\n')}\n`;
  };
  const act = (b: { type: string; repo?: number; n?: number; by?: string }) => {
    const r = repos.find((x) => x.id === b.repo) ?? repos[0]!, by = b.by ?? 'hubot';
    if (b.type === 'deploy' || b.type === 'fail') addDeploy(r, by, 'develop', { target: 'DEV', release: true, latest: false }, b.type === 'fail');
    if (b.type === 'prod') addDeploy(r, by, 'main', { target: 'PROD', release: true, latest: true });
    if (b.type === 'pr' || b.type === 'cifail') addPr(r, b.type === 'cifail');
    if (b.type === 'push') addCi(r, by, 'develop', sha(), 'push');
    if (b.type === 'issue') r.issues.unshift(++r.next);
    const p = r.prs.find((x) => x.number === b.n);
    if (p?.open) turn(r, p, b.type, by);
    if (b.type === 'next') { // people on GitHub move the pull request that has waited longest
      const open = repos.flatMap((x) => x.prs.filter((q) => q.open).map((q) => ({ x, q }))).sort((m, o) => m.q.updated - o.q.updated)[0];
      if (open) { const last = open.q.reviews.at(-1), stale = last && last.commit_id !== open.q.sha; turn(open.x, open.q, !last ? (open.q.number % 2 ? 'change' : 'approve') : last.state === 'APPROVED' ? 'merge' : stale ? 'approve' : 'commit', by); }
    }
  };

  // how things stand when the demo opens
  const [a, b, c, d] = repos as [Repo, Repo, Repo, Repo];
  addDeploy(a, 'hubot', 'develop', { target: 'DEV', release: true, latest: false }, false, 9e6); addDeploy(b, 'hubot', 'develop', { target: 'DEV', release: true, latest: true }, false, 8e6);
  addDeploy(b, 'octocat', 'main', { target: 'PROD', release: true, latest: true }, false, 7e6); addDeploy(c, 'octocat', 'main', { target: 'PROD', release: true, latest: true }, false, 6e6);
  addDeploy(d, 'hubot', 'develop', { target: 'DEV', release: true, latest: false }, false, 5e6);
  turn(b, addPr(b), 'change', 'hubot'); addPr(c); addCi(d, 'hubot', 'develop', sha(), 'push', false, 4e6); a.issues.push(++a.next);

  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, base), path = url.pathname, me = /^Bearer demo-(\w+)$/.exec(req.headers.authorization ?? '')?.[1];
    let raw = ''; for await (const part of req) raw += part;
    const body = (): Record<string, any> => { try { return JSON.parse(raw) as Record<string, any>; } catch { return Object.fromEntries(new URLSearchParams(raw)); } };
    const send = (status: number, data: unknown, type = 'application/json') => {
      const out = typeof data === 'string' ? data : JSON.stringify(data), etag = `"${hash(out)}"`;
      if (status === 200 && req.method === 'GET' && req.headers['if-none-match'] === etag) { res.writeHead(304); return res.end(); }
      res.writeHead(status, { 'content-type': `${type}; charset=utf-8`, etag }); res.end(status === 204 ? undefined : out);
    };
    const page = (title: string, inner: string) => send(200, `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>${title}</title><style>body{max-width:480px;margin:15vh auto;padding:0 20px;font:17px/1.6 sans-serif}a,button{display:block;box-sizing:border-box;width:100%;margin:10px 0;padding:12px;border:1px solid #7d8487;border-radius:4px;background:#fff;color:#23272b;font:inherit;text-align:center;text-decoration:none;cursor:pointer}</style><h1>${title}</h1>${inner}`, 'text/html');

    if (req.method === 'DELETE' && /^\/applications\/[^/]+\/token$/.test(path)) return send(204, ''); // sign-out
    if (path === '/login/oauth/authorize') {
      const to = (login: string) => { const u = new URL(url.searchParams.get('redirect_uri')!), code = hash(`${login}${Math.random()}`); codes.set(code, { login, challenge: url.searchParams.get('code_challenge')! }); u.searchParams.set('code', code); u.searchParams.set('state', url.searchParams.get('state')!); return u.href; };
      const no = new URL(url.searchParams.get('redirect_uri')!); no.searchParams.set('error', 'access_denied');
      return page('Choose a demo account', `<p>For real, GitHub’s sign-in page comes here. monalisa is an admin of only two repositories.</p>${all.map((l) => `<a href="${to(l)}">${l}</a>`).join('')}<a href="${no.href}">Cancel</a>`);
    }
    if (path === '/login/oauth/access_token') {
      const b = body(), got = codes.get(b.code); codes.delete(b.code);
      return send(200, got && createHash('sha256').update(b.code_verifier).digest('base64url') === got.challenge ? { access_token: `demo-${got.login}` } : { error: 'bad_verification_code' });
    }
    if (path === '/demo' && req.method === 'POST') { act(body() as any); return send(200, {}); }
    const card = /^\/rest\/api\/3\/issue\/([A-Z]+-\d+)$/.exec(path); // the stand-in for Jira
    if (card) {
      if (req.headers.authorization !== `Basic ${Buffer.from('demo@example.com:demo').toString('base64')}`) return send(401, {});
      return CARDS[card[1]!] ? send(200, { key: card[1], fields: CARDS[card[1]!] }) : send(404, { errorMessages: ['Issue does not exist or you do not have permission to see it.'] });
    }
    if (path.startsWith('/browse/')) return page(path.slice(8), '<p>For real, the card opens in Jira.</p>');
    const seen = /^\/web\/([\w-]+)\/issues\/(\d+)$/.exec(path);
    if (seen) return page(`${seen[1]} #${seen[2]}`, '<p>For real, the issue opens on GitHub.</p>');
    const web = /^\/web\/([\w-]+)\/pull\/(\d+)$/.exec(path);
    if (web) {
      const r = repos.find((x) => x.name === web[1]), p = r?.prs.find((x) => x.number === Number(web[2]));
      if (!r || !p) return send(404, 'not found', 'text/plain');
      if (req.method === 'POST') act({ type: body().type, repo: r.id, n: p.number, by: 'octocat' });
      return page(`${r.name} #${p.number}`, `<p>${p.title}</p><p>For real, the PR opens on GitHub. What you choose here shows up in the factory.</p>${p.open ? `<form method="post">${[['approve', 'Approve'], ['change', 'Request changes'], ['commit', 'Push changes'], ['merge', 'Merge']].map(([v, t]) => `<button name="type" value="${v}">${t}</button>`).join('')}</form>` : '<p>This PR is closed.</p>'}`);
    }
    const blob = /^\/blob\/(\d+)\/(\d+)$/.exec(path); // GitHub keeps logs in a store of its own and only hands out a link
    if (blob) { const j = repos.flatMap((x) => x.jobs).find((x) => x.id === Number(blob[1])); return send(200, (j && written(j, Number(blob[2]))) ?? '', 'text/plain'); }
    if (!me) return send(401, { message: 'Bad credentials' });
    if (path === '/user') return send(200, { login: me });
    const about = (x: Repo, number: number) => ({ number, title: `Issue ${number}`, body: '', ...x.written.get(number), html_url: `${base}/web/${x.name}/issues/${number}` });
    if (path === '/search/issues') return send(200, { items: repos.filter((x) => url.searchParams.get('q')!.includes(`repo:${OWNER}/${x.name} `)).flatMap((x) => [...x.written.keys()].map((n) => about(x, n))) });
    const m = /^\/repos\/([\w-]+)\/([\w-]+)(\/.*)?$/.exec(path), r = m && m[1] === OWNER ? repos.find((x) => x.name === m[2]) : undefined, rest = m?.[3] ?? '';
    if (!r) return send(404, { message: 'Not Found' });
    if (!rest) return send(200, { id: r.id, full_name: `${OWNER}/${r.name}`, default_branch: 'develop', private: r.id !== 501, has_issues: true, permissions: { admin: r.admins.includes(me) } });
    if (rest === '/actions/workflows') return send(200, { workflows: [{ id: r.id * 10, path: '.github/workflows/deploy.yml', state: 'active' }, ...(r.ci ? [{ id: r.id * 10 + 1, path: '.github/workflows/ci.yml', state: 'active' }] : [])] });
    if (rest.startsWith('/contents/')) return send(200, rest.endsWith('ci.yml') ? TESTS : DEPLOY(r.build), 'text/plain');
    if (rest === '/branches') return send(200, ['develop', 'main', 'pre-release/2.1.2'].map((name) => ({ name })));
    if (rest === '/tags') return send(200, ['v2.1.1', 'v2.1.0'].map((name) => ({ name })));
    if (rest === '/issues' && req.method === 'POST') { const b = body(), number = ++r.next; r.issues.unshift(number); r.written.set(number, { title: b.title, body: b.body }); return send(201, about(r, number)); }
    if (rest === '/issues') return send(200, r.issues.map((number) => about(r, number)));
    const view = (p: Pr) => ({ number: p.number, title: p.title, html_url: `${base}/web/${r.name}/pull/${p.number}`, draft: false, updated_at: iso(p.updated), merged_at: p.merged ? iso(p.updated) : null, user: { login: p.author }, head: { ref: p.from, sha: p.sha }, base: { ref: 'develop' } });
    if (rest === '/pulls') return send(200, r.prs.filter((p) => p.open).map(view));
    const pr = /^\/pulls\/(\d+)(\/reviews)?$/.exec(rest), p = pr && r.prs.find((x) => x.number === Number(pr[1]));
    if (p) return send(200, pr[2] ? p.reviews : view(p));
    const runOf = (j: Job) => { const g = progress(j); return { id: j.id, name: j.wf === 'ci' ? 'CI' : 'Manual deploy', display_title: j.title, path: `.github/workflows/${j.wf}.yml`, event: j.event, status: g.status, conclusion: g.conclusion, head_branch: j.branch, head_sha: j.sha, html_url: `${base}/run/${j.id}`, run_attempt: j.attempt, updated_at: iso(g.at), created_at: iso(j.created), actor: { login: j.actor } }; };
    if (rest === '/actions/runs') return send(200, { workflow_runs: r.jobs.slice(0, 50).map(runOf) });
    const run = /^\/actions\/runs\/(\d+)(?:\/(jobs|rerun-failed-jobs))?$/.exec(rest), j = run && r.jobs.find((x) => x.id === Number(run[1]));
    if (j && !run[2]) return send(200, runOf(j));
    if (j && run[2] === 'jobs') return send(200, { jobs: [jobOf(j)] });
    if (j) { Object.assign(j, { attempt: j.attempt + 1, from: Date.now(), fail: false }); return send(201, {}); }
    const step = /^\/actions\/jobs\/(\d+)\/steps\/(\d+)\/logs$/.exec(rest), of = step && r.jobs.find((x) => x.id * 100 + x.attempt === Number(step[1]));
    if (of && written(of, Number(step[2])) !== null) { res.writeHead(302, { location: `${base}/blob/${of.id}/${step[2]}` }); return res.end(); }
    if (/^\/actions\/workflows\/\d+\/dispatches$/.test(rest) && r.admins.includes(me)) {
      const b = body(), i = b.inputs, made = addDeploy(r, me, b.ref, { target: i.target, release: i.release === 'true', latest: i.latest === 'true' });
      return send(200, { workflow_run_id: made.id });
    }
    send(404, { message: 'Not Found' });
  });
  return new Promise<{ act: typeof act; repos: Repo[]; close: () => void }>((ok) => server.listen(port, '127.0.0.1', () => ok({ act, repos, close: () => server.close() })));
};
