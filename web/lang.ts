// The language of the page. English unless the reader chose otherwise in this browser.
import type { Text } from '../shared/text.ts';

export type Lang = 'en' | 'ko';
export const LANGS: [Lang, string][] = [['en', 'English'], ['ko', '한국어']];
const KEY = 'factory-lang', listeners = new Set<() => void>();
const saved = (): Lang => { try { return localStorage.getItem(KEY) === 'ko' ? 'ko' : 'en'; } catch { return 'en'; } };
let lang: Lang = saved();
document.documentElement.lang = lang;

export const language = () => lang;
export const onLanguage = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const setLanguage = (next: Lang) => {
  lang = next; document.documentElement.lang = next;
  try { localStorage.setItem(KEY, next); } catch { /* it lasts until the page closes */ }
  listeners.forEach((f) => f());
};
/** Call these while drawing, not when a module loads, or the words stay in the old language. */
export const t = (en: string, ko: string) => (lang === 'en' ? en : ko);
export const show = (x: Text) => (x ? x[lang] : '');
export const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
