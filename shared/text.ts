/** Words in both languages. The server and the engine carry the pair; whoever shows it picks one. */
export interface Words { en: string; ko: string }
export type Text = Words | '';
export const words = (en: string, ko = en): Words => ({ en, ko });
