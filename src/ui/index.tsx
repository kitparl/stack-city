import type { PanelProps } from '../campaign/registry'
import { useEffect, useMemo, useRef, useState } from 'react'
import { copy as catalog } from '../../content/ui/messages'
import {
  costOf,
  RULES,
  type RunSpec,
  specSchema,
  type Upgrade,
  type WorkbenchProps,
} from '../core/tr01/contract'
import { previewMessages } from '../core/tr01/messages'
import { makeSave, type Preferences, type Save, type SaveStore } from '../platform/save'
import { supports3D } from '../platform/three'
import { City3D, type CityHandle } from '../world/City3D'
import { CityScene } from '../world/CityScene'
import type { Tier } from '../world/city3d/quality'
import { type NodeId, sceneFor } from '../world/scene-model'
import { Briefing } from './components/Briefing'
import { BuildTray } from './components/BuildTray'
import { InspectPanel } from './components/InspectPanel'
import { LanguageSwitch } from './components/LanguageSwitch'
import { Metrics } from './components/Metrics'
import { MissionPanel } from './components/MissionPanel'
import { Notebook } from './components/Notebook'
import { explain, ResultsPanel } from './components/ResultsPanel'
import { type Tab, Tabs } from './components/Tabs'
import { Timeline } from './components/Timeline'
import { TracePanel } from './components/TracePanel'
import { ViewBar } from './components/ViewBar'
import { num } from './format'
import { frameAt, hopsFor, verdict } from './observe'
import { type CacheChoice, usualCache, withTool } from './placement'
import {
  emptyJournal,
  fromRecord,
  type Journal,
  PACK,
  provenBy,
  toRecord,
  withProof,
} from './progress'
import { canEdit, createSession, type Session, type SessionAction, sessionReducer } from './session'
import './styles.css'
import { useFocusKeeper } from './useFocusKeeper'

/** Sparse samples linger long enough to read. A full run plays at its own 100 ms tick. */
const SAMPLE_MS = 1100

const prefersStill = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

type SaveProblem = 'damaged' | 'newer' | 'blocked'

type Opening = {
  epoch: number
  preferences: Preferences
  session: Session
  journal: Journal
  /** Records of other packs travel through untouched. */
  packs: Save['packs']
  problem: SaveProblem | null
  resumed: boolean
}

function openWith(
  save: Save | null,
  problem: SaveProblem | null,
  runScenario: WorkbenchProps['runScenario'],
  epoch: number,
): Opening {
  const record = save?.packs[PACK]
  const mission = record === undefined ? null : fromRecord(record, runScenario)
  return {
    epoch,
    preferences: save?.preferences ?? {
      locale: 'en',
      still: prefersStill(),
      view: '3d',
      quality: 'auto',
    },
    session: mission?.session ?? createSession(),
    journal: mission?.journal ?? emptyJournal(),
    packs: save?.packs ?? {},
    problem: record !== undefined && !mission ? 'damaged' : problem,
    resumed: mission !== null,
  }
}

/** Opens saved progress and restarts the desk whenever that progress is replaced. */
export function Workbench({
  runScenario,
  samples,
  store,
  menu,
  onward,
  tools,
}: WorkbenchProps & {
  samples?: readonly RunSpec[]
  store?: SaveStore
  menu?: PanelProps['menu']
  onward?: PanelProps['onward']
  tools?: PanelProps['tools']
}) {
  const [opening, setOpening] = useState<Opening>(() => {
    const loaded = store?.load() ?? { save: null, problem: null }
    return openWith(loaded.save, loaded.problem, runScenario, 0)
  })
  const restart = (save: Save | null) =>
    setOpening((current) => {
      const next = openWith(save, null, runScenario, current.epoch + 1)
      // Starting over keeps the chosen language and display.
      return save ? next : { ...next, preferences: current.preferences }
    })
  return (
    <Desk
      key={opening.epoch}
      runScenario={runScenario}
      samples={samples ?? []}
      menu={menu}
      onward={onward}
      tools={tools}
      store={store ?? null}
      opening={opening}
      onRestart={restart}
    />
  )
}

type Notice = SaveProblem | 'welcome' | 'lost' | 'failed' | 'slow'

function Desk({
  runScenario,
  samples,
  store,
  opening,
  menu,
  onward,
  tools,
  onRestart,
}: WorkbenchProps & {
  samples: readonly RunSpec[]
  store: SaveStore | null
  menu: PanelProps['menu'] | undefined
  onward: PanelProps['onward'] | undefined
  tools: PanelProps['tools'] | undefined
  opening: Opening
  onRestart: (save: Save | null) => void
}) {
  const reduce = useMemo(() => sessionReducer(runScenario), [runScenario])
  const [session, setSession] = useState<Session>(opening.session)
  const dispatch = (action: SessionAction) => setSession((current) => reduce(current, action))
  // Only fixture previews supply a catalog. Never probe the engine on mount.
  const fixture = samples.length > 0

  const [preferences, setPreferences] = useState(opening.preferences)
  const prefer = (change: Partial<Preferences>) => setPreferences((now) => ({ ...now, ...change }))
  const { locale, still: reduced, view, quality } = preferences
  const [journal, setJournal] = useState(opening.journal)
  const note = (change: Partial<Journal>) => setJournal((now) => ({ ...now, ...change }))
  const [briefing, setBriefing] = useState(!opening.resumed)
  const [notebook, setNotebook] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(
    opening.problem ?? (opening.resumed ? 'welcome' : null),
  )
  const [saving, setSaving] = useState(opening.problem === null && store !== null)
  const [tab, setTab] = useState<Tab>('mission')
  const [panelOpen, setPanelOpen] = useState(true)
  const [node, setNode] = useState<NodeId | null>(null)
  // A hand-picked hop holds only until playback moves.
  const [picked, setPicked] = useState<{ seq: number; cursor: number } | null>(null)
  const [placing, setPlacing] = useState<Upgrade | null>(null)
  const [cache, setCache] = useState<CacheChoice>(usualCache)
  const [canUse3D, setCanUse3D] = useState(supports3D)
  const [tier, setTier] = useState<Tier | null>(null)
  const [follow, setFollow] = useState(false)
  const threeD = view === '3d' && canUse3D
  const city = useRef<CityHandle>(null)
  const clearing = useRef<HTMLDivElement>(null)
  const retried = useRef(false)
  const firstAction = useRef<HTMLButtonElement>(null)
  const briefingButton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const district = useRef<HTMLDivElement>(null)
  const wasCovered = useRef(briefing)
  /** Where focus goes once the briefing closes. */
  const returnTo = useRef<'first' | 'briefing' | 'notebook' | 'panel'>('first')
  const notebookButton = useRef<HTMLButtonElement>(null)
  const app = useFocusKeeper<HTMLDivElement>()

  const t = catalog[locale]
  const { design, run, cursor, playing, problem, speed } = session
  const frame = frameAt(run, cursor)
  const hops = hopsFor(run, session.pin, cursor)
  const chosen = picked?.cursor === cursor ? hops.find((item) => item.seq === picked.seq) : null
  const hop = chosen ?? hops.at(-1) ?? null
  const frameMs = fixture ? SAMPLE_MS : RULES.tickMs
  const editable = canEdit(session)
  const result = run && verdict(run, cursor)

  useEffect(() => {
    document.documentElement.lang = locale
    document.title = `Stack City · ${catalog[locale].title}`
  }, [locale])

  // One recorded sample at a time. The cursor never lands between observations.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new cursor re-arms the timer.
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(
      () => setSession((current) => reduce(current, { type: 'advance' })),
      frameMs / speed,
    )
    return () => clearTimeout(timer)
  }, [playing, cursor, speed, frameMs, reduce])

  useEffect(() => {
    const onHide = () => {
      if (document.hidden) setSession((current) => reduce(current, { type: 'pause' }))
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [reduce])

  const covered = briefing || notebook
  // Focus moves only after the background stops being inert.
  useEffect(() => {
    if (wasCovered.current && !covered) {
      const target = {
        first: firstAction,
        briefing: briefingButton,
        notebook: notebookButton,
        panel,
      }[returnTo.current]
      ;(target.current ?? panel.current)?.focus()
    }
    wasCovered.current = covered
  }, [covered])

  // Evidence is recorded the moment a real observation shows it.
  useEffect(() => {
    if (!run) return
    const found = provenBy(run, cursor, session.pin)
    if (found.length) setJournal((now) => withProof(now, found, run.spec, cursor))
  }, [run, cursor, session.pin])

  const snapshot = () =>
    makeSave(
      { ...preferences, resume: PACK },
      { ...opening.packs, [PACK]: toRecord(session, journal) },
    )
  const picker = menu?.(locale, () => store?.write(snapshot()))
  const latest = useRef(snapshot)
  latest.current = snapshot

  // Nothing is written while ticks stream past. Pausing, finishing and leaving all save.
  // biome-ignore lint/correctness/useExhaustiveDependencies: these are the saved values.
  useEffect(() => {
    if (!store || playing || (!opening.resumed && briefing && !session.run)) return
    const ok = store.write(latest.current())
    setSaving(ok)
    if (!ok) setNotice((now) => now ?? 'blocked')
  }, [store, playing, session, journal, preferences])

  useEffect(() => {
    if (!store) return
    const flush = () => store.write(latest.current())
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [store])

  // One quiet second attempt after a driver reset. After that the player decides.
  const onLost = () => {
    setCanUse3D(false)
    setNotice('lost')
    if (retried.current) return
    retried.current = true
    setTimeout(() => {
      setCanUse3D(supports3D())
      setNotice((now) => (now === 'lost' ? null : now))
    }, 1500)
  }

  const play = () => {
    setPlacing(null)
    setPicked(null)
    dispatch({ type: 'run' })
  }

  /** Reduced motion skips to the result while Play still offers timed replay. */
  const runTest = () => {
    play()
    // The whole district shows what a run does better than one request.
    setFollow(false)
    city.current?.overview()
    if (reduced) dispatch({ type: 'seek', tick: RULES.ticks })
    // On a phone the pinned Run button can be far below the district it changes.
    district.current?.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }

  const trace = () => {
    returnTo.current = 'panel'
    if (!briefing) panel.current?.focus()
    setBriefing(false)
    setPicked(null)
    setPanelOpen(true)
    setTab('trace')
    setNode(null)
    setFollow(true)
    dispatch({ type: 'trace' })
  }

  const inspect = (id: NodeId) => {
    setNode(id)
    setPanelOpen(true)
    setTab('inspect')
  }

  const choosePlacing = (tool: Upgrade | null) => {
    setCache(usualCache)
    setPlacing(tool)
  }

  /** Tapping a plot opens its tool. Tapping it again builds, with the same checks as Confirm. */
  const onPlot = (tool: Upgrade) => {
    if (!editable) return
    if (placing !== tool) return choosePlacing(tool)
    const checked = specSchema.safeParse(withTool(design, tool, cache))
    if (!checked.success) return
    dispatch({ type: 'configure', spec: checked.data })
    setPlacing(null)
  }

  const followRequest = (id: number) => {
    dispatch({ type: 'pin', requestId: id })
    setPicked(null)
    setPanelOpen(true)
    setTab('trace')
  }

  const openMoment = (spec: RunSpec, tick: number) => {
    returnTo.current = 'panel'
    setNotebook(false)
    setPlacing(null)
    setPicked(null)
    setPanelOpen(true)
    setTab('results')
    dispatch({ type: 'open', spec, tick })
  }

  const selectHop = (seq: number) => {
    setPicked({ seq, cursor })
    setTab('trace')
  }

  const status = problem
    ? ''
    : playing
      ? t.status.running
      : result && frame
        ? t.status.finished(num(frame.correct), num(frame.pending))
        : cursor > 0
          ? t.status.paused(cursor)
          : session.past.length
            ? t.status.changed(costOf(design.upgrades))
            : ''

  const model = sceneFor(design, frame, hop)
  const cityState = {
    model,
    run,
    frame,
    previous: frameAt(run, cursor - 1),
    cursor,
    playing,
    speed,
    pin: session.pin,
    hop,
    hopPicked: chosen !== null && chosen !== undefined && chosen !== hops.at(-1),
    selected: node,
    placing: editable ? placing : null,
    editable,
    still: reduced,
    calm: tab === 'trace' && run !== null && !playing,
    reward: journal.shown.repair !== undefined,
  }

  const problemText =
    problem === 'run.failed' ? t.problem.failed : problem && previewMessages[locale][problem]

  return (
    <div
      className="sc"
      lang={locale}
      data-motion={reduced ? 'reduced' : 'full'}
      data-briefing={briefing}
      ref={app}
    >
      <div className="app" inert={covered}>
        <header className="topbar" data-region="top" tabIndex={-1}>
          <p className="brand">
            <span aria-hidden="true" className="mark" />
            Stack City
          </p>
          <h1 className={picker ? 'sr-only' : undefined}>{t.title}</h1>
          {picker}
          <div className="top-actions">
            {tools?.(locale, () => dispatch({ type: 'pause' }))}
            <button
              type="button"
              ref={briefingButton}
              onClick={() => {
                dispatch({ type: 'pause' })
                returnTo.current = 'briefing'
                setBriefing(true)
              }}
            >
              {t.top.briefing}
            </button>
            <button
              type="button"
              ref={notebookButton}
              onClick={() => {
                dispatch({ type: 'pause' })
                returnTo.current = 'notebook'
                setNotebook(true)
              }}
            >
              {t.notebook.open}
            </button>
            {threeD && (
              <button
                type="button"
                className="panel-toggle"
                aria-expanded={panelOpen}
                onClick={() => setPanelOpen(!panelOpen)}
              >
                {panelOpen ? t.view.hidePanel : t.view.showPanel}
              </button>
            )}
            <button
              type="button"
              className="toggle"
              aria-pressed={reduced}
              onClick={() => prefer({ still: !reduced })}
            >
              {t.top.motion}
            </button>
            <LanguageSwitch
              locale={locale}
              label={t.top.language}
              onChange={(next) => prefer({ locale: next })}
            />
          </div>
        </header>

        {fixture && (
          <p className="ribbon">
            <strong>{previewMessages[locale].notice(samples.length)}</strong>{' '}
            <span>{t.preview.limits}</span>
          </p>
        )}
        {design.preview && <p className="ribbon unsafe">{t.preview.unsafe}</p>}

        {notice && (
          <div className="notice" role="status" data-kind={notice}>
            <p>
              {notice === 'welcome'
                ? t.save.welcome(opening.session.cursor)
                : notice === 'damaged' || notice === 'newer' || notice === 'blocked'
                  ? t.save[notice]
                  : t.view[notice]}
            </p>
            {(notice === 'lost' || notice === 'failed') && (
              <button
                type="button"
                onClick={() => {
                  setNotice(null)
                  setCanUse3D(supports3D())
                }}
              >
                {t.view.retry}
              </button>
            )}
            {notice === 'slow' && (
              <button
                type="button"
                onClick={() => {
                  setNotice(null)
                  prefer({ view: 'map' })
                }}
              >
                {t.view.useMap}
              </button>
            )}
            <button type="button" onClick={() => setNotice(null)}>
              {t.problem.dismiss}
            </button>
          </div>
        )}

        <div className="layout" data-view={threeD ? '3d' : 'map'} data-panel={panelOpen}>
          {threeD && (
            <City3D
              ref={city}
              copy={t}
              state={cityState}
              quality={quality}
              follow={follow}
              area={clearing}
              onFailed={() => {
                setCanUse3D(false)
                setNotice('failed')
              }}
              events={{
                node: inspect,
                plot: onPlot,
                request: followRequest,
                tier: setTier,
                struggling: () => setNotice((now) => now ?? 'slow'),
                follow: setFollow,
                lost: onLost,
              }}
            />
          )}
          <div className="play-area">
            <div className="viewport" data-region="district" ref={district} tabIndex={-1}>
              {threeD ? (
                <div className="clearing" ref={clearing} />
              ) : (
                <CityScene
                  model={model}
                  copy={t}
                  selected={node}
                  target={editable ? placing : null}
                  flowing={playing}
                  onSelect={inspect}
                />
              )}
              <ViewBar
                copy={t}
                threeD={threeD}
                canUse3D={canUse3D}
                following={follow}
                quality={quality}
                tier={tier}
                onView={(next) => prefer({ view: next })}
                onQuality={(next) => prefer({ quality: next })}
                onFollow={() => setFollow(!follow)}
                onKey={(key) => city.current?.key(key)}
              />
              <Metrics
                copy={t}
                frame={frame}
                cost={costOf(design.upgrades)}
                sample={fixture}
                caption={t.timeline.endOfTick(cursor)}
              />

              {problem && (
                <div className="problem" role="alert">
                  <p>{problemText}</p>
                  {problem === 'fixture.unavailable' && (
                    <fieldset className="choices">
                      <legend>{t.problem.samples}</legend>
                      {[...samples]
                        .sort((a, b) => Number(b.mix === design.mix) - Number(a.mix === design.mix))
                        .map((spec) => (
                          <button
                            key={`${spec.mix}-${spec.upgrades.join('-')}`}
                            type="button"
                            onClick={() => dispatch({ type: 'configure', spec })}
                          >
                            {t.problem.sample(spec.mix, spec.upgrades)}
                          </button>
                        ))}
                    </fieldset>
                  )}
                  <button type="button" onClick={() => dispatch({ type: 'dismiss' })}>
                    {t.problem.dismiss}
                  </button>
                </div>
              )}

              {!run && !problem && !placing && (
                <button
                  type="button"
                  className="primary first-action"
                  ref={firstAction}
                  onClick={trace}
                >
                  {t.trace.start}
                </button>
              )}
            </div>
            {run && result && (
              <div className="outcome" data-pass={result.pass}>
                <div>
                  <strong>
                    {result.pass
                      ? result.efficient
                        ? t.results.efficient
                        : t.results.pass
                      : t.results.retry}
                  </strong>
                  <p>{explain(t, run, result)[0]}</p>
                  {run.source === 'fixture' && <small>{t.results.noCredit}</small>}
                </div>
                <div className="outcome-actions">
                  {result.pass &&
                    run.spec.mix === 'changed' &&
                    onward?.(locale, () => store?.write(snapshot()))}
                  {/* On a phone the results sit below the fold, so this stays even when they are open. */}
                  <button
                    type="button"
                    className={
                      tab === 'results' && (panelOpen || !threeD) ? 'phone-only' : undefined
                    }
                    onClick={() => {
                      setPanelOpen(true)
                      setTab('results')
                      panel.current?.focus()
                    }}
                  >
                    {t.tabs.results}
                  </button>
                </div>
              </div>
            )}
            <Timeline copy={t} session={session} dispatch={dispatch} onPlay={play} />
          </div>

          <aside className="panel" hidden={!panelOpen}>
            <Tabs
              copy={t}
              tab={tab}
              alert={result !== null && result !== undefined}
              onTab={setTab}
            />
            <div
              className="tabpanel"
              id="tabpanel"
              role="tabpanel"
              aria-labelledby={`tab-${tab}`}
              data-region="panel"
              ref={panel}
              tabIndex={-1}
            >
              <h2 className="sr-only">{t.tabs[tab]}</h2>
              {/* Mission and results stay mounted so hints and forecasts survive tab changes. */}
              <div hidden={tab !== 'mission'}>
                <MissionPanel
                  copy={t}
                  guess={journal.guess}
                  onGuess={(guess) => note({ guess })}
                  hints={journal.hints}
                  onHints={(hints) => note({ hints })}
                />
              </div>
              {tab === 'inspect' && (
                <InspectPanel
                  copy={t}
                  session={session}
                  selected={node ?? 'gateway'}
                  onSelect={setNode}
                />
              )}
              {tab === 'trace' && (
                <TracePanel
                  copy={t}
                  session={session}
                  hop={hop}
                  onHop={selectHop}
                  onTrace={trace}
                  onShow={() => {
                    district.current?.focus({ preventScroll: true })
                    district.current?.scrollIntoView?.({
                      block: 'start',
                      behavior: reduced ? 'auto' : 'smooth',
                    })
                  }}
                  dispatch={dispatch}
                />
              )}
              <div hidden={tab !== 'results'}>
                <ResultsPanel
                  copy={t}
                  session={session}
                  guess={journal.guess}
                  forecast={journal.forecast}
                  onForecast={(forecast) => note({ forecast })}
                  dispatch={dispatch}
                  onward={onward?.(locale, () => store?.write(snapshot()))}
                />
              </div>
            </div>
          </aside>

          <BuildTray
            copy={t}
            locale={locale}
            session={session}
            dispatch={dispatch}
            placing={placing}
            onPlacing={choosePlacing}
            cache={cache}
            onCache={setCache}
            onRun={runTest}
          />
        </div>

        <p className="sr-only" role="status">
          {status}
        </p>
      </div>

      {notebook && (
        <Notebook
          copy={t}
          session={session}
          journal={journal}
          onJournal={note}
          onOpen={openMoment}
          onClose={() => setNotebook(false)}
          save={{
            working: saving,
            validate: (save) => store?.validate?.(save) ?? true,
            current: snapshot,
            replace: (next) => {
              if (store && !store.replace(next)) {
                setSaving(false)
                return
              }
              onRestart(next)
            },
            previous: () => store?.previous() ?? null,
            reset: () => {
              if (store && !store.reset()) {
                setSaving(false)
                return
              }
              onRestart(null)
            },
          }}
        />
      )}

      {briefing && (
        <Briefing
          picker={picker}
          mix={design.mix}
          copy={t}
          locale={locale}
          reduced={reduced}
          onLocale={(next) => prefer({ locale: next })}
          onMotion={() => prefer({ still: !reduced })}
          onTrace={trace}
          onClose={() => setBriefing(false)}
        />
      )}
    </div>
  )
}
