// SVG view of the scene model. Node labels are real buttons over the artwork.
import type { Copy } from '../../content/ui/messages'
import { RULES } from '../core/tr01/contract'
import { Backdrop } from './Backdrop'
import { box } from './iso'
import { type NodeId, nodeIds, type SceneModel } from './scene-model'
import './world.css'

const VIEW = { width: 1200, height: 700 }

const labelAt: Record<NodeId, readonly [number, number]> = {
  gateway: [240, 368],
  api: [478, 288],
  cache: [702, 280],
  database: [944, 296],
}

function Box(props: {
  x: number
  y: number
  w: number
  d: number
  h: number
  colors: readonly [string, string, string]
}) {
  const faces = box(props.x, props.y, props.w, props.d, props.h)
  const [top, front, side] = props.colors
  return (
    <g>
      <path d={faces.front} fill={front} />
      <path d={faces.side} fill={side} />
      <path d={faces.top} fill={top} />
    </g>
  )
}

function Tower({ x, y, h, fresh }: { x: number; y: number; h: number; fresh?: boolean }) {
  const faces = box(x, y, 36, 36, h)
  return (
    <g className={fresh ? 'arrive' : undefined}>
      <Box x={x} y={y} w={36} d={36} h={h} colors={['#8fa3c4', '#51688f', '#3a4d70']} />
      {[0.18, 0.34, 0.5, 0.66, 0.82].map((level) => {
        const [ax, ay] = faces.at(-13, 18, h * level)
        const [bx, by] = faces.at(13, 18, h * level)
        return (
          <path
            key={level}
            d={`M${ax} ${ay}L${bx} ${by}`}
            stroke={fresh ? '#56f0be' : '#5bd6f5'}
            strokeWidth="4"
          />
        )
      })}
    </g>
  )
}

function Gate({ open }: { open: boolean }) {
  return (
    <g>
      <path d="M150 512L262 456L350 500L238 556Z" fill="#203a5e" />
      <g stroke="#bfeee8" strokeWidth="5">
        <path d="M168 508v-58M258 463v-58M338 498v-58M244 550v-58" />
      </g>
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <Box
            x={208 + i * 24}
            y={530 - i * 12}
            w={9}
            d={14}
            h={18}
            colors={['#cfd9ea', '#7d90b3', '#5b6d91']}
          />
          <path
            d={
              open ? `M${212 + i * 24} ${510 - i * 12}v-14` : `M${210 + i * 24} ${515 - i * 12}h14`
            }
            stroke={open ? '#56f0be' : '#ffb449'}
            strokeWidth="3"
          />
        </g>
      ))}
      <g fill="#c9d6ee">
        {[
          [132, 540],
          [150, 556],
          [172, 548],
          [190, 570],
          [120, 562],
        ].map(([x = 0, y = 0]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y - 13} r="3.6" />
            <rect x={x - 3} y={y - 9} width="6" height="11" rx="3" />
          </g>
        ))}
      </g>
      <path
        d="M150 452Q212 396 262 398Q330 412 354 440Q290 450 240 498Q200 460 150 452Z"
        fill="#3fc9c0"
        opacity=".62"
        stroke="#bfeee8"
        strokeWidth="3"
      />
      <path d="M262 398L240 498M206 420L290 468M302 414L196 462" stroke="#bfeee8" opacity=".6" />
    </g>
  )
}

function Drum({ x, y, r, h, busy }: { x: number; y: number; r: number; h: number; busy: boolean }) {
  const ry = r / 2.1
  const band = (level: number) => `M${x - r} ${y - h * level}a${r} ${ry} 0 0 0 ${r * 2} 0`
  return (
    <g>
      <path d={`M${x - r} ${y - h}v${h}a${r} ${ry} 0 0 0 ${r * 2} 0v${-h}`} fill="url(#drum)" />
      {[0.2, 0.45, 0.7].map((level) => (
        <path
          key={level}
          d={band(level)}
          fill="none"
          stroke="#ffb449"
          strokeWidth="6"
          className={busy ? 'throb' : undefined}
        />
      ))}
      <ellipse cx={x} cy={y - h} rx={r} ry={ry} fill="#c5ccda" />
      <ellipse cx={x} cy={y - h} rx={r * 0.34} ry={ry * 0.34} fill="#6b7894" />
    </g>
  )
}

function Cache({ installed }: { installed: boolean }) {
  if (!installed)
    return (
      <g stroke="#56f0be" fill="none" strokeWidth="3">
        <path d="M634 364L702 330L770 364L702 398Z" strokeDasharray="9 7" />
        <path d="M688 364h28M702 357v14" />
      </g>
    )
  return (
    <g className="arrive">
      {[0, 18, 36].map((lift) => (
        <g key={lift} transform={`translate(0 ${-lift})`} opacity=".88">
          <Box x={702} y={370} w={56} d={56} h={11} colors={['#a5efff', '#3ab3d6', '#2889ad']} />
        </g>
      ))}
    </g>
  )
}

/** Queue markers fill from the database end, five to a row. */
function Queue({ groups, remainder }: { groups: number; remainder: number }) {
  const spot = (i: number) => {
    const column = 9 - Math.floor(i / 5)
    const row = i % 5
    return [722 + (column - row) * 11.5, 486 + (column + row) * 5.75] as const
  }
  const markers = [
    ...Array.from({ length: groups }, (_, i) => ({ i, small: false })),
    ...Array.from({ length: remainder }, (_, i) => ({ i: groups + i, small: true })),
  ]
  // Paint back rows first so nearer cubes overlap them correctly.
  markers.sort((a, b) => spot(a.i)[1] - spot(b.i)[1])
  return (
    <g>
      {markers.map(({ i, small }) => {
        const [x, y] = spot(i)
        return (
          <g key={`${i}-${small}`} className="arrive">
            <Box
              x={x}
              y={y}
              w={small ? 6 : 10}
              d={small ? 6 : 10}
              h={small ? 6 : 10}
              colors={['#ffe0a3', '#ffb449', '#c9822a']}
            />
          </g>
        )
      })}
    </g>
  )
}

function Edge({ d, tone, flowing }: { d: string; tone: string; flowing: boolean }) {
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={tone} strokeWidth="10" opacity=".2" />
      <path d={d} stroke={tone} strokeWidth="3.5" className={flowing ? 'flow' : undefined} />
    </g>
  )
}

function markerAt(focus: NonNullable<SceneModel['focus']>): readonly [number, number] {
  if (focus.node === 'database' && focus.state === 'waiting') return [790, 514]
  const [x, y] = labelAt[focus.node]
  return [x - 70, y + 74]
}

export function CityScene({
  model,
  copy,
  selected,
  target,
  flowing,
  onSelect,
}: {
  model: SceneModel
  copy: Copy
  selected: NodeId | null
  target: NodeId | null
  flowing: boolean
  onSelect: (node: NodeId) => void
}) {
  const jammed = (model.queue?.total ?? 0) > 0
  const place = ([x, y]: readonly [number, number]) => ({
    left: `${(x / VIEW.width) * 100}%`,
    top: `${(y / VIEW.height) * 100}%`,
  })
  return (
    <div className="scene">
      <div className="stage">
        <svg viewBox={`0 0 ${VIEW.width} ${VIEW.height}`} aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b1426" />
              <stop offset=".22" stopColor="#223a68" />
              <stop offset=".31" stopColor="#6b6f9c" />
            </linearGradient>
            <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#35527f" />
              <stop offset="1" stopColor="#0d1c38" />
            </linearGradient>
            <linearGradient id="ground" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1b2b49" />
              <stop offset="1" stopColor="#0c1528" />
            </linearGradient>
            <linearGradient id="drum" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#8b96ad" />
              <stop offset=".35" stopColor="#d5dbe6" />
              <stop offset="1" stopColor="#4a566f" />
            </linearGradient>
            <radialGradient id="flood">
              <stop offset="0" stopColor="#fff3d0" stopOpacity=".9" />
              <stop offset="1" stopColor="#fff3d0" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="heat">
              <stop offset="0" stopColor="#ffb449" stopOpacity=".45" />
              <stop offset="1" stopColor="#ffb449" stopOpacity="0" />
            </radialGradient>
          </defs>
          <Backdrop lit={model.gateOpen} />

          {jammed && <ellipse cx="820" cy="500" rx="230" ry="110" fill="url(#heat)" />}

          <Edge d="M306 505L446 482" tone="#56f0be" flowing={flowing} />
          {model.databaseLinked && (
            <Edge
              d="M524 474C620 500 700 540 788 540S880 504 898 494"
              tone={jammed ? '#ffb449' : '#5bd6f5'}
              flowing={flowing}
            />
          )}
          {model.cache !== 'none' && (
            <Edge
              d="M520 424L652 374"
              tone={model.cache === 'all' || model.cache === 'live' ? '#ff736e' : '#5bd6f5'}
              flowing={flowing}
            />
          )}

          <Cache installed={model.cache !== 'none'} />
          {model.apiUnits === 2 && (
            <g>
              <Tower x={472} y={422} h={86} fresh />
              <Tower x={528} y={448} h={86} fresh />
            </g>
          )}
          <Tower x={450} y={460} h={112} />
          <Tower x={502} y={486} h={112} />
          {model.databaseUpgraded && (
            <g className="arrive">
              <Drum x={1012} y={448} r={38} h={76} busy={false} />
            </g>
          )}
          <Drum x={944} y={486} r={62} h={126} busy={jammed} />
          <Gate open={model.gateOpen} />
          {model.queue && <Queue groups={model.queue.groups} remainder={model.queue.remainder} />}

          {target && (
            <ellipse
              className="target"
              cx={labelAt[target][0]}
              cy={labelAt[target][1] + (target === 'database' ? 190 : target === 'api' ? 186 : 92)}
              rx="84"
              ry="36"
            />
          )}

          {model.focus && (
            <g transform={`translate(${markerAt(model.focus).join(' ')})`} className="asha">
              <circle r="17" fill="none" stroke="#f3f7fb" strokeWidth="2" />
              <circle r="9" fill="#56f0be" stroke="#04221a" strokeWidth="3" />
              <text x="24" y="6">
                {model.focus.requestId === RULES.ashaId
                  ? copy.scene.asha
                  : `#${model.focus.requestId}`}
              </text>
            </g>
          )}
        </svg>

        <fieldset className="nodes">
          <legend className="sr-only">{copy.scene.label}</legend>
          {nodeIds.map((node) => (
            <button
              key={node}
              type="button"
              data-nav
              className="node"
              data-node={node}
              data-target={target === node || undefined}
              aria-pressed={selected === node}
              style={place(labelAt[node])}
              onClick={() => onSelect(node)}
            >
              {node === 'cache' && model.cache === 'none' ? copy.scene.slot : copy.scene.node(node)}
            </button>
          ))}
        </fieldset>

        {model.queue && model.queue.total > 0 && (
          <p className="queue-count" style={place([772, 590])}>
            {copy.scene.waiting(model.queue.total.toLocaleString('en-US'))}
          </p>
        )}
        {model.gateOpen && (
          <p className="queue-count open" style={place([262, 290])}>
            {copy.scene.stadium}
          </p>
        )}
      </div>
    </div>
  )
}
