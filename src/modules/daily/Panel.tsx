import { useMemo, useState } from 'react'
import type { PanelProps } from '../../campaign/registry'
import { Lab } from '../lab/Lab'
import { freshLab } from '../lab/model'
import { daysBefore, today } from './day'
import { daily } from './generate'
import { dailyRecord, freshDaily, keepRecent } from './record'

export default function Daily({ record, locale, update, onward, still }: PanelProps) {
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const [now] = useState(() => today())
  const [date, open] = useState(now)
  const level = useMemo(() => daily(date), [date])
  const saved = record === undefined ? freshDaily : dailyRecord.parse(record)
  const name = (day: string) =>
    new Date(`${day}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })
  return (
    <>
      <fieldset className="days">
        <legend>
          {t(
            'A new problem every day. Missed one? Play it late.',
            'Har din nayi problem. Chhoot gayi? Baad mein khelo.',
          )}
        </legend>
        {[6, 5, 4, 3, 2, 1, 0].map((back) => {
          const day = daysBefore(now, back)
          const done = !!saved.days[day]?.solved
          return (
            <button
              key={day}
              type="button"
              aria-pressed={day === date}
              data-done={done}
              onClick={() => open(day)}
            >
              {back === 0 ? t('Today', 'Aaj') : name(day)}
              <small>{done ? t('✓ solved', '✓ solved') : t('open', 'baaki')}</small>
            </button>
          )
        })}
      </fieldset>
      <Lab
        key={date}
        level={level}
        locale={locale}
        record={saved.days[date] ?? freshLab}
        update={(next) => update({ version: 1, days: keepRecent({ ...saved.days, [date]: next }) })}
        onward={onward && (() => onward(locale))}
        still={still ?? false}
      />
    </>
  )
}
