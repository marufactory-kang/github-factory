// npm run dev. Reads .env here and not with node's --env-file: together with --watch-path that option makes node watch the whole
// project folder, so every saved file, build or deploy restarted the server and the page flickered.
import { existsSync } from 'node:fs';

if (existsSync('.env')) process.loadEnvFile('.env');
await import('./index.ts');
