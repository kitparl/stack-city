import { type ReactNode, useRef, useState } from 'react'
import { copy } from '../../content/ui/messages'
import type { Locale } from '../platform/locale'

/** The mission in three steps. The first unfinished one is where the learner is now. */
export function Route({
  label,
  steps,
}: {
  label: string
  steps: readonly { text: string; done: boolean }[]
}) {
  const now = steps.findIndex((step) => !step.done)
  return (
    <ol className="route" aria-label={label}>
      {steps.map((step, i) => (
        <li key={step.text} data-done={step.done} aria-current={i === now ? 'step' : undefined}>
          <b aria-hidden="true">{step.done ? '✓' : i + 1}</b>
          <span>
            {step.done && <span className="sr-only">✓ </span>}
            {step.text}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** One hint at a time. Anything passed as children comes after the last one. */
export function Hints({
  locale,
  list,
  children,
}: {
  locale: Locale
  list: readonly string[]
  children?: ReactNode
}) {
  const [shown, show] = useState(0)
  const t = copy[locale].hints
  const listed = useRef<HTMLOListElement>(null)
  return (
    <div className="hints">
      <h3>{t.heading}</h3>
      <ol aria-live="polite" ref={listed} tabIndex={-1}>
        {list.slice(0, shown).map((hint) => (
          <li key={hint}>{hint}</li>
        ))}
      </ol>
      {shown < list.length && (
        <button
          type="button"
          onClick={() => {
            show(shown + 1)
            // The button goes away with the last hint.
            if (shown + 1 === list.length) listed.current?.focus()
          }}
        >
          {shown ? t.more : t.next} · {shown + 1} / {list.length}
        </button>
      )}
      {shown === list.length && children}
    </div>
  )
}

/** Every option stays in view with one line on what it does. */
export function Options<T extends string>({
  legend,
  value,
  options,
  onPick,
}: {
  legend: ReactNode
  value: T
  options: readonly { id: T; name: string; about: string }[]
  onPick: (id: T) => void
}) {
  return (
    <fieldset className="options">
      <legend>{legend}</legend>
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={option.id === value}
          onClick={() => option.id !== value && onPick(option.id)}
        >
          <strong>{option.name}</strong>
          <small>{option.about}</small>
        </button>
      ))}
    </fieldset>
  )
}
