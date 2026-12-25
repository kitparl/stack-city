import type { ReactNode } from 'react'
import type { Copy } from '../../../content/ui/messages'
import type { Verdict } from '../../core/tr01/assessment'
import type { Frame, RunResult } from '../../core/tr01/contract'
import { num, signed } from '../format'
import { firstDifference, frameAt, verdict } from '../observe'
import { canEdit, designKey, type Session, type SessionAction } from '../session'
import type { Guess } from './MissionPanel'

/** Every figure in these sentences comes from a recorded frame. */
export function explain(copy: Copy, run: RunResult, result: Verdict): string[] {
  const t = copy.results
  if (result.pass)
    return result.efficient || run.spec.mix === 'changed' ? [t.openGate] : [t.openGate, t.cheaper]
  const lines: string[] = []
  const final = run.frames.at(-1)
  const first = frameAt(run, 1)
  if (final?.incorrect && final.firstInvalidId !== null)
    lines.push(t.stale(final.incorrect, final.firstInvalidId))
  if (final?.pending && first) {
    if (run.spec.upgrades.includes('api')) lines.push(t.apiNoHelp)
    lines.push(
      run.spec.upgrades.includes('cache')
        ? t.cacheShort(first.cacheHits, first.databaseWork, first.pending)
        : t.jam(first.arrivals, first.correct),
    )
  }
  return lines
}

const MEASURES = [
  ['correct', (c: Copy) => c.metrics.correct],
  ['pending', (c: Copy) => c.metrics.pending],
  ['incorrect', (c: Copy) => c.metrics.incorrect],
  ['cacheHits', (c: Copy) => c.compare.hits],
  ['databaseWork', (c: Copy) => c.compare.work],
  ['cost', (c: Copy) => c.metrics.cost],
] as const satisfies readonly (readonly [keyof Frame, (c: Copy) => string])[]

function Comparison({
  copy,
  session,
  dispatch,
}: {
  copy: Copy
  session: Session
  dispatch: (action: SessionAction) => void
}) {
  const { run, cursor, attempts, design } = session
  const t = copy.compare
  const current = designKey(design)
  const others = attempts.filter((attempt) => designKey(attempt.spec) !== current)
  const before =
    others.find((attempt) => designKey(attempt.spec) === session.beforeKey) ??
    others.find((attempt) => attempt.spec.mix === design.mix) ??
    others[0]
  const after = frameAt(run, cursor)
  const prior = frameAt(before ?? null, cursor)

  if (!run || !before || !after || !prior)
    return (
      <section>
        <h3>{t.heading}</h3>
        <p className="quiet">{t.need}</p>
      </section>
    )

  const comparable = before.spec.mix === run.spec.mix
  const first = firstDifference(before, run, cursor)
  const widest = Math.max(prior.pending, after.pending, 1)
  const name = (spec: RunResult['spec']) => {
    const design = copy.problem.sample(spec.mix, spec.upgrades)
    if (!spec.preview) return design
    const route = spec.routes.event === 'cache' ? t.allCached : t.liveCached
    return `${route} · ${design}`
  }

  return (
    <section>
      <h3>{t.heading}</h3>
      <label className="request">
        {t.against}
        <select
          value={designKey(before.spec)}
          onChange={(event) => dispatch({ type: 'compare', key: event.target.value })}
        >
          {others.map((attempt) => (
            <option key={designKey(attempt.spec)} value={designKey(attempt.spec)}>
              {name(attempt.spec)}
            </option>
          ))}
        </select>
      </label>
      <p className="quiet">{t.atTick(cursor)}</p>
      {!comparable && <p className="reason">{t.workload}</p>}

      <div className="bars" aria-hidden="true">
        {(
          [
            [t.before, prior.pending],
            [t.after, after.pending],
          ] as const
        ).map(([side, value]) => (
          <div key={side}>
            <span>{side}</span>
            <i style={{ width: `${(value / widest) * 100}%` }} />
            <b>{copy.scene.waiting(num(value))}</b>
          </div>
        ))}
      </div>

      <table>
        <thead>
          <tr>
            <th scope="col">{t.measure}</th>
            <th scope="col">{t.before}</th>
            <th scope="col">{t.after}</th>
            <th scope="col">{t.change}</th>
          </tr>
        </thead>
        <tbody>
          {MEASURES.map(([field, title]) => (
            <tr key={field} data-compare={field}>
              <th scope="row">{title(copy)}</th>
              <td>{num(prior[field])}</td>
              <td>{num(after[field])}</td>
              <td>{comparable ? signed(after[field] - prior[field]) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {comparable && <p>{first === null ? t.same : t.first(first)}</p>}
    </section>
  )
}

export function ResultsPanel({
  copy,
  session,
  guess,
  forecast,
  onForecast,
  dispatch,
  onward,
}: {
  copy: Copy
  session: Session
  guess: Guess | null
  forecast: 'yes' | 'no' | null
  onForecast: (answer: 'yes' | 'no') => void
  dispatch: (action: SessionAction) => void
  /** Leads to the next mission once the surge is handled. */
  onward?: ReactNode
}) {
  const { run, cursor, design } = session
  const result = run && verdict(run, cursor)
  const t = copy.results

  return (
    <>
      {run && result ? (
        <section>
          <h3>{result.pass ? (result.efficient ? t.efficient : t.pass) : t.retry}</h3>
          <p className="quiet">{run.source === 'fixture' && t.noCredit}</p>
          <ul className="checks">
            {(Object.keys(result.checks) as (keyof typeof result.checks)[]).map((check) => (
              <li key={check} data-met={result.checks[check]}>
                <span>{t.checks[check]}</span>
                <b>{result.checks[check] ? t.met : t.missed}</b>
              </li>
            ))}
          </ul>
          {explain(copy, run, result).map((line) => (
            <p key={line}>{line}</p>
          ))}
          {!result.pass && (
            <p className="next-step">{run.spec.mix === 'changed' ? t.tryNextSurge : t.tryNext}</p>
          )}
          {onward && result.pass && run.spec.mix === 'changed' && (
            <>
              <p className="next-step">{t.surgeDone}</p>
              {onward}
            </>
          )}
          {forecast && run.spec.mix === 'changed' && (
            <p className="quiet">
              {copy.transfer.recap(
                copy.transfer[forecast],
                num(frameAt(run, cursor)?.pending ?? 0),
              )}
            </p>
          )}
          {guess && run.spec.upgrades.includes('api') && (
            <p className="quiet">{t.guessRecap(copy.prediction.options[guess])}</p>
          )}
        </section>
      ) : (
        <p>{t.notYet}</p>
      )}

      <Comparison copy={copy} session={session} dispatch={dispatch} />

      {result?.pass && design.mix === 'normal' && (
        <section>
          <h3>{copy.transfer.heading}</h3>
          <fieldset className="choices">
            <legend>{copy.transfer.question}</legend>
            {(['yes', 'no'] as const).map((answer) => (
              <button
                key={answer}
                type="button"
                aria-pressed={forecast === answer}
                onClick={() => onForecast(answer)}
              >
                {copy.transfer[answer]}
              </button>
            ))}
          </fieldset>
          <button
            type="button"
            className="primary"
            disabled={!canEdit(session)}
            onClick={() => dispatch({ type: 'configure', spec: { ...design, mix: 'changed' } })}
          >
            {copy.transfer.go}
          </button>
        </section>
      )}
    </>
  )
}
