import {
  Component,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import { type GuideSection, guide } from '../../content/ui/guide'
import { copy } from '../../content/ui/messages'
import { makeSave, type SaveStore } from '../platform/save'
import type { Locale } from '../platform/locale'
import { Guide, guideSeen, markGuideSeen } from '../ui/components/Guide'
import { LanguageSwitch } from '../ui/components/LanguageSwitch'
import { DataFile } from '../ui/components/Notebook'
import { SaveBadge } from '../ui/components/SaveBadge'
import { blank } from './profile'
import { type Registry, words } from './registry'
import { CityMap } from './Map'
import { districtOf, districts, lessonsIn, loose, modes, path } from './worlds'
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
const route = () => window.location.hash.slice(1) || 'Map'
export function Campaign({ registry, store }: { registry: Registry; store: SaveStore }) {
  const [active, setActive] = useState(route)
  const [save, setSave] = useState(() => store.load().save ?? blank())
  const [issue, setIssue] = useState(store.load().problem)
  const heading = useRef<HTMLHeadingElement>(null)
  const locale = save.preferences.locale
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const mod = registry.get(active)
  const [generation, reload] = useState(0)
  // A first visit has no progress and has never closed the guide.
  const [help, setHelp] = useState<{ section: GuideSection; locale: Locale } | null>(() =>
    guideSeen() || store.load().save ? null : { section: 'about', locale },
  )
  const helpOpener = useRef<HTMLElement | null>(null)
  const openHelp = (section: GuideSection, lang: Locale) => {
    helpOpener.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setHelp({ section, locale: lang })
  }
  const closeHelp = () => {
    markGuideSeen()
    setHelp(null)
  }
  // Focus returns once the page behind stops being inert.
  const helpWasOpen = useRef(help !== null)
  useEffect(() => {
    if (helpWasOpen.current && !help) {
      const back = helpOpener.current
      const target = back?.isConnected
        ? back
        : document.querySelector<HTMLElement>('[role="dialog"] button, h1[tabindex]')
      target?.focus()
      helpOpener.current = null
    }
    helpWasOpen.current = help !== null
  }, [help])
  const tools = (lang: Locale, pause?: () => void) => (
    <>
      {active !== 'Map' && (
        <button
          type="button"
          className="map-open"
          onClick={() => {
            pause?.()
            go('Map')
          }}
        >
          City map
        </button>
      )}
      <SaveBadge
        store={store}
        locale={lang}
        onOpen={() => {
          pause?.()
          openHelp('save', lang)
        }}
      />
      <button
        type="button"
        className="guide-open"
        onClick={() => {
          pause?.()
          openHelp('about', lang)
        }}
      >
        {guide[lang].open}
      </button>
    </>
  )
  const helpDialog = help && (
    <Guide store={store} locale={help.locale} section={help.section} onClose={closeHelp} />
  )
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
  }, [refresh])
  useEffect(() => {
    if (mod?.embedded) return
    document.documentElement.lang = locale
    document.title =
      active === 'Map' ? 'Stack City' : `Stack City · ${mod?.meta.title[locale] ?? 'Ticket Rush'}`
  }, [active, mod, locale])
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
  const groups = (
    [
      ...districts.map((d) => [d.id, d.name, d.lessons] as const),
      ['more', words('More levels', 'Aur levels'), loose(registry)] as const,
      ['modes', words('Practice', 'Practice'), modes] as const,
    ] as const
  )
    .map(([key, name, list]) => [key, name, list.filter((id) => registry.has(id))] as const)
    .filter(([key, , list]) => list.length || key === 'tickets')
  const menu = (lang: Locale, flush?: () => void) => (
    <select
      className="chapter"
      aria-label={lang === 'en' ? 'Choose a level' : 'Level chuno'}
      value={active}
      onChange={(e) => {
        flush?.()
        go(e.target.value)
      }}
    >
      {!mod && !['Map', 'Report'].includes(active) && (
        <option value={active}>{active.slice(0, 50)}</option>
      )}
      <option value="Map">City map</option>
      {groups.map(([key, name, list]) => (
        <optgroup key={key} label={name[lang]}>
          {list.map((id) => (
            <option key={id} value={id}>
              {id} · {registry.get(id)?.meta.title[lang]}
            </option>
          ))}
          {key === 'tickets' && (
            <option value="Report">
              {lang === 'en' ? 'Campaign debrief' : 'Campaign ka nateeja'}
            </option>
          )}
        </optgroup>
      ))}
    </select>
  )
  const walk = path(registry)
  const next = modes.includes(active) ? 'Map' : (walk[walk.indexOf(active) + 1] ?? 'Map')
  const onward = (lang: Locale, flush?: () => void) => (
    <button
      type="button"
      className="primary"
      onClick={() => {
        flush?.()
        go(next)
      }}
    >
      {next === 'Map' ? (
        lang === 'en' ? (
          'Back to the city map'
        ) : (
          'City map par wapas'
        )
      ) : (
        <>
          {lang === 'en' ? 'Next' : 'Aage'}:{' '}
          {registry.get(next)?.meta.title[lang] ??
            (lang === 'en' ? 'Light the stadium' : 'Stadium roshan karo')}{' '}
          →
        </>
      )}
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
      tools={tools}
      record={save.packs[active]}
      update={(value) => {
        const live = store.load().save ?? save
        write({ ...live.packs, [active]: mod.parse(value) }, live.preferences)
      }}
    />
  )
  if (mod?.embedded)
    return (
      <>
        <div className="guide-behind" inert={help !== null}>
          {panel}
        </div>
        {helpDialog}
      </>
    )
  const lessons = lessonsIn(registry)
  const spot = lessons.indexOf(active)
  const area = active === 'Report' ? districts[0] : districtOf(active)
  const where =
    spot < 0
      ? (area?.name[locale] ?? 'Stack City')
      : `${area?.name[locale]} · ${t(`Level ${spot + 1} of ${lessons.length}`, `Level ${spot + 1} / ${lessons.length}`)}`
  const replace = (ok: boolean) => {
    if (ok) {
      refresh()
      reload((n) => n + 1)
    } else setIssue('blocked')
  }
  return (
    <>
      <div
        className="sc campaign"
        lang={locale}
        data-motion={save.preferences.still ? 'reduced' : 'full'}
        inert={help !== null}
      >
        <header className="topbar">
          <p className="brand">
            <span className="mark" />
            Stack City
          </p>
          {menu(locale)}
          <div className="top-actions">
            {tools(locale)}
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
          {active !== 'Map' && (
            <div className="chapter-title">
              <div>
                <p className="eyebrow">{where}</p>
                <h1 ref={heading} tabIndex={-1}>
                  {mod?.meta.title[locale] ??
                    (active === 'Report'
                      ? t('Campaign debrief', 'Campaign ka nateeja')
                      : t('Mission unavailable', 'Mission nahi mila'))}
                </h1>
              </div>
            </div>
          )}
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
                (active === 'Map' ? (
                  <CityMap registry={registry} save={save} go={go} heading={heading} />
                ) : active === 'Report' ? (
                  <Report
                    registry={registry}
                    extra={loose(registry)}
                    onward={() => onward(locale)}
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
      {helpDialog}
    </>
  )
}
