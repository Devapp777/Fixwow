/* eslint-disable react-refresh/only-export-components -- context module: provider, hook and language registry live together */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './en';
import kn from './kn';

/** Register languages here. Hindi/Tamil/Telugu: add hi.js/ta.js/te.js with the same keys. */
export const LANGUAGES = [
  { code: 'en', label: 'English', short: 'EN', dict: en },
  { code: 'kn', label: 'ಕನ್ನಡ', short: 'ಕ', dict: kn },
];

const I18nContext = createContext({ lang: 'en', setLang: () => {}, t: (k) => k });
const KEY = 'fixwow:v2:lang';

function interpolate(str, vars) {
  if (!vars) return str;
  return str.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved && LANGUAGES.some((l) => l.code === saved)) return saved;
    } catch { /* ignore */ }
    return 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'kn' ? 'kn' : 'en-IN';
    try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  }, [lang]);

  const t = useCallback(
    (key, vars) => {
      const dict = LANGUAGES.find((l) => l.code === lang)?.dict || en;
      return interpolate(dict[key] ?? en[key] ?? key, vars);
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, setLang: setLangState, t }), [lang, t]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
