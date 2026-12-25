export const locales = ['en', 'hi-Latn'] as const
export type Locale = (typeof locales)[number]
export type Localized<T> = Readonly<Record<Locale, T>>

export function isLocale(value: unknown): value is Locale {
  return locales.some((locale) => locale === value)
}
