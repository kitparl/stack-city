import {
  Component,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { copy } from '../../content/ui/messages'
import { makeSave, type SaveStore } from '../platform/save'
import type { Locale } from '../platform/locale'
import { LanguageSwitch } from '../ui/components/LanguageSwitch'
import { DataFile } from '../ui/components/Notebook'
import { blank } from './profile'
import type { Registry } from './registry'
import { Report } from './Report'
import './campaign.css'
import './missions.css'

class LoadBoundary extends Component<{ children: ReactNode; message: string }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (
      <button type="button" onClick={() => location.reload()}>
        {this.props.message}
      </button>
    ) : (
      this.props.children
    )
  }
}
export function Campaign({ registry, store }: { registry: Registry; store: SaveStore }) {
  const first = Array.from(registry.keys())[0] ?? 'Report'
  const route = useCallback(() => window.location.hash.slice(1) || first, [first])
  const [active, setActive] = useState(
    () => window.location.hash.slice(1) || store.load().save?.preferences.resume || first,
  )
  const [save, setSave] = useState(() => store.load().save ?? blank())
  const [issue, setIssue] = useState(store.load().problem)
  const heading = useRef<HTMLHeadingElement>(null)
  const locale = save.preferences.locale
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const mod = registry.get(active)
  const [generation, reload] = useState(0)
  const refresh = useCallback(() => {
    const next = store.load()
    setSave(next.save ?? blank())
    setIssue(next.problem)
  }, [store])
  useEffect(() => {
    const change = () => {
      refresh()
      setActive(route())
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [refresh, route])
  useEffect(() => {
    if (mod?.embedded) return
    document.documentElement.lang = locale
    document.title = `Stack City · ${mod?.meta.title[locale] ?? 'Ticket Rush'}`
  }, [mod, locale])
  useEffect(() => {
    if (active) heading.current?.focus()
  }, [active])
  const write = (packs = save.packs, preferences = save.preferences) => {
    store.write(
      makeSave(
        mod || active === 'Report' ? { ...preferences, resume: active } : preferences,
        packs,
      ),
    )
    refresh()
  }
  const go = (id: string) => {
    window.location.hash = id
  }
  const menu = (lang: Locale, flush?: () => void) => (
    <select
      className="chapter"
      aria-label={lang === 'en' ? 'Ticket Rush missions' : 'Ticket Rush missions chuno'}
      value={active}
      onChange={(e) => {
        flush?.()
        go(e.target.value)
      }}
    >
      {!mod && active !== 'Report' && <option value={active}>{active.slice(0, 50)}</option>}
      {[...registry].map(([id, m]) => (
        <option key={id} value={id}>
          {id} · {m.meta.title[lang]}
        </option>
      ))}
      <option value="Report">{lang === 'en' ? 'Campaign debrief' : 'Campaign ka nateeja'}</option>
    </select>
  )
  const ids = [...registry.keys()]
  const next = ids[ids.indexOf(active) + 1] ?? 'Report'
  const onward = (lang: Locale, flush?: () => void) => (
    <button
      type="button"
      className="primary"
      onClick={() => {
        flush?.()
        go(next)
      }}
    >
      {lang === 'en' ? 'Next' : 'Aage'}:{' '}
      {registry.get(next)?.meta.title[lang] ??
        (lang === 'en' ? 'Light the stadium' : 'Stadium roshan karo')}{' '}
      →
    </button>
  )
  const Panel = mod?.panel
  const panel = Panel && (
    <Panel
      key={active}
      store={store}
      locale={locale}
      menu={menu}
      onward={onward}
      still={save.preferences.still}
      record={save.packs[active]}
      update={(value) => {
        const live = store.load().save ?? save
        write({ ...live.packs, [active]: mod.parse(value) }, live.preferences)
      }}
    />
  )
  if (mod?.embedded) return panel
  const replace = (ok: boolean) => {
    if (ok) {
      refresh()
      reload((n) => n + 1)
    } else setIssue('blocked')
  }
  return (
    <div
      className="sc campaign"
      lang={locale}
      data-motion={save.preferences.still ? 'reduced' : 'full'}
    >
      <header className="topbar">
        <p className="brand">
          <span className="mark" />
          Stack City
        </p>
        {menu(locale)}
        <div className="top-actions">
          <button
            type="button"
            className="toggle"
            aria-pressed={save.preferences.still}
            onClick={() =>
              write(save.packs, { ...save.preferences, still: !save.preferences.still })
            }
          >
            {copy[locale].top.motion}
          </button>
          <LanguageSwitch
            locale={locale}
            label={copy[locale].top.language}
            onChange={(l) => write(save.packs, { ...save.preferences, locale: l })}
          />
        </div>
      </header>
      <div className="camp-body">
        <div className="chapter-title">
          <div>
            <p className="eyebrow">Ticket Rush · {mod?.meta.id ?? 'Stack City'}</p>
            <h1 ref={heading} tabIndex={-1}>
              {mod?.meta.title[locale] ??
                (active === 'Report'
                  ? t('Campaign debrief', 'Campaign ka nateeja')
                  : t('Mission unavailable', 'Mission nahi mila'))}
            </h1>
          </div>
        </div>
        {issue && (
          <p className="reason" role="alert">
            {copy[locale].save[issue]}
          </p>
        )}
        <LoadBoundary
          key={`${active}-${generation}`}
          message={t('Mission could not load. Retry', 'Mission load nahi hua. Dobara chalao')}
        >
          <Suspense
            fallback={<p role="status">{t('Opening mission…', 'Mission khul raha hai…')}</p>}
          >
            {panel ??
              (active === 'Report' ? (
                <Report
                  registry={registry}
                  save={save}
                  go={go}
                  update={(v) => {
                    const live = store.load().save ?? save
                    write({ ...live.packs, Report: v }, live.preferences)
                  }}
                />
              ) : (
                <p>
                  {t(
                    'This pack is missing. Its progress stays in your file.',
                    'Ye pack nahi mila. Progress file mein rahegi.',
                  )}
                </p>
              ))}
          </Suspense>
        </LoadBoundary>
        <details className="file-tools">
          <summary>{copy[locale].notebook.data}</summary>
          <DataFile
            key={generation}
            copy={copy[locale]}
            save={{
              working: !issue,
              current: () => save,
              validate: (s) => store.validate?.(s) ?? true,
              replace: (s) => replace(store.replace(s)),
              reset: () => replace(store.reset()),
              previous: store.previous,
            }}
          />
        </details>
      </div>
    </div>
  )
}
