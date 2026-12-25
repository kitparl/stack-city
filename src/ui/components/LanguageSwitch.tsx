import type { Locale } from '../../platform/locale'

const names: Record<Locale, string> = { en: 'English', 'hi-Latn': 'Hinglish' }

export function LanguageSwitch({
  locale,
  label,
  onChange,
}: {
  locale: Locale
  label: string
  onChange: (locale: Locale) => void
}) {
  return (
    <fieldset className="segmented">
      <legend className="sr-only">{label}</legend>
      {(Object.keys(names) as Locale[]).map((id) => (
        <button
          key={id}
          type="button"
          lang={id}
          aria-pressed={locale === id}
          onClick={() => onChange(id)}
        >
          {names[id]}
        </button>
      ))}
    </fieldset>
  )
}
