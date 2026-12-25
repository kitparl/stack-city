import type { Copy } from '../../../content/ui/messages'
import { arrowNav } from '../keys'

export const TABS = ['mission', 'inspect', 'trace', 'results'] as const
export type Tab = (typeof TABS)[number]

export function Tabs({
  copy,
  tab,
  alert,
  onTab,
}: {
  copy: Copy
  tab: Tab
  alert: boolean
  onTab: (tab: Tab) => void
}) {
  return (
    <div
      className="tabs"
      role="tablist"
      aria-label={copy.tabs.label}
      onKeyDown={(event) => {
        const next = arrowNav(event)?.dataset.tab
        if (next) onTab(next as Tab)
      }}
    >
      {TABS.map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          id={`tab-${id}`}
          data-nav
          data-tab={id}
          data-alert={(id === 'results' && alert) || undefined}
          aria-selected={tab === id}
          aria-controls="tabpanel"
          tabIndex={tab === id ? 0 : -1}
          onClick={() => onTab(id)}
        >
          {copy.tabs[id]}
        </button>
      ))}
    </div>
  )
}
