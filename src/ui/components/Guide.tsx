import { type ReactNode, useEffect, useRef, useState } from 'react'
import { type GuideSection, guide, guideSections } from '../../../content/ui/guide'
import type { Locale } from '../../platform/locale'
import type { SaveStore } from '../../platform/save'
import { LanguageSwitch } from './LanguageSwitch'
import { downloadSave } from './Notebook'
import { savedTime, useSaveStatus } from './SaveBadge'
import './guide.css'

const SEEN = 'stack-city/guide-seen'

/** First-visit check. A blocked browser shows the guide each visit, since it cannot remember. */
export function guideSeen(box: () => Pick<Storage, 'getItem'> = () => window.localStorage) {
  try {
    return box().getItem(SEEN) === '1'
  } catch {
    return false
  }
}

export function markGuideSeen(box: () => Pick<Storage, 'setItem'> = () => window.localStorage) {
  try {
    box().setItem(SEEN, '1')
  } catch {
    // Nothing to remember it in.
  }
}

const anchor = (section: GuideSection) => `guide-${section}`

export function Guide({
  store,
  locale: initial,
  section,
  onClose,
}: {
  store: SaveStore
  locale: Locale
  section: GuideSection
  onClose: () => void
}) {
  // Only the guide changes language here. The game keeps its own setting.
  const [locale, setLocale] = useState(initial)
  const t = guide[locale]
  const status = useSaveStatus(store)
  const saved = store.load().save
  const closeButton = useRef<HTMLButtonElement>(null)
  const body = useRef<HTMLDivElement>(null)

  const show = (id: GuideSection) => {
    const target = body.current?.querySelector<HTMLElement>(`#${anchor(id)}`)
    target?.scrollIntoView?.({ block: 'start' })
    target?.focus({ preventScroll: true })
  }
  // biome-ignore lint/correctness/useExhaustiveDependencies: only where the guide first opens.
  useEffect(() => {
    if (section === 'about') closeButton.current?.focus()
    else show(section)
  }, [])

  const list = (items: string[], ordered = false) => {
    const Tag = ordered ? 'ol' : 'ul'
    return (
      <Tag>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </Tag>
    )
  }
  const pairs = (items: { name: string; text: string }[]) => (
    <dl>
      {items.map((item) => (
        <div key={item.name}>
          <dt>{item.name}</dt>
          <dd>{item.text}</dd>
        </div>
      ))}
    </dl>
  )
  const content: Record<GuideSection, ReactNode> = {
    about: list(t.about),
    loop: list(t.loop, true),
    missions: pairs(t.missions),
    controls: pairs(t.controls),
    save: (
      <>
        <p className="guide-status" data-state={status.state}>
          {t.badge[status.state]}
          {status.state === 'saved' && status.at && ` · ${t.badge.at(savedTime(status.at))}`}
        </p>
        {list(t.save)}
        {saved ? (
          <button type="button" onClick={() => downloadSave(saved)}>
            {t.download}
          </button>
        ) : (
          <p className="quiet">{t.nothingYet}</p>
        )}
      </>
    ),
  }

  return (
    <div className="sc guide-host" lang={locale}>
      <div className="veil guide-veil">
        <div
          className="guide"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-title"
          onKeyDown={(event) => event.key === 'Escape' && onClose()}
        >
          <header>
            <h2 id="guide-title">{t.title}</h2>
            <button type="button" ref={closeButton} onClick={onClose}>
              {t.close}
            </button>
          </header>
          <div className="guide-tools">
            <LanguageSwitch locale={locale} label={t.language} onChange={setLocale} />
            <nav aria-label={t.contents}>
              {guideSections.map((id) => (
                <button key={id} type="button" onClick={() => show(id)}>
                  {t.headings[id]}
                </button>
              ))}
            </nav>
          </div>
          <div className="guide-body" ref={body}>
            <p className="story">{t.intro}</p>
            {guideSections.map((id) => (
              <section key={id} aria-labelledby={anchor(id)}>
                <h3 id={anchor(id)} tabIndex={-1}>
                  {t.headings[id]}
                </h3>
                {content[id]}
              </section>
            ))}
          </div>
          <div className="actions">
            <button type="button" className="primary" onClick={onClose}>
              {t.start}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
