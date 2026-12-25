import { type ReactNode, useEffect, useRef } from 'react'
import type { Copy } from '../../../content/ui/messages'
import { RULES, type RunSpec } from '../../core/tr01/contract'
import type { Locale } from '../../platform/locale'
import { LanguageSwitch } from './LanguageSwitch'

export function Briefing({
  copy,
  mix,
  picker,
  locale,
  reduced,
  onLocale,
  onMotion,
  onTrace,
  onClose,
}: {
  copy: Copy
  picker?: ReactNode
  mix: RunSpec['mix']
  locale: Locale
  reduced: boolean
  onLocale: (locale: Locale) => void
  onMotion: () => void
  onTrace: () => void
  onClose: () => void
}) {
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => first.current?.focus(), [])
  return (
    <div className="veil">
      <div
        className="briefing"
        role="dialog"
        aria-modal="true"
        aria-labelledby="briefing-title"
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
      >
        <h2 id="briefing-title">{copy.briefing.title}</h2>
        <p className="story">{copy.briefing.story}</p>
        <h3>{copy.briefing.goalHeading}</h3>
        <ul>
          {copy.briefing.goals.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>
        <p className="quiet">
          {copy.traffic.total} {copy.traffic.detail(RULES.mixes[mix].event, RULES.mixes[mix].live)}
        </p>
        <div className="actions">
          <button type="button" className="primary" ref={first} onClick={onTrace}>
            {copy.briefing.trace}
          </button>
          <button type="button" onClick={onClose}>
            {copy.briefing.explore}
          </button>
        </div>
        <div className="preferences">
          <LanguageSwitch locale={locale} label={copy.top.language} onChange={onLocale} />
          <button type="button" className="toggle" aria-pressed={reduced} onClick={onMotion}>
            {copy.top.motion}
          </button>
          {picker}
        </div>
      </div>
    </div>
  )
}
