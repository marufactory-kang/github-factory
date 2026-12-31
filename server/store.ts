// What has to survive a restart: the registered repositories and where our own deploys went.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { config } from './config.ts';

export interface SavedRepo { id: number; full: string; slot: number }
export interface SavedOrder { run: number; target: string; linkOnly: boolean }
interface Data { repos: SavedRepo[]; orders: SavedOrder[] }

const read = (): Data => {
  try { return { repos: [], orders: [], ...(JSON.parse(readFileSync(config.dataFile, 'utf8')) as Partial<Data>) }; } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { repos: [], orders: [] };
    throw e; // a damaged file must not be overwritten with an empty one
  }
};
const data = read();
const save = () => {
  mkdirSync(dirname(config.dataFile), { recursive: true });
  writeFileSync(`${config.dataFile}.tmp`, JSON.stringify(data, null, 2), { mode: 0o600 });
  renameSync(`${config.dataFile}.tmp`, config.dataFile);
};
export const MAX_REPOS = 8;
export const store = {
  repos: () => data.repos,
  addRepo: (id: number, full: string): SavedRepo => {
    const slot = Array.from({ length: MAX_REPOS }, (_, i) => i).find((i) => !data.repos.some((r) => r.slot === i))!;
    const repo = { id, full, slot };
    data.repos.push(repo); save();
    return repo;
  },
  removeRepo: (id: number) => { data.repos = data.repos.filter((r) => r.id !== id); save(); },
  rename: (id: number, full: string) => { const r = data.repos.find((x) => x.id === id); if (r && r.full !== full) { r.full = full; save(); } },
  order: (run: number) => data.orders.find((o) => o.run === run),
  addOrder: (o: SavedOrder) => { data.orders = [...data.orders.filter((x) => x.run !== o.run), o].slice(-300); save(); },
};
