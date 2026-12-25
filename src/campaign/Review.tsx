import { useState } from 'react'
import type { Locale } from '../platform/locale'

export function reviewDate(days: number, now = new Date()) {
  const next = new Date(now)
  next.setDate(next.getDate() + days)
  return next.toISOString()
}
export function Review({
  locale,
  when,
  set,
}: {
  locale: Locale
  when: string | undefined
  set: (when: string | null) => void
}) {
  const [now] = useState(() => Date.now())
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const due = when && Date.parse(when) <= now
  return (
    <details>
      <summary>
        {due
          ? t('Review due', 'Phir se practice karo')
          : t('Practice reminder', 'Practice ki yaad')}
        {when && ` · ${new Date(when).toLocaleDateString('en-IN', { dateStyle: 'medium' })}`}
      </summary>
      <p>
        {t(
          'Choose a day to revisit these skills. This reminder appears here only. Your scores stay the same.',
          'Ye skills phir kab karni hain? Yaad sirf yahan dikhegi. Score wahi rahega.',
        )}
      </p>
      <div className="actions">
        {[1, 3, 7, 14].map((days) => (
          <button key={days} type="button" onClick={() => set(reviewDate(days))}>
            {days} {t(days === 1 ? 'day' : 'days', 'din')}
          </button>
        ))}
        {when && (
          <button type="button" onClick={() => set(null)}>
            {t('Clear reminder', 'Yaad hatao')}
          </button>
        )}
      </div>
    </details>
  )
}
