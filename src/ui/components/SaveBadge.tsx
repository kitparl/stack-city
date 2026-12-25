import { useSyncExternalStore } from 'react'
import { guide } from '../../../content/ui/guide'
import type { Locale } from '../../platform/locale'
import type { SaveStatus, SaveStore } from '../../platform/save'

const unknown: SaveStatus = { state: 'idle', at: null }
const never = () => () => {}

export function useSaveStatus(store: SaveStore): SaveStatus {
  return useSyncExternalStore(store.watch ?? never, store.status ?? (() => unknown))
}

export const savedTime = (at: string) =>
  new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

/** Always visible, so a player can tell their work is kept. Opens the saving part of the guide. */
export function SaveBadge({
  store,
  locale,
  onOpen,
}: {
  store: SaveStore
  locale: Locale
  onOpen: () => void
}) {
  const status = useSaveStatus(store)
  const t = guide[locale].badge
  const when = status.state === 'saved' && status.at ? t.at(savedTime(status.at)) : null
  return (
    <button
      type="button"
      className="save-badge"
      data-state={status.state}
      title={when ?? undefined}
      aria-label={`${t[status.state]}${when ? `. ${when}` : ''}. ${t.open}`}
      onClick={onOpen}
    >
      <span aria-hidden="true" className="save-dot">
        {status.state === 'off' ? '!' : status.state === 'saved' ? '✓' : ''}
      </span>
      {t[status.state]}
    </button>
  )
}
