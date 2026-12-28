import type { Lang } from './i18n';

// Storage can be missing, blocked or hold anything, so every access is guarded.
const read = (key: string): unknown => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* progress just is not kept */ }
};

export function loadSolved(): Set<string> {
  const v = read('tsumeshogi.solved');
  return new Set(Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);
}
export const saveSolved = (solved: Set<string>) => write('tsumeshogi.solved', [...solved]);

export function loadLang(): Lang {
  const v = read('tsumeshogi.lang');
  if (v === 'ja' || v === 'en') return v;
  return navigator.language?.startsWith('ja') ? 'ja' : 'en';
}
export const saveLang = (lang: Lang) => write('tsumeshogi.lang', lang);
