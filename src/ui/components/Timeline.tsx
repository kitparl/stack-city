import { Fragment } from 'react'
import type { Copy } from '../../../content/ui/messages'
import type { Session, SessionAction } from '../session'

const SPEEDS = [0.5, 1, 2] as const

/** Only recorded ticks can be visited. Unsampled stretches are drawn as gaps. */
function Samples({
  copy,
  session,
  dispatch,
}: {
  copy: Copy
  session: Session
  dispatch: (action: SessionAction) => void
}) {
  const ticks = session.run ? [0, ...session.run.frames.map((frame) => frame.tick)] : []
  if (!ticks.length) return <p className="quiet samples">{copy.timeline.empty}</p>
  const seek = (tick: number) => dispatch({ type: 'seek', tick })

  if (ticks.length > 12)
    return (
      <input
        type="range"
        className="samples"
        aria-label={copy.timeline.label}
        aria-valuetext={copy.timeline.endOfTick(session.cursor)}
        min={0}
        max={ticks.length - 1}
        value={Math.max(0, ticks.indexOf(session.cursor))}
        onChange={(event) => seek(ticks[Number(event.target.value)] ?? 0)}
      />
    )

  return (
    <ol className="samples" aria-label={copy.timeline.label}>
      {ticks.map((tick, i) => {
        const previous = ticks[i - 1] ?? tick
        return (
          <Fragment key={tick}>
            {tick - previous > 1 && (
              <li className="gap">{copy.timeline.gap(previous + 1, tick - 1)}</li>
            )}
            <li>
              <button
                type="button"
                aria-current={session.cursor === tick ? 'step' : undefined}
                data-seen={tick <= session.cursor || undefined}
                onClick={() => seek(tick)}
              >
                {tick ? copy.timeline.tick(tick) : copy.timeline.start}
              </button>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}

export function Timeline({
  copy,
  session,
  dispatch,
  onPlay,
}: {
  copy: Copy
  session: Session
  dispatch: (action: SessionAction) => void
  onPlay: () => void
}) {
  const { playing, cursor, run } = session
  const atEnd = run !== null && cursor === run.frames.at(-1)?.tick
  return (
    <div className="timeline" data-region="timeline" tabIndex={-1}>
      <div className="transport">
        <button
          type="button"
          className="play"
          onClick={() => (playing ? dispatch({ type: 'pause' }) : onPlay())}
        >
          {playing ? copy.timeline.pause : atEnd ? copy.run.again : copy.timeline.play}
        </button>
        <button
          type="button"
          disabled={playing || atEnd}
          onClick={() => dispatch({ type: 'step' })}
        >
          {copy.timeline.step}
        </button>
        <button type="button" disabled={!run} onClick={() => dispatch({ type: 'reset' })}>
          {copy.timeline.reset}
        </button>
      </div>
      <Samples copy={copy} session={session} dispatch={dispatch} />
      <fieldset className="segmented">
        <legend className="sr-only">{copy.timeline.speed}</legend>
        {SPEEDS.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={session.speed === value}
            onClick={() => dispatch({ type: 'speed', value })}
          >
            {value}×
          </button>
        ))}
      </fieldset>
    </div>
  )
}
