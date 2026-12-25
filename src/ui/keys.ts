import type { KeyboardEvent } from 'react'

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

/** Arrow keys move focus among the [data-nav] items inside a group. */
export function arrowNav(event: KeyboardEvent<HTMLElement>): HTMLElement | null {
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-nav]')]
  const at = items.indexOf(event.target as HTMLElement)
  if (at < 0) return null
  const step = STEP[event.key]
  const next =
    event.key === 'Home'
      ? items[0]
      : event.key === 'End'
        ? items.at(-1)
        : step
          ? items[(at + step + items.length) % items.length]
          : undefined
  if (!next) return null
  event.preventDefault()
  next.focus()
  return next
}
