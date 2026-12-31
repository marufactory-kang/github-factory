// Reads cards from Jira Cloud with the one API token in .env. Nothing is ever written to Jira.
import { words, type Words } from '../shared/text.ts';
import { markdown, type Adf } from './adf.ts';
import { config } from './config.ts';

export class JiraError extends Error {
  words: Words;
  constructor(said: Words) { super(said.en); this.words = said; }
}
export interface Card { key: string; url: string; summary: string; body: string }

/** The key in what was typed: ABC-123, a link to the card, or only the number when a single project is allowed. */
export const keyIn = (typed: string, projects: string[]): string => {
  const s = typed.trim();
  if (/^\d+$/.test(s) && projects.length === 1) return `${projects[0]}-${s}`;
  const m = /(?:^|\/browse\/|[?&]selectedIssue=)([a-z][a-z\d_]*-\d+)(?=$|[/?&#])/i.exec(s);
  return m ? m[1]!.toUpperCase() : '';
};
const permitted = (key: string, projects: string[]) => projects.includes(key.replace(/-\d+$/, ''));

export const readCard = async (typed: string): Promise<Card> => {
  const j = config.jira;
  if (!j) throw new JiraError(words('Jira is not connected. Fill in the Jira lines of .env and restart the server.', 'Jira가 연결되지 않았습니다. .env에 Jira 항목을 채우고 서버를 다시 시작해 주세요.'));
  const key = keyIn(typed, j.projects), closed = () => new JiraError(words(`Only cards of these projects can be read: ${j.projects.join(', ')}.`, `${j.projects.join(', ')} 프로젝트의 카드만 불러올 수 있습니다.`));
  if (!key) throw new JiraError(words('Enter a card number such as ABC-123.', 'ABC-123 같은 카드 번호를 입력해 주세요.'));
  if (!permitted(key, j.projects)) throw closed();
  const res = await fetch(`${j.url}/rest/api/3/issue/${key}?fields=summary,description`, {
    signal: AbortSignal.timeout(15_000), redirect: 'error',
    headers: { accept: 'application/json', 'user-agent': 'github-factory', authorization: `Basic ${Buffer.from(`${j.email}:${j.token}`).toString('base64')}` },
  }).catch(() => { throw new JiraError(words('Cannot reach Jira. Try again in a moment.', 'Jira에 연결할 수 없습니다. 잠시 뒤 다시 시도해 주세요.')); });
  if (res.status === 404) throw new JiraError(words(`${key} was not found, or the owner of the Jira token cannot see it.`, `${key} 카드를 찾을 수 없습니다. 번호가 맞는지, Jira 토큰 주인이 볼 수 있는 카드인지 확인해 주세요.`));
  if (res.status === 401 || res.status === 403) throw new JiraError(words('Jira refused the token. Check JIRA_EMAIL and JIRA_TOKEN in .env.', 'Jira가 토큰을 거절했습니다. .env의 JIRA_EMAIL과 JIRA_TOKEN을 확인해 주세요.'));
  const got = res.ok ? ((await res.json().catch(() => null)) as { key?: string; fields?: { summary?: string; description?: Adf | null } } | null) : null;
  if (!got?.key || !got.fields) throw new JiraError(words(`Jira could not answer (${res.status}). Try again in a moment.`, `Jira가 응답하지 못했습니다(${res.status}). 잠시 뒤 다시 시도해 주세요.`));
  if (!permitted(got.key, j.projects)) throw closed(); // a card that was moved answers to its old number too
  return { key: got.key, url: `${j.url}/browse/${got.key}`, summary: got.fields.summary ?? '', body: markdown(got.fields.description) };
};
