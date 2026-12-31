// npm run demo: the real server and page against the stand-in for GitHub. Nothing here talks to github.com.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startMock } from './github.ts';

const port = Number(process.env.PORT || 5180), fake = port + 1, speed = Number(process.env.DEMO_SPEED || 1);
const file = join(mkdtempSync(join(tmpdir(), 'factory-demo-')), 'factory.json');
writeFileSync(file, JSON.stringify({ repos: ['video-player', 'video-player-next', 'player-sdk', 'player-controller'].map((n, i) => ({ id: 501 + i, full: `octo-org/${n}`, slot: i })), orders: [] }));
Object.assign(process.env, { FACTORY_DEMO: '1', PORT: String(port), APP_URL: `http://localhost:${port}`, HOST: '127.0.0.1', DATA_FILE: file, GITHUB_CLIENT_ID: 'demo', GITHUB_CLIENT_SECRET: 'demo', SESSION_SECRET: 'demo-only-secret-demo-only-secret-0000', GITHUB_WEB_URL: `http://127.0.0.1:${fake}`, GITHUB_API_URL: `http://127.0.0.1:${fake}`, JIRA_URL: `http://127.0.0.1:${fake}`, JIRA_EMAIL: 'demo@example.com', JIRA_TOKEN: 'demo', JIRA_PROJECTS: 'DEMO', ...(process.env.DEMO_NO_JIRA ? { JIRA_URL: '', JIRA_EMAIL: '', JIRA_TOKEN: '' } : {}) });
const { act, repos } = await startMock(fake, speed);
await import('../server/index.ts');

const SCRIPT: [string, number?][] = [['pr', 503], ['deploy', 501], ['next'], ['issue', 502], ['next'], ['prod', 502], ['next'], ['issue', 500], ['fail', 500], ['next'], ['prod', 503], ['next'], ['pr', 501], ['next'], ['push', 503], ['next']];
if (process.env.DEMO_STILL !== '1') {
  let i = 0;
  setInterval(() => {
    const [type, id] = SCRIPT[i++ % SCRIPT.length]!;
    if (type === 'pr' && repos.flatMap((r) => r.prs).filter((p) => p.open).length > 5) return;
    act({ type, ...(id ? { repo: id + 1 } : {}) });
  }, 11_000 / speed);
}
