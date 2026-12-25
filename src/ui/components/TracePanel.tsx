import { useState } from 'react'
import type { Copy } from '../../../content/ui/messages'
import { RULES, type TraceEvent } from '../../core/tr01/contract'
import { frameAt, hopsFor } from '../observe'
import type { Session, SessionAction } from '../session'

const label = (copy: Copy, hop: TraceEvent) =>
  hop.type === 'admit'
    ? copy.trace.admit(hop.node)
    : hop.type === 'enqueue'
      ? copy.trace.enqueue
      : copy.trace.complete(hop.node)

export function TracePanel({
  copy,
  session,
  hop,
  onHop,
  onTrace,
  onShow,
  dispatch,
}: {
  copy: Copy
  session: Session
  hop: TraceEvent | null
  onHop: (seq: number) => void
  onTrace: () => void
  /** Scrolls back to the district on small screens. */
  onShow: () => void
  dispatch: (action: SessionAction) => void
}) {
  const { run, cursor, pin } = session
  // Only an unfinished or invalid entry is held here. Otherwise the box shows the pin.
  const [draft, setDraft] = useState<string | null>(null)
  const hops = hopsFor(run, pin, cursor)
  const at = hops.findIndex((item) => item.seq === hop?.seq)
  const done = hops.some((item) => item.type === 'complete')
  const later = run?.frames.some((frame) => frame.tick > cursor) ?? false

  const follow = (value: string) => {
    const id = Number(value)
    const valid = Number.isInteger(id) && id >= 1 && id <= 1200
    setDraft(valid ? null : value)
    if (valid) dispatch({ type: 'pin', requestId: id })
  }

  return (
    <>
      <h3>{copy.trace.heading}</h3>
      <label className="request">
        {copy.trace.request}
        <input
          type="number"
          min={1}
          max={1200}
          value={draft ?? pin}
          onChange={(event) => follow(event.target.value)}
        />
      </label>
      {pin !== RULES.ashaId && (
        <button type="button" onClick={() => follow(String(RULES.ashaId))}>
          {copy.trace.follow}
        </button>
      )}

      {!run || cursor === 0 ? (
        <>
          <p>{copy.trace.none}</p>
          <button type="button" className="primary" onClick={onTrace}>
            {copy.trace.start}
          </button>
        </>
      ) : !hops.length ? (
        <p>
          {run.source === 'engine' && pin > (frameAt(run, cursor)?.arrivals ?? 0)
            ? copy.trace.notArrived(pin, cursor)
            : copy.trace.unsampled(pin)}
        </p>
      ) : (
        <>
          <p className="quiet">
            {hops[0]?.kind === 'live' ? copy.trace.liveKind : copy.trace.eventKind}
          </p>
          <ol className="hops">
            {hops.map((item) => (
              <li key={item.seq} data-hop={item.type}>
                <button
                  type="button"
                  aria-current={item.seq === hop?.seq ? 'step' : undefined}
                  onClick={() => onHop(item.seq)}
                >
                  <span>{label(copy, item)}</span>
                  <small>{copy.trace.at(item.tick)}</small>
                  {item.type === 'complete' && (
                    <small>
                      {copy.trace.waited(item.waitTicks)}. {copy.trace[item.freshness]}.
                    </small>
                  )}
                </button>
              </li>
            ))}
          </ol>
          <div className="actions">
            <button type="button" disabled={at <= 0} onClick={() => onHop(hops[at - 1]?.seq ?? 0)}>
              {copy.trace.previous}
            </button>
            <button
              type="button"
              disabled={at < 0 || at >= hops.length - 1}
              onClick={() => onHop(hops[at + 1]?.seq ?? 0)}
            >
              {copy.trace.next}
            </button>
            <button type="button" className="phone-only" onClick={onShow}>
              {copy.trace.show}
            </button>
          </div>
          {!done && (
            <div className="waiting">
              <p>{copy.trace.stillWaiting(cursor)}</p>
              {later && (
                <button type="button" onClick={() => dispatch({ type: 'step' })}>
                  {copy.trace.stepOn}
                </button>
              )}
            </div>
          )}
          {run.source === 'fixture' && <p className="quiet">{copy.trace.responseNote}</p>}
        </>
      )}
    </>
  )
}
