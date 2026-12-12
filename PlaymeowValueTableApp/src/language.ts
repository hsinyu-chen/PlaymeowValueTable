import { loadTranslations } from '@angular/localize';

export type Language = 'zh-TW' | 'en' | 'ja';

/** The UI languages, each named in itself; zh-TW is the source text and needs no translations. */
export const LANGUAGES: readonly { id: Language; name: string; lang: string }[] = [
  { id: 'zh-TW', name: '繁體中文', lang: 'zh-Hant' },
  { id: 'en', name: 'English', lang: 'en' },
  { id: 'ja', name: '日本語', lang: 'ja' },
];

// Translations ship as chunks reached by import(): the app's CSP blocks fetching files from dist.
const TRANSLATIONS: Record<Exclude<Language, 'zh-TW'>, () => Promise<{ default: { translations: Record<string, string> } }>> = {
  en: () => import('./locale/messages.en.json'),
  ja: () => import('./locale/messages.ja.json'),
};

const SAVED_KEY = 'language';

const isLanguage = (s: string | null): s is Language => LANGUAGES.some(l => l.id === s);

/** The saved choice; otherwise the first of the browser's languages the UI has (any zh-* is zh-TW); otherwise English. */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  if (isLanguage(saved)) return saved;
  for (const tag of preferred) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'zh') return 'zh-TW';
    if (base === 'en' || base === 'ja') return base;
  }
  return 'en';
}

export const language = pickLanguage(localStorage.getItem(SAVED_KEY), navigator.languages);

/** Loads the language's translations and tags the page with it; the app's modules must be imported after this. */
export async function startLanguage() {
  document.documentElement.lang = LANGUAGES.find(l => l.id === language)!.lang;
  if (language !== 'zh-TW') loadTranslations((await TRANSLATIONS[language]()).default.translations);
}

/** Saves the choice and reloads, as every text is translated once at startup. */
export function chooseLanguage(l: Language) {
  localStorage.setItem(SAVED_KEY, l);
  location.reload();
}
