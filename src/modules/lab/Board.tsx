import type { Locale } from '../../platform/locale'
import { box } from '../../world/iso'
import type { Board as BoardModel, Node, Tone } from './boards'
import { say, type Text } from './model'

const marks: Record<Tone, string> = { idle: '', off: '', info: '', good: '✓', bad: '×', warn: '!' }

/** A small tower. Its windows take the tone of the node it stands for. */
function Tower({ size, tone }: { size: number; tone: Tone }) {
  const height = 12 + size * 11
  const { top, front, side, at } = box(40, 66, 30, 30, height)
  const windows = Array.from({ length: size }, (_, floor) =>
    [-8, 3].map((x) => {
      const z = 8 + floor * 11
      const [ax, ay] = at(x, 15, z)
      const [bx, by] = at(x + 6, 15, z)
      return `M${ax} ${ay}L${bx} ${by}l0 -6L${ax} ${ay - 6}Z`
    }),
  ).flat()
  return (
    <svg viewBox="0 0 80 84" className="tower" data-tone={tone} aria-hidden="true">
      <path className="tower-side" d={side} />
      <path className="tower-front" d={front} />
      <path className="tower-top" d={top} />
      <path className="tower-lit" d={windows.join('')} />
    </svg>
  )
}

function Graph({
  board,
  locale,
  onPick,
}: {
  board: Extract<BoardModel, { kind: 'graph' }>
  locale: Locale
  onPick: ((id: string) => (() => void) | null) | undefined
}) {
  // Towers and names are wider than a point, so the outermost ones move in a little.
  const nodes = board.nodes.map((n) => ({
    ...n,
    x: 50 + (n.x - 50) * 0.94,
    y: 50 + (n.y - 50) * 0.88,
  }))
  const at = new Map(nodes.map((n) => [n.id, n]))
  const ends = board.edges.flatMap((e) => {
    const from = at.get(e.from)
    const to = at.get(e.to)
    return from && to ? [{ ...e, a: from, b: to }] : []
  })
  const face = (n: Node) => (
    <>
      <Tower size={n.size ?? 2} tone={n.tone ?? 'idle'} />
      <span className="node-name">
        {marks[n.tone ?? 'idle'] && (
          <b className="tick" aria-hidden="true">
            {marks[n.tone ?? 'idle']}{' '}
          </b>
        )}
        {say(n.name, locale)}
      </span>
      {n.value !== undefined && <small className="value">{say(n.value, locale)}</small>}
    </>
  )
  return (
    <div className="graph">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {ends.map((e) => (
          <g key={`${e.from}-${e.to}`} data-tone={e.tone ?? 'idle'}>
            <line
              className={e.dashed ? 'road dashed' : 'road'}
              x1={e.a.x}
              y1={e.a.y}
              x2={e.b.x}
              y2={e.b.y}
            />
            {e.flow && <line className="traffic" x1={e.a.x} y1={e.a.y} x2={e.b.x} y2={e.b.y} />}
          </g>
        ))}
      </svg>
      {ends.map(
        (e) =>
          e.label !== undefined && (
            <span
              key={`${e.from}-${e.to}-label`}
              className="road-label"
              style={{ left: `${(e.a.x + e.b.x) / 2}%`, top: `${(e.a.y + e.b.y) / 2}%` }}
            >
              {say(e.label, locale)}
            </span>
          ),
      )}
      {nodes.map((n) => {
        const act = onPick?.(n.id)
        const style = { left: `${n.x}%`, top: `${n.y}%` }
        return act ? (
          <button
            key={n.id}
            type="button"
            className="node"
            data-tone={n.tone ?? 'idle'}
            style={style}
            onClick={act}
          >
            {face(n)}
          </button>
        ) : (
          <div key={n.id} className="node" data-tone={n.tone ?? 'idle'} style={style}>
            {face(n)}
          </div>
        )
      })}
    </div>
  )
}

function Lanes({
  board,
  locale,
}: {
  board: Extract<BoardModel, { kind: 'lanes' }>
  locale: Locale
}) {
  return (
    <ul className="tracks">
      {Array.from(board.rows.entries()).map(([r, row]) => (
        <li key={`${r}-${say(row.name, 'en')}`}>
          <strong>{say(row.name, locale)}</strong>
          <ol>
            {Array.from(row.cells.entries()).map(([i, c]) => (
              <li key={c.id ?? `${r}-${i}`} className="cell" data-tone={c.tone ?? 'idle'}>
                {marks[c.tone ?? 'idle'] && <b aria-hidden="true">{marks[c.tone ?? 'idle']} </b>}
                {say(c.text, locale)}
              </li>
            ))}
          </ol>
          {row.note && <small className="note">{say(row.note, locale)}</small>}
        </li>
      ))}
    </ul>
  )
}

const compact = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

function Chart({
  board,
  locale,
  onSeek,
}: {
  board: Extract<BoardModel, { kind: 'series' }>
  locale: Locale
  onSeek: ((frame: number) => void) | undefined
}) {
  const count = Math.max(...board.lines.map((l) => l.points.length), 2)
  const peak = Math.max(1, board.limit?.value ?? 0, ...board.lines.flatMap((l) => l.points)) * 1.1
  const x = (i: number) => (i / (count - 1)) * 600
  const y = (v: number) => 150 - (v / peak) * 140
  const at = Math.min(board.at, count - 1)
  const seek = (clientX: number, box: DOMRect) =>
    onSeek?.(Math.round(Math.min(1, Math.max(0, (clientX - box.left) / box.width)) * (count - 1)))
  return (
    <div className="chart">
      <ul className="legend">
        {board.lines.map((line, i) => (
          <li key={say(line.name, 'en')} data-line={i}>
            <i aria-hidden="true" />
            {say(line.name, locale)} <strong>{compact(line.points[at] ?? 0)}</strong>
          </li>
        ))}
        {board.limit && (
          <li data-line="limit">
            <i aria-hidden="true" />
            {say(board.limit.name, locale)} <strong>{compact(board.limit.value)}</strong>
          </li>
        )}
      </ul>
      {/* The playback slider reaches the same ticks from the keyboard. */}
      <svg
        viewBox="0 0 600 154"
        preserveAspectRatio="none"
        aria-hidden="true"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          seek(e.clientX, e.currentTarget.getBoundingClientRect())
        }}
        onPointerMove={(e) => e.buttons && seek(e.clientX, e.currentTarget.getBoundingClientRect())}
      >
        <line className="axis" x1="0" x2="600" y1="150" y2="150" />
        {board.limit && (
          <line
            className="limit"
            x1="0"
            x2="600"
            y1={y(board.limit.value)}
            y2={y(board.limit.value)}
          />
        )}
        {board.lines.map((line, i) => {
          const points = line.points.map((v, n) => `${x(n)},${y(v)}`)
          return (
            <g key={say(line.name, 'en')} data-line={i}>
              <polyline className="ahead" points={points.join(' ')} />
              <polyline className="line" points={points.slice(0, at + 1).join(' ')} />
            </g>
          )
        })}
        <line className="cursor" x1={x(at)} x2={x(at)} y1="4" y2="150" />
      </svg>
      <details>
        <summary>{locale === 'en' ? 'Read as a table' : 'Table mein dekho'}</summary>
        <div className="result-grid">
          <table>
            <thead>
              <tr>
                <th scope="col">tick</th>
                {board.lines.map((line) => (
                  <th scope="col" key={say(line.name, 'en')}>
                    {say(line.name, locale)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: count }, (_, i) => i).map((i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  {board.lines.map((line) => (
                    <td key={say(line.name, 'en')}>{compact(line.points[i] ?? 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

function Rows({
  board,
  locale,
}: {
  board: Extract<BoardModel, { kind: 'table' }>
  locale: Locale
}) {
  return (
    <div className="result-grid">
      <table>
        <thead>
          <tr>
            {Array.from(board.columns.entries()).map(([i, c]) => (
              <th scope="col" key={i}>
                {say(c, locale)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from(board.rows.entries()).map(([r, row]) => (
            <tr key={r} data-tone={row.tone ?? 'idle'}>
              {Array.from(row.cells.entries()).map(([i, c]) => (
                <td key={i}>
                  {i === 0 && marks[row.tone ?? 'idle'] && (
                    <b aria-hidden="true">{marks[row.tone ?? 'idle']} </b>
                  )}
                  {say(c, locale)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Board({
  board,
  locale,
  onPick,
  onSeek,
}: {
  board: BoardModel
  locale: Locale
  /** Returns what a press on this node does, or null when nothing happens. */
  onPick?: ((id: string) => (() => void) | null) | undefined
  onSeek?: ((frame: number) => void) | undefined
}) {
  const title: Text | undefined = board.title
  return (
    <div className="board" data-kind={board.kind}>
      {title && <h3>{say(title, locale)}</h3>}
      {board.kind === 'graph' ? (
        <Graph board={board} locale={locale} onPick={onPick} />
      ) : board.kind === 'lanes' ? (
        <Lanes board={board} locale={locale} />
      ) : board.kind === 'series' ? (
        <Chart board={board} locale={locale} onSeek={onSeek} />
      ) : (
        <Rows board={board} locale={locale} />
      )}
    </div>
  )
}
