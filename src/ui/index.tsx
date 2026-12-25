import { useEffect, useMemo, useRef, useState } from 'react'
import { copy as catalog } from '../../content/ui/messages'
import {
  costOf,
  RULES,
  type RunSpec,
  type Upgrade,
  type WorkbenchProps,
} from '../core/tr01/contract'
import { previewMessages } from '../core/tr01/messages'
import type { Locale } from '../platform/locale'
import { CityScene } from '../world/CityScene'
import { type NodeId, sceneFor } from '../world/scene-model'
import { Briefing } from './components/Briefing'
import { BuildTray } from './components/BuildTray'
import { InspectPanel } from './components/InspectPanel'
import { LanguageSwitch } from './components/LanguageSwitch'
import { Metrics } from './components/Metrics'
import { type Guess, MissionPanel } from './components/MissionPanel'
import { explain, ResultsPanel } from './components/ResultsPanel'
import { type Tab, Tabs } from './components/Tabs'
import { Timeline } from './components/Timeline'
import { TracePanel } from './components/TracePanel'
import { num } from './format'
import { frameAt, hopsFor, verdict } from './observe'
import { canEdit, createSession, type Session, type SessionAction, sessionReducer } from './session'
import './styles.css'
import { useFocusKeeper } from './useFocusKeeper'

/** Sparse samples linger long enough to read. A full run plays at its own 100 ms tick. */
const SAMPLE_MS = 1100

const prefersStill = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

export function Workbench({
  runScenario,
  samples = [],
}: WorkbenchProps & { samples?: readonly RunSpec[] }) {
  const reduce = useMemo(() => sessionReducer(runScenario), [runScenario])
  const [session, setSession] = useState<Session>(createSession)
  const dispatch = (action: SessionAction) => setSession((current) => reduce(current, action))
  // Only fixture previews supply a catalog. Never probe the engine on mount.
  const fixture = samples.length > 0

  const [locale, setLocale] = useState<Locale>('en')
  const [reduced, setReduced] = useState(prefersStill)
  const [briefing, setBriefing] = useState(true)
  const [tab, setTab] = useState<Tab>('mission')
  const [node, setNode] = useState<NodeId | null>(null)
  // A hand-picked hop holds only until playback moves.
  const [picked, setPicked] = useState<{ seq: number; cursor: number } | null>(null)
  const [placing, setPlacing] = useState<Upgrade | null>(null)
  const [guess, setGuess] = useState<Guess | null>(null)
  const firstAction = useRef<HTMLButtonElement>(null)
  const briefingButton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const district = useRef<HTMLDivElement>(null)
  const wasBriefing = useRef(true)
  /** Where focus goes once the briefing closes. */
  const returnTo = useRef<'first' | 'briefing' | 'panel'>('first')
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

  // Focus moves only after the background stops being inert.
  useEffect(() => {
    if (wasBriefing.current && !briefing) {
      const target = { first: firstAction, briefing: briefingButton, panel }[returnTo.current]
      ;(target.current ?? panel.current)?.focus()
    }
    wasBriefing.current = briefing
  }, [briefing])

  const play = () => {
    setPlacing(null)
    setPicked(null)
    dispatch({ type: 'run' })
  }

  /** Reduced motion skips to the result while Play still offers timed replay. */
  const runTest = () => {
    play()
    if (reduced) dispatch({ type: 'seek', tick: RULES.ticks })
    // On a phone the pinned Run button can be far below the district it changes.
    district.current?.scrollIntoView?.({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
  }

  const trace = () => {
    returnTo.current = 'panel'
    if (!briefing) panel.current?.focus()
    setBriefing(false)
    setPicked(null)
    setTab('trace')
    dispatch({ type: 'trace' })
  }

  const inspect = (id: NodeId) => {
    setNode(id)
    setTab('inspect')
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

  const problemText =
    problem === 'run.failed' ? t.problem.failed : problem && previewMessages[locale][problem]

  return (
    <div className="sc" lang={locale} data-motion={reduced ? 'reduced' : 'full'} ref={app}>
      <div className="app" inert={briefing}>
        <header className="topbar" data-region="top" tabIndex={-1}>
          <p className="brand">
            <span aria-hidden="true" className="mark" />
            Stack City
          </p>
          <h1>{t.title}</h1>
          <div className="top-actions">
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
              className="toggle"
              aria-pressed={reduced}
              onClick={() => setReduced(!reduced)}
            >
              {t.top.motion}
            </button>
            <LanguageSwitch locale={locale} label={t.top.language} onChange={setLocale} />
          </div>
        </header>

        {fixture && (
          <p className="ribbon">
            <strong>{previewMessages[locale].notice(samples.length)}</strong>{' '}
            <span>{t.preview.limits}</span>
          </p>
        )}
        {design.preview && <p className="ribbon unsafe">{t.preview.unsafe}</p>}

        <div className="layout">
          <div className="play-area">
            <div className="viewport" data-region="district" ref={district} tabIndex={-1}>
              <CityScene
                model={sceneFor(design, frame, hop)}
                copy={t}
                selected={node}
                target={editable ? placing : null}
                flowing={playing}
                onSelect={inspect}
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
                {tab !== 'results' && (
                  <button type="button" onClick={() => setTab('results')}>
                    {t.tabs.results}
                  </button>
                )}
              </div>
            )}
            <Timeline copy={t} session={session} dispatch={dispatch} onPlay={play} />
          </div>

          <aside className="panel">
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
                <MissionPanel copy={t} guess={guess} onGuess={setGuess} />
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
                  dispatch={dispatch}
                />
              )}
              <div hidden={tab !== 'results'}>
                <ResultsPanel copy={t} session={session} guess={guess} dispatch={dispatch} />
              </div>
            </div>
          </aside>

          <BuildTray
            copy={t}
            locale={locale}
            session={session}
            dispatch={dispatch}
            placing={placing}
            onPlacing={setPlacing}
            onRun={runTest}
          />
        </div>

        <p className="sr-only" role="status">
          {status}
        </p>
      </div>

      {briefing && (
        <Briefing
          mix={design.mix}
          copy={t}
          locale={locale}
          reduced={reduced}
          onLocale={setLocale}
          onMotion={() => setReduced(!reduced)}
          onTrace={trace}
          onClose={() => setBriefing(false)}
        />
      )}
    </div>
  )
}
