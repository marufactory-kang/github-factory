const env = process.env;
const need = (key: string) => {
  const v = env[key]?.trim();
  if (!v) { console.error(`${key} 값이 없습니다. .env.example을 .env로 복사해 채워 주세요. 로그인 설정 없이 보려면 npm run demo를 실행하세요.`); process.exit(1); }
  return v;
};
const port = Number(env.PORT || 5180);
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
  dataFile: env.DATA_FILE || 'data/factory.json',
};
if (config.secret.length < 32) { console.error('SESSION_SECRET은 32자 이상이어야 합니다.'); process.exit(1); }
