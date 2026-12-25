import { useEffect, useRef, useState } from 'react'
import type { Copy } from '../../../content/ui/messages'
import { type Frame, RULES, type RunResult, type RunSpec } from '../../core/tr01/contract'
import { type Parsed, parseSave, type Save } from '../../platform/save'
import { num } from '../format'
import { frameAt } from '../observe'
import {
  type Journal,
  MOMENT_LIMIT,
  type Moment,
  milestones,
  NOTE_LIMIT,
  PACK,
  recordSchema,
} from '../progress'
import { designKey, type Session } from '../session'

// Reviewed in docs/RESEARCH.md, rows R1 and R2.
const READING = [
  ['Google SRE · Monitoring', 'https://sre.google/sre-book/monitoring-distributed-systems/'],
  ['Google SRE · Cascading failures', 'https://sre.google/sre-book/addressing-cascading-failures/'],
  [
    'AWS · Caching challenges',
    'https://aws.amazon.com/builders-library/caching-challenges-and-strategies/',
  ],
] as const

export type SaveControls = {
  working: boolean
  validate?: (save: Save) => boolean
  current: () => Save
  replace: (save: Save) => void
  previous: () => Save | null
  reset: () => void
}

/** Longest wait among requests answered by the shown tick. */
const longestWait = (run: RunResult, cursor: number) =>
  run.trace.reduce(
    (most, hop) =>
      hop.type === 'complete' && hop.tick <= cursor ? Math.max(most, hop.waitTicks) : most,
    0,
  )

function Words({ copy, session }: { copy: Copy; session: Session }) {
  const { run, cursor, design } = session
  const frame = frameAt(run, cursor)
  const t = copy.notebook
  const values: Record<keyof typeof t.terms, string> | null = run &&
    frame && {
      capacity: num(design.upgrades.includes('database') ? RULES.upgradedDatabase : RULES.database),
      queue: num(frame.pending),
      wait: num(longestWait(run, cursor)),
      warm: num(frame.cacheHits),
      fresh: num(frame.incorrect),
    }
  return (
    <section>
      <h3>{t.words}</h3>
      {(Object.keys(t.terms) as (keyof typeof t.terms)[]).map((id) => {
        const term = t.terms[id]
        return (
          <details key={id}>
            <summary>{term.name}</summary>
            <p>{term.meaning}</p>
            {values && (
              <p>
                {t.seenIn(cursor)} {term.example(values[id])}
              </p>
            )}
            <p className="quiet">
              {t.trapLabel} {term.trap}
            </p>
          </details>
        )
      })}
    </section>
  )
}

/** Saves progress as a dated JSON file in the browser's downloads. */
export function downloadSave(save: Save) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(save)], { type: 'application/json' }))
  link.download = `stack-city-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function DataFile({ copy, save }: { copy: Copy; save: SaveControls }) {
  const t = copy.notebook
  const [incoming, setIncoming] = useState<Parsed | null>(null)
  const [asking, setAsking] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const selection = useRef(0)
  const previous = save.previous()

  const download = () => downloadSave(save.current())
  const read = async (chosen: File | undefined) => {
    if (!chosen) return
    const ticket = ++selection.current
    setAsking(false)
    setIncoming(null)
    if (
      chosen.size > 2000000 ||
      !/\.json$/i.test(chosen.name) ||
      !['', 'application/json', 'text/json', 'text/plain', 'application/octet-stream'].includes(
        chosen.type.toLowerCase(),
      )
    ) {
      setIncoming({ ok: false, reason: 'damaged' })
      return
    }
    const text = await chosen.text().catch(() => '')
    if (ticket !== selection.current) return
    const parsed = parseSave(text)
    // A valid envelope can still carry a TR-01 record this build cannot play.
    const pack = parsed.ok ? parsed.save.packs[PACK] : undefined
    const playable = pack === undefined || recordSchema.safeParse(pack).success
    setIncoming(
      playable && (!parsed.ok || !save.validate || save.validate(parsed.save))
        ? parsed
        : { ok: false, reason: 'damaged' },
    )
  }
  const runs = (from: Save) => {
    const record = recordSchema.safeParse(from.packs[PACK])
    return record.success ? record.data.attempts.length : 0
  }
  const when = (from: Save) =>
    new Date(from.savedAt).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    })

  return (
    <section>
      <h3>{t.data}</h3>
      <p className={save.working ? undefined : 'reason'}>{save.working ? t.where : t.notSaving}</p>
      <div className="actions">
        <button type="button" onClick={download}>
          {t.exportFile}
        </button>
        <button type="button" onClick={() => file.current?.click()}>
          {t.importFile}
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label={t.importFile}
          onChange={(event) => {
            void read(event.target.files?.[0])
            event.target.value = ''
          }}
        />
        {!asking && (
          <button
            type="button"
            onClick={() => {
              selection.current++
              setIncoming(null)
              setAsking(true)
            }}
          >
            {t.reset}
          </button>
        )}
        {previous && (
          <button type="button" onClick={() => save.replace(previous)}>
            {t.restore}
          </button>
        )}
      </div>
      <div role="status">
        {incoming && !incoming.ok && (
          <p className="reason">{incoming.reason === 'newer' ? t.importNewer : t.importBad}</p>
        )}
        {incoming?.ok && (
          <p>
            {t.importPreview(when(incoming.save), runs(incoming.save))}{' '}
            {Object.keys(incoming.save.packs).join(' · ')}
          </p>
        )}
        {asking && <p>{t.resetAsk}</p>}
      </div>
      {incoming?.ok && (
        <div className="actions">
          <button type="button" className="primary" onClick={() => save.replace(incoming.save)}>
            {t.replace}
          </button>
          <button type="button" onClick={() => setIncoming(null)}>
            {t.keepIt}
          </button>
        </div>
      )}
      {asking && (
        <div className="actions">
          <button type="button" onClick={save.reset}>
            {t.resetYes}
          </button>
          <button type="button" className="primary" onClick={() => setAsking(false)}>
            {t.keepIt}
          </button>
        </div>
      )}
    </section>
  )
}

export function Notebook({
  copy,
  session,
  journal,
  save,
  onJournal,
  onOpen,
  onClose,
}: {
  copy: Copy
  session: Session
  journal: Journal
  save: SaveControls
  onJournal: (change: Partial<Journal>) => void
  /** Show a design at a tick back in the district. */
  onOpen: (spec: RunSpec, tick: number) => void
  onClose: () => void
}) {
  const t = copy.notebook
  const first = useRef<HTMLButtonElement>(null)
  useEffect(() => first.current?.focus(), [])

  const { run, cursor, attempts } = session
  // A result stays hidden until its replay has reached the last tick.
  const finished = attempts.filter((attempt) => session.finished.includes(designKey(attempt.spec)))
  const name = (spec: RunSpec) =>
    copy.problem.sample(spec.mix, spec.upgrades) + (spec.preview ? ` (${t.unsafe})` : '')
  const outcome = (frame: Frame) =>
    t.outcome(num(frame.correct), num(frame.pending), frame.cost) +
    (frame.incorrect ? `, ${t.outcomeStale(num(frame.incorrect))}` : '')
  const runFor = (spec: RunSpec) =>
    attempts.find((attempt) => designKey(attempt.spec) === designKey(spec)) ?? null
  const patch = (id: number, change: Partial<Moment>) =>
    onJournal({ moments: journal.moments.map((m) => (m.id === id ? { ...m, ...change } : m)) })

  return (
    <div className="veil notebook-veil">
      <div
        className="notebook"
        role="dialog"
        aria-modal="true"
        aria-labelledby="notebook-title"
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
      >
        <header>
          <h2 id="notebook-title">{t.title}</h2>
          <button type="button" ref={first} onClick={onClose}>
            {t.close}
          </button>
        </header>
        <div className="pages">
          <div>
            <section>
              <h3>{t.shown}</h3>
              <p className="quiet">{t.shownNote}</p>
              <ul className="shown">
                {milestones.map((id) => {
                  const proof = journal.shown[id]
                  return (
                    <li key={id} data-met={proof !== undefined}>
                      <span>
                        {t.milestones[id]}
                        <small className="evidence">
                          {proof ? t.evidence(name(proof.spec), proof.tick) : t.notYet}
                        </small>
                      </span>
                      {proof && (
                        <button
                          type="button"
                          aria-label={`${t.look}: ${t.milestones[id]}`}
                          onClick={() => onOpen(proof.spec, proof.tick)}
                        >
                          {t.look}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
            <section>
              <h3>{t.attempts}</h3>
              {finished.length ? (
                <ul className="shown">
                  {finished.map((attempt) => {
                    const final = attempt.frames.at(-1)
                    return (
                      <li key={designKey(attempt.spec)}>
                        <span>
                          {name(attempt.spec)}
                          <small className="evidence">{final && outcome(final)}</small>
                        </span>
                        <button
                          type="button"
                          aria-label={`${t.look}: ${name(attempt.spec)}`}
                          onClick={() => onOpen(attempt.spec, RULES.ticks)}
                        >
                          {t.look}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="quiet">{t.noAttempts}</p>
              )}
            </section>
          </div>
          <div>
            <section>
              <h3 id="notes-title">{t.notes}</h3>
              <label>
                <span className="quiet">{t.notesLabel}</span>
                <textarea
                  rows={5}
                  maxLength={NOTE_LIMIT}
                  value={journal.note}
                  onChange={(event) => onJournal({ note: event.target.value })}
                />
              </label>
            </section>
            <section>
              <h3>{t.moments}</h3>
              {journal.moments.map((moment) => {
                const frame = frameAt(runFor(moment.spec), moment.tick)
                return (
                  <div className="moment" key={moment.id}>
                    <p>{t.evidence(name(moment.spec), moment.tick)}</p>
                    {frame && <p className="quiet">{outcome(frame)}</p>}
                    <label>
                      <span className="sr-only">{t.momentLabel}</span>
                      <input
                        type="text"
                        maxLength={400}
                        placeholder={t.momentLabel}
                        value={moment.text}
                        onChange={(event) => patch(moment.id, { text: event.target.value })}
                      />
                    </label>
                    <div className="actions">
                      <button type="button" onClick={() => onOpen(moment.spec, moment.tick)}>
                        {t.look}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onJournal({ moments: journal.moments.filter((m) => m.id !== moment.id) })
                        }
                      >
                        {t.remove}
                      </button>
                    </div>
                  </div>
                )
              })}
              {run && cursor > 0 ? (
                <button
                  type="button"
                  disabled={journal.moments.length >= MOMENT_LIMIT}
                  onClick={() =>
                    onJournal({
                      moments: [
                        ...journal.moments,
                        {
                          id: Math.max(0, ...journal.moments.map((m) => m.id)) + 1,
                          spec: run.spec,
                          tick: cursor,
                          text: '',
                        },
                      ],
                    })
                  }
                >
                  {t.keep}: {copy.timeline.tick(cursor)}
                </button>
              ) : (
                <p className="quiet">{t.keepNeeds}</p>
              )}
            </section>
            <Words copy={copy} session={session} />
            <section>
              <h3>{t.reading}</h3>
              <p className="quiet">{t.readingNote}</p>
              <ul>
                {READING.map(([title, href]) => (
                  <li key={href}>
                    <a href={href} target="_blank" rel="noreferrer">
                      {title}
                    </a>
                  </li>
                ))}
              </ul>
            </section>
            <DataFile copy={copy} save={save} />
          </div>
        </div>
      </div>
    </div>
  )
}
