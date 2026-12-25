import type { Copy } from '../../../content/ui/messages'
import { RULES } from '../../core/tr01/contract'
import { type NodeId, nodeIds } from '../../world/scene-model'
import { num } from '../format'
import { arrowNav } from '../keys'
import { frameAt, perTick } from '../observe'
import type { Session } from '../session'

export function InspectPanel({
  copy,
  session,
  selected,
  onSelect,
}: {
  copy: Copy
  session: Session
  selected: NodeId
  onSelect: (node: NodeId) => void
}) {
  const { design, cursor, run } = session
  const frame = frameAt(run, cursor)
  const tick = perTick(run, cursor)
  const t = copy.nodes
  const installed = (node: NodeId) => node !== 'cache' || design.upgrades.includes('cache')

  const seen = (value: number | undefined) => (value === undefined ? '–' : num(value))
  const figures: Record<NodeId, [string, string][]> = {
    gateway: [
      [t.capacity, num(RULES.gateway)],
      [t.admitted, seen(frame?.admitted.gateway)],
    ],
    api: [
      [t.capacity, num(design.upgrades.includes('api') ? RULES.extraApi : RULES.api)],
      [t.admitted, seen(frame?.admitted.api)],
    ],
    cache: [
      [t.capacity, t.unlimited],
      [t.hits, seen(frame?.cacheHits)],
      [t.thisTick, seen(tick?.cacheHits)],
    ],
    database: [
      [
        t.capacity,
        num(design.upgrades.includes('database') ? RULES.upgradedDatabase : RULES.database),
      ],
      [t.done, seen(frame?.databaseWork)],
      [t.queued, seen(frame?.pending)],
      [t.thisTick, seen(tick?.databaseWork)],
    ],
  }

  const node = (id: NodeId) => copy.scene.node(id)
  const edges: [string, string, string][] = [
    [node('gateway'), node('api'), t.all],
    ...(design.routes.event === 'cache'
      ? ([[node('api'), node('cache'), t.event]] as [string, string, string][])
      : ([[node('api'), node('database'), t.event]] as [string, string, string][])),
    [node('api'), node(design.routes.live === 'cache' ? 'cache' : 'database'), t.live],
  ]

  return (
    <>
      <fieldset className="choices" onKeyDown={arrowNav}>
        <legend>{t.heading}</legend>
        {nodeIds.map((id) => (
          <button
            key={id}
            type="button"
            data-nav
            aria-pressed={selected === id}
            onClick={() => onSelect(id)}
          >
            {node(id)}
          </button>
        ))}
      </fieldset>

      <section>
        <h3>{node(selected)}</h3>
        <p>{t[selected].about}</p>
        {installed(selected) ? (
          <dl className="figures">
            {figures[selected].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="quiet">{t.absent}</p>
        )}
        <details>
          <summary>{t.evidence}</summary>
          <p>{copy.timeline.endOfTick(cursor)}</p>
          {frame && !tick && <p>{t.gapNote}</p>}
          {selected !== 'gateway' && <p>{copy.tools[selected].effect}</p>}
        </details>
      </section>

      <section>
        <table>
          <caption>{t.connections}</caption>
          <thead>
            <tr>
              <th scope="col">{t.from}</th>
              <th scope="col">{t.to}</th>
              <th scope="col">{t.carries}</th>
            </tr>
          </thead>
          <tbody>
            {edges.map(([from, to, carries]) => (
              <tr key={carries}>
                <td>{from}</td>
                <td>{to}</td>
                <td>{carries}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  )
}
