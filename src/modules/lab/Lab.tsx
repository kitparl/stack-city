import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Hints, Options, Route } from '../../campaign/parts'
import type { Locale } from '../../platform/locale'
import { Board } from './Board'
import { Controls, togglePick } from './Controls'
import {
  carry,
  settle,
  type LabRecord,
  type Level,
  offered,
  type Outcome,
  passed,
  reviewDue,
  say,
  visible,
} from './model'
import './lab.css'

/** The whole replay takes about six seconds, whatever its length. */
const pace = (frames: number) => Math.min(900, Math.max(110, 6000 / frames))

export function Lab({
  level,
  locale,
  record: r,
  update,
  onward,
  still = false,
}: {
  level: Level
  locale: Locale
  record: LabRecord
  update: (record: LabRecord) => void
  onward?: (() => ReactNode) | undefined
  still?: boolean
}) {
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const twist = r.stage === 'twist' && !!level.twist
  const saved = r[r.stage]
  const settings = useMemo(() => settle(level.controls, saved, twist), [level, saved, twist])
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [stale, setStale] = useState(false)
  const [frame, seek] = useState(0)
  const [playing, play] = useState(false)
  const [busy, setBusy] = useState(false)
  const [shown, reveal] = useState(false)
  const story = useRef<HTMLParagraphElement>(null)
  const board = useRef<HTMLElement>(null)
  const report = useRef<HTMLDivElement>(null)
  const caption = useRef<HTMLParagraphElement>(null)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [])

  const opening = useMemo(() => {
    if (level.preview) return level.preview(twist)
    const run = level.run(settings, twist)
    return run instanceof Promise ? [] : (run.frames[0]?.boards ?? [])
  }, [level, settings, twist])
  const frames = outcome?.frames ?? []
  const last = Math.max(0, frames.length - 1)
  const now = frames[Math.min(frame, last)]
  const done = !!outcome && !playing
  const won = done && !stale && passed(outcome)

  useEffect(() => {
    if (!playing) return
    if (frame >= last) {
      play(false)
      return
    }
    const timer = setTimeout(() => seek(frame + 1), pace(last + 1))
    return () => clearTimeout(timer)
  }, [playing, frame, last])
  useEffect(() => {
    const pause = () => document.hidden && play(false)
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  }, [])

  const change = (key: string, value: unknown) => {
    play(false)
    setStale(true)
    update({ ...r, [r.stage]: { ...settings, [key]: value } })
  }
  const clear = () => {
    task.current?.abort()
    setBusy(false)
    play(false)
    setOutcome(null)
    setStale(false)
    seek(0)
    reveal(false)
  }
  const enter = (stage: LabRecord['stage'], patch: Partial<LabRecord> = {}) => {
    clear()
    update({ ...r, stage, ...patch })
    // The pressed button is gone, and the new text explains what changed.
    story.current?.focus()
  }
  const run = async () => {
    if (busy) return
    const abort = new AbortController()
    task.current = abort
    setBusy(true)
    const result = await level.run(settings, twist, abort.signal)
    if (abort.signal.aborted) return
    setBusy(false)
    setOutcome(result)
    setStale(false)
    // On a phone the button sits a full screen below the board.
    if ((board.current?.getBoundingClientRect().top ?? 0) < 0) board.current?.scrollIntoView?.()
    const broke = result.checks.find((c) => !c.ok)?.at
    seek(still ? (broke ?? result.frames.length - 1) : 0)
    play(!still && result.frames.length > 1)
    const patch: Partial<LabRecord> = { runs: r.runs + 1 }
    if (passed(result)) {
      if (twist) {
        patch.transfer = settings as LabRecord['twist']
        patch.provedAt = new Date().toISOString()
        if (r.reviewing) {
          patch.reviews = r.reviews + 1
          patch.reviewing = false
        }
      } else patch.solved = settings as LabRecord['base']
    }
    update({ ...r, ...patch })
  }
  const visit = (at: number) => {
    play(false)
    seek(at)
    caption.current?.focus()
  }
  const onPick = (id: string) => {
    if (busy) return null
    for (const [key, control] of Object.entries(level.controls)) {
      if (control.kind !== 'pick' || !visible(control, twist)) continue
      if (!offered(control.items, twist).some((i) => i.id === id)) continue
      return () => change(key, togglePick(settings[key] as string[], id, control.max))
    }
    return null
  }
  const boards = now?.boards ?? opening
  const finished = level.twist ? !!r.transfer : !!r.solved
  const why = level.why
  const right = r.answer === why?.right
  const reason = why?.options[r.answer]?.[1]
  const hints = (twist && level.twistHints) || level.hints
  const good = outcome?.checks.filter((c) => c.ok).length ?? 0
  const all = outcome?.checks.length ?? 0

  const takeaway = (
    <>
      <div className="callout">
        <h3>{t('What to keep', 'Yaad rakhne ki baat')}</h3>
        <p>{say(level.lesson, locale)}</p>
      </div>
      {onward?.()}
    </>
  )

  return (
    <div className="lab">
      <p className="story" ref={story} tabIndex={-1}>
        {say((twist && level.twist) || level.story, locale)}
      </p>
      {!twist && <p className="ask">{say(level.goal, locale)}</p>}
      {twist && !level.replaces && (
        <p className="ask">
          {t(
            'Still asked, unless the change above says otherwise: ',
            'Baaki sab wahi, jo upar nahi badla: ',
          )}
          {say(level.goal, locale)}
        </p>
      )}
      {!level.free && why && (
        <Route
          label={t('Level steps', 'Level ke steps')}
          steps={[
            {
              text: t('Build it: pass every check', 'Banao: har check pass karo'),
              done: !!r.solved,
            },
            ...(level.twist
              ? [
                  {
                    text: t(
                      'Break it: hold when things change',
                      'Todo: haalat badle tab bhi chale',
                    ),
                    done: !!r.transfer,
                  },
                ]
              : []),
            ...(why
              ? [
                  {
                    text: t('Explain it: say why it worked', 'Samjhao: kyun chala'),
                    done: r.explained,
                  },
                ]
              : []),
          ]}
        />
      )}
      {reviewDue(r) && !r.reviewing && (
        <div className="callout due">
          <p>
            {t(
              'It has been a while. Rebuild the changed case from an empty desk to check that it stuck.',
              'Kaafi din ho gaye. Badla hua case shuru se banao aur dekho kitna yaad hai.',
            )}
          </p>
          <button type="button" onClick={() => enter('twist', { twist: {}, reviewing: true })}>
            {t('Start the review', 'Review shuru karo')}
          </button>
        </div>
      )}
      {level.twist && r.solved && (
        <div className="actions mode">
          {twist ? (
            <button type="button" onClick={() => enter('base')}>
              {t('Back to the first job', 'Pehle kaam par lauto')}
            </button>
          ) : (
            <button
              type="button"
              className={r.transfer ? undefined : 'primary'}
              onClick={() =>
                enter(
                  'twist',
                  Object.keys(r.twist).length
                    ? {}
                    : { twist: carry(level, r.solved ?? {}) as LabRecord['twist'] },
                )
              }
            >
              {t('Go to the changed case', 'Badle hue case par jao')}
            </button>
          )}
        </div>
      )}
      <div className="mission-grid">
        <section className="card" ref={board} aria-label={t('The board', 'Board')}>
          <div className="boards" data-stale={stale || undefined}>
            {Array.from(boards.entries()).map(([i, board]) => (
              <Board
                key={`${board.kind}-${i}`}
                board={board}
                locale={locale}
                onPick={onPick}
                onSeek={outcome ? (at) => visit(Math.min(at, last)) : undefined}
              />
            ))}
          </div>
          {now ? (
            <div className="playback">
              <p className="says" ref={caption} tabIndex={-1}>
                {say(now.say, locale)}
              </p>
              {done && !stale && !level.free && (
                <button
                  type="button"
                  className="to-checks"
                  onClick={() => {
                    report.current?.scrollIntoView?.({ block: 'center' })
                    report.current?.focus({ preventScroll: true })
                  }}
                >
                  {t(`${good} of ${all} checks passed`, `${all} mein se ${good} check pass`)} ↓
                </button>
              )}
              {frames.length > 1 && (
                <div className="player">
                  <button
                    type="button"
                    aria-label={t('One step back', 'Ek step peeche')}
                    disabled={frame === 0}
                    onClick={() => visit(frame - 1)}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!playing && frame >= last) seek(0)
                      play(!playing)
                    }}
                  >
                    {playing ? t('Pause', 'Roko') : t('Play', 'Chalao')}
                  </button>
                  <button
                    type="button"
                    aria-label={t('One step forward', 'Ek step aage')}
                    disabled={frame >= last}
                    onClick={() => visit(frame + 1)}
                  >
                    ›
                  </button>
                  <input
                    type="range"
                    aria-label={t('Replay position', 'Replay ki jagah')}
                    min={0}
                    max={last}
                    value={Math.min(frame, last)}
                    onChange={(e) => {
                      play(false)
                      seek(Number(e.target.value))
                    }}
                  />
                  <span className="quiet">
                    {Math.min(frame, last) + 1} / {last + 1}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className="quiet">
              {t(
                'This is where you start. Set it up, then run it.',
                'Shuruaat yahan se hai. Setup karo, phir chalao.',
              )}
            </p>
          )}
        </section>
        <div className="stack">
          <section className="card" aria-label={t('Your setup', 'Tumhara setup')}>
            <Controls
              controls={level.controls}
              settings={settings}
              locale={locale}
              twist={twist}
              disabled={busy}
              onChange={change}
              onRun={() => void run()}
            />
            <div className="actions">
              <button
                type="button"
                className="primary wide"
                onClick={() => (busy ? clear() : void run())}
              >
                {busy ? t('Stop', 'Roko') : t('Run it', 'Test chalao')}
              </button>
              <button
                type="button"
                className="plain"
                disabled={busy}
                onClick={() => {
                  clear()
                  update({ ...r, [r.stage]: {} })
                }}
              >
                {t('Start this setup over', 'Setup shuru se karo')}
              </button>
            </div>
          </section>
          {!level.free && (
            <section className="card" aria-label={t('Checks', 'Checks')}>
              <div role="status" ref={report} tabIndex={-1}>
                {busy && <p>{t('Running…', 'Chal raha hai…')}</p>}
                {playing && <p>{t('Watch the board…', 'Board dekho…')}</p>}
                {won && (
                  <p className="won">
                    {twist
                      ? t('It still holds. Every check passed.', 'Ab bhi chala. Har check pass.')
                      : t('It works. Every check passed.', 'Chal gaya. Har check pass.')}
                  </p>
                )}
                {done && !won && (
                  <p className="reason">
                    {stale
                      ? t('You changed the setup. Run it again.', 'Setup badla hai. Phir chalao.')
                      : t(`${good} of ${all} checks passed.`, `${all} mein se ${good} check pass.`)}
                  </p>
                )}
              </div>
              {playing && (
                <button type="button" onClick={() => play(false)}>
                  {t('Skip to the result', 'Seedha nateeja dikhao')}
                </button>
              )}
              {!outcome && !busy && (
                <p className="quiet">
                  {t(
                    'Run it to see which checks pass.',
                    'Test chalao aur dekho kaunse checks pass hote hain.',
                  )}
                </p>
              )}
              {done && (
                <ul className="checks" data-stale={stale || undefined}>
                  {outcome.checks.map((c) => (
                    <li key={say(c.label, 'en')} data-pass={c.ok}>
                      <i className="verdict" aria-hidden="true">
                        {c.ok ? '✓' : '×'}
                      </i>
                      <span>
                        <span className="sr-only">
                          {c.ok ? t('Passed:', 'Pass:') : t('Failed:', 'Fail:')}{' '}
                        </span>
                        {say(c.label, locale)}
                        {c.got !== undefined && <small>{say(c.got, locale)}</small>}
                      </span>
                      {!c.ok && c.at !== undefined && !stale && (
                        <button type="button" onClick={() => visit(c.at ?? 0)}>
                          {t('Show me', 'Dikhao')}
                          <span className="sr-only">: {say(c.label, locale)}</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {won && !twist && level.twist && !r.transfer && (
                <button
                  type="button"
                  className="primary wide"
                  onClick={() =>
                    enter('twist', { twist: carry(level, settings) as LabRecord['twist'] })
                  }
                >
                  {t('Now break it', 'Ab ise todo')}
                </button>
              )}
              <Hints key={r.stage} locale={locale} list={hints.map((h) => say(h, locale))}>
                {!twist && r.runs > 0 && !shown && (
                  <>
                    <p className="quiet">
                      {t(
                        'Seeing a working setup marks this part as solved with help. The changed case still counts in full.',
                        'Solution dekhne par ye hissa “madad se” gina jaayega. Badle hue case ka poora credit milega.',
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        clear()
                        reveal(true)
                        update({
                          ...r,
                          helped: r.helped || !r.solved,
                          base: { ...settings, ...level.solution[0] } as LabRecord['base'],
                        })
                      }}
                    >
                      {t('Fill in a working setup', 'Solution bhar do')}
                    </button>
                  </>
                )}
                {shown && (
                  <p className="quiet">
                    {t(
                      'Filled in. Run it and watch why it works.',
                      'Bhar diya. Test chalao aur dekho kyun chalta hai.',
                    )}
                  </p>
                )}
              </Hints>
            </section>
          )}
          {finished && !why && !level.free && <section className="card">{takeaway}</section>}
          {finished && why && (
            <section className="card" aria-label={t('Explain it', 'Samjhao')}>
              <Options
                legend={say(why.ask, locale)}
                value={String(r.answer)}
                options={why.options.map(([name], i) => ({
                  id: String(i),
                  name: say(name, locale),
                  about: '',
                }))}
                onPick={(id) => {
                  const answer = Number(id)
                  update({ ...r, answer, explained: r.explained || answer === why.right })
                }}
              />
              <p role="status" className={right ? 'won' : 'reason'}>
                {reason &&
                  `${right ? t('✓ Yes.', '✓ Sahi.') : t('× Not quite.', '× Nahi.')} ${say(reason, locale)}`}
              </p>
              {r.explained && takeaway}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
