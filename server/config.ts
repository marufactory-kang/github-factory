const env = process.env;
const need = (key: string) => {
  const v = env[key]?.trim();
  if (!v) { console.error(`${key} 값이 없습니다. .env.example을 .env로 복사해 채워 주세요. 로그인 설정 없이 보려면 npm run demo를 실행하세요.`); process.exit(1); }
  return v;
};
const port = Number(env.PORT || 5180);
/** Optional. Everyone who signs in reads cards through this one token, so the projects it may read always have to be named. */
const jiraOf = () => {
  const [url, email, token] = ['JIRA_URL', 'JIRA_EMAIL', 'JIRA_TOKEN'].map((k) => env[k]?.trim() ?? ''), projects = (env.JIRA_PROJECTS ?? '').split(',').map((p) => p.trim().toUpperCase()).filter(Boolean);
  if (!url && !email && !token) return null;
  const off = (why: string) => { console.error(`Jira 연결을 끕니다: ${why}`); return null; };
  if (!url || !email || !token) return off('JIRA_URL, JIRA_EMAIL, JIRA_TOKEN을 모두 채워 주세요.');
  const at = URL.parse(url);
  if (!at || (at.protocol !== 'https:' && at.hostname !== '127.0.0.1')) return off('JIRA_URL은 https://회사이름.atlassian.net 형식이어야 합니다.');
  if (!projects.length) return off('JIRA_PROJECTS에 불러올 수 있는 프로젝트 키를 적어 주세요.');
  return { url: at.origin, email, token, projects };
};
export const config = {
  demo: env.FACTORY_DEMO === '1',
  production: env.NODE_ENV === 'production',
  port,
  host: env.HOST || '127.0.0.1',
  appUrl: new URL(env.APP_URL || `http://localhost:${port}`).origin,
  clientId: need('GITHUB_CLIENT_ID'),
  clientSecret: need('GITHUB_CLIENT_SECRET'),
  secret: need('SESSION_SECRET'),
  webUrl: env.GITHUB_WEB_URL || 'https://github.com',
  apiUrl: env.GITHUB_API_URL || 'https://api.github.com',
  jira: jiraOf(),
  dataFile: env.DATA_FILE || 'data/factory.json',
};
if (config.secret.length < 32) { console.error('SESSION_SECRET은 32자 이상이어야 합니다.'); process.exit(1); }
