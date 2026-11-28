import { LANGUAGES, useI18n } from '../../i18n';

export default function LangToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="langtoggle" role="group" aria-label={t('nav.language')}>
      {LANGUAGES.map((l) => (
        <button key={l.code} type="button" lang={l.code} aria-pressed={lang === l.code} onClick={() => setLang(l.code)} title={l.label}>
          {l.short}
        </button>
      ))}
    </div>
  );
}
