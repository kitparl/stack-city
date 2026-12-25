import { useEffect, useRef } from 'react'

/**
 * Buttons often remove or disable themselves when used. When the focused one
 * does, keep keyboard focus in the same region instead of losing it to the page.
 */
export function useFocusKeeper<T extends HTMLElement>() {
  const root = useRef<T>(null)
  const last = useRef<{ control: HTMLElement; region: HTMLElement | null } | null>(null)

  useEffect(() => {
    const node = root.current
    const remember = (event: FocusEvent) => {
      const control = event.target as HTMLElement
      last.current = { control, region: control.closest<HTMLElement>('[data-region]') }
    }
    node?.addEventListener('focusin', remember)
    return () => node?.removeEventListener('focusin', remember)
  }, [])

  useEffect(() => {
    const seen = last.current
    if (!seen?.region || (seen.control.isConnected && !seen.control.matches(':disabled'))) return
    const active = document.activeElement
    if (active !== document.body && active !== seen.control) return
    const current = seen.region.querySelector<HTMLElement>('[aria-current="step"]:not(:disabled)')
    ;(current ?? seen.region).focus()
  })

  return root
}
