import { type Ref, useState } from 'react'
import type { Localized } from '../platform/locale'
import type { Save } from '../platform/save'
import { box, seeded } from '../world/iso'
import { daysBefore, today } from '../modules/daily/day'
import { dailyRecord } from '../modules/daily/record'
import type { Registry } from './registry'
import {
  type District,
  districtOf,
  districts,
  dueReviews,
  lessonsIn,
  loose,
  nextStep,
  starsOf,
} from './worlds'
import './map.css'

const WIDE = 1000
const HIGH = 474
const place = ([i, j]: readonly [number, number]) => ({
  x: WIDE / 2 + (i - j) * 122,
  y: 158 + (i + j - 2) * 63,
})

/** The river bends around the stadium. */
const water = [
  [1, 4],
  [2, 4],
  [4, 2],
  [4, 1],
] as const
const diamond = (spot: readonly [number, number]) => {
  const { x, y } = place(spot)
  return `M${x} ${y - 55}L${x + 110} ${y}L${x} ${y + 55}L${x - 110} ${y}Z`
}

type Pane = { d: string; lit: boolean }
/** Windows on the two visible walls. The share that is lit is the share of stars earned here. */
function panes(district: District, cx: number, cy: number, share: number): Pane[] {
  const roll = seeded(district.id.length * 977 + district.id.charCodeAt(0) * 31)
  const out: Pane[] = []
  for (const [x, y, wide, deep, tall] of district.towers) {
    const { at } = box(cx + x - y, cy + (x + y) / 2, wide, deep, tall)
    for (let z = 6; z + 6 <= tall; z += 9) {
      for (let a = -wide / 2 + 4; a + 5 <= wide / 2 - 2; a += 9) {
        const [x1, y1] = at(a, deep / 2, z)
        const [x2, y2] = at(a + 5, deep / 2, z)
        out.push({ d: `M${x1} ${y1}L${x2} ${y2}V${y2 - 5}L${x1} ${y1 - 5}Z`, lit: roll() < share })
      }
      for (let b = -deep / 2 + 4; b + 5 <= deep / 2 - 2; b += 9) {
        const [x1, y1] = at(wide / 2, b, z)
        const [x2, y2] = at(wide / 2, b + 5, z)
        out.push({ d: `M${x1} ${y1}L${x2} ${y2}V${y2 - 5}L${x1} ${y1 - 5}Z`, lit: roll() < share })
      }
    }
  }
  return out
}

function Stadium({ x, y, share }: { x: number; y: number; share: number }) {
  return (
    <g className="arena-shape">
      <ellipse className="bowl" cx={x} cy={y} rx="78" ry="39" />
      <ellipse className="stand" cx={x} cy={y - 14} rx="78" ry="39" />
      <ellipse className="pitch" cx={x} cy={y - 12} rx="48" ry="22" />
      {Array.from({ length: 24 }, (_, i) => (i / 24) * 2 * Math.PI).map((a, i) => {
        return (
          <circle
            key={a}
            data-lit={i / 24 < share}
            cx={x + Math.cos(a) * 63}
            cy={y - 13 + Math.sin(a) * 30.5}
            r="2.6"
          />
        )
      })}
    </g>
  )
}
function Wheel({ x, y, share }: { x: number; y: number; share: number }) {
  const spokes = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI)
  return (
    <g className="wheel">
      <path className="legs" d={`M${x - 26} ${y + 14}L${x} ${y - 62}L${x + 26} ${y + 14}`} />
      <circle className="rim" cx={x} cy={y - 62} r="54" />
      {spokes.map((a) => (
        <line key={a} x1={x} y1={y - 62} x2={x + Math.cos(a) * 54} y2={y - 62 + Math.sin(a) * 54} />
      ))}
      {spokes.map((a, i) => (
        <circle
          key={a}
          className="cabin"
          data-lit={i / 12 < share}
          cx={x + Math.cos(a) * 54}
          cy={y - 62 + Math.sin(a) * 54}
          r="5"
        />
      ))}
    </g>
  )
}

function Block({
  district,
  share,
  chosen,
}: {
  district: District
  share: number
  chosen: boolean
}) {
  const { x, y } = place(district.spot)
  const windows = panes(district, x, y, share)
  const join = (lit: boolean) => windows.flatMap((p) => (p.lit === lit ? [p.d] : [])).join('')
  return (
    <g data-chosen={chosen} data-done={share === 1}>
      <path className="plot" d={diamond(district.spot)} />
      {district.id === 'tickets' && <Stadium x={x} y={y} share={share} />}
      {district.id === 'fin' && <Wheel x={x} y={y} share={share} />}
      {[...district.towers]
        .sort((a, b) => a[0] + a[1] - b[0] - b[1] || a[4] - b[4])
        .map(([bx, by, wide, deep, tall]) => {
          const f = box(x + bx - by, y + (bx + by) / 2, wide, deep, tall)
          return (
            <g key={`${bx}/${by}/${tall}`}>
              <path className="wall-side" d={f.side} />
              <path className="wall-front" d={f.front} />
              <path className="roof" d={f.top} />
            </g>
          )
        })}
      <path className="pane" d={join(false)} />
      <path className="pane lit" d={join(true)} />
    </g>
  )
}

export function Stars({ count, label }: { count: number; label: string }) {
  return (
    <span className="stars">
      <span aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <i key={i} data-on={i < count}>
            ★
          </i>
        ))}
      </span>
      <span className="sr-only">{label}</span>
    </span>
  )
}

export function CityMap({
  registry,
  save,
  go,
  heading,
}: {
  registry: Registry
  save: Save
  go: (id: string) => void
  heading: Ref<HTMLHeadingElement>
}) {
  const locale = save.preferences.locale
  const t = (en: string, hi: string) => (locale === 'en' ? en : hi)
  const text = (l: Localized<string>) => l[locale]
  const count = new Map(lessonsIn(registry).map((id) => [id, starsOf(registry, save.packs, id)]))
  const shown = districts.filter((d) => d.lessons.some((id) => registry.has(id)))
  const all = [...count.keys()]
  const total = [...count.values()].reduce((a, b) => a + b, 0)
  const tally = (d: District) => {
    const here = d.lessons.filter((id) => registry.has(id))
    return { got: here.reduce((n, id) => n + (count.get(id) ?? 0), 0), max: here.length * 3 }
  }
  const next = nextStep(registry, save)
  const fresh = !Object.keys(save.packs).length
  const [picked, pick] = useState(() => districtOf(next)?.id ?? shown[0]?.id)
  const open = shown.find((d) => d.id === picked) ?? shown[0]
  const name = (id: string) => registry.get(id)?.meta.title[locale] ?? id
  const of3 = (n: number) => t(`${n} of 3 stars`, `3 mein se ${n} stars`)
  const due = dueReviews(registry, save.packs)
  const extra = loose(registry)
  const day = save.packs['DAY-01']
  const days = day === undefined ? {} : dailyRecord.parse(day).days
  const now = today()
  const row = (id: string, mark: string) => (
    <li key={id}>
      <button type="button" className="level-row" onClick={() => go(id)} data-next={id === next}>
        <b aria-hidden="true">{mark}</b>
        <span>
          {name(id)}
          {id === next && (
            <small className="hint">
              {fresh ? t('Start here', 'Yahan se shuru karo') : t('Next up', 'Ab ye')}
            </small>
          )}
        </span>
        <Stars count={count.get(id) ?? 0} label={of3(count.get(id) ?? 0)} />
      </button>
    </li>
  )
  return (
    <div className="home">
      <div className="welcome">
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {fresh
              ? t(
                  'The city is dark. Fix it, and it lights up.',
                  'Sheher mein andhera hai. Theek karo, roshan ho jaayega.',
                )
              : t(
                  `${total} of ${all.length * 3} lights are on`,
                  `${all.length * 3} mein se ${total} lights chalu hain`,
                )}
          </h1>
          <p>
            {fresh
              ? t(
                  `${all.length} short levels in ${shown.length} districts. In each one something is broken: build a repair, break it again, then say why it held.`,
                  `${shown.length} ilaakon mein ${all.length} chhote levels. Har ek mein kuch toota hai: sudhaar banao, use phir todo, phir batao kyun tika.`,
                )
              : t(
                  'Every star switches on windows in its district. Walk in any order.',
                  'Har star apne ilaake ki khidkiyan roshan karta hai. Kisi bhi order mein khelo.',
                )}
          </p>
        </div>
        <button type="button" className="primary go" onClick={() => go(next)}>
          <small>
            {fresh
              ? t('Start with', 'Yahan se shuru')
              : save.preferences.resume === next
                ? t('Continue', 'Jaari rakho')
                : t('Next level', 'Agla level')}
          </small>
          {name(next)}
        </button>
      </div>
      <div className="atlas">
        <div className="atlas-map">
          <svg viewBox={`0 0 ${WIDE} ${HIGH}`} aria-hidden="true">
            {water.map((spot) => (
              <path key={spot.join()} className="canal" d={diamond(spot)} />
            ))}
            {[...shown]
              .sort((a, b) => a.spot[0] + a.spot[1] - b.spot[0] - b.spot[1])
              .map((d) => {
                const { got, max } = tally(d)
                return (
                  <Block key={d.id} district={d} share={got / max} chosen={d.id === open?.id} />
                )
              })}
          </svg>
          <ul aria-label={t('Districts', 'Ilaake')}>
            {shown.map((d) => {
              const { x, y } = place(d.spot)
              const { got, max } = tally(d)
              return (
                <li
                  key={d.id}
                  style={{
                    left: `${(x / WIDE) * 100}%`,
                    top: `${((y + 48) / HIGH) * 100}%`,
                    zIndex: d.spot[0] + d.spot[1],
                  }}
                >
                  <button type="button" aria-pressed={d.id === open?.id} onClick={() => pick(d.id)}>
                    <span className="place">{text(d.name)}</span>
                    <small className="tally">
                      <span aria-hidden="true">
                        ★ {got}/{max}
                      </span>
                      <span className="sr-only">
                        {t(`${got} of ${max} stars`, `${max} mein se ${got} stars`)}
                      </span>
                    </small>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        {open && (
          <section className="card district" aria-live="polite">
            <h2>{text(open.name)}</h2>
            <p>{text(open.about)}</p>
            <ol>
              {open.warmUp && registry.has(open.warmUp) && row(open.warmUp, '↺')}
              {open.lessons
                .filter((id) => registry.has(id))
                .map((id) => row(id, String(all.indexOf(id) + 1)))}
              {open.id === 'tickets' && (
                <li>
                  <button type="button" className="level-row" onClick={() => go('Report')}>
                    <b aria-hidden="true">★</b>
                    <span>{t('Campaign debrief', 'Campaign ka nateeja')}</span>
                  </button>
                </li>
              )}
            </ol>
            {open.warmUp && registry.has(open.warmUp) && (
              <p className="quiet">
                {t(
                  '↺ is a Ticket Rush mission on the same subject. It makes a good warm-up.',
                  '↺ usi topic ka Ticket Rush mission hai. Warm-up ke liye achha hai.',
                )}
              </p>
            )}
          </section>
        )}
      </div>
      {due.length > 0 && (
        <section className="card due-list">
          <h2>{t('Worth another look', 'Ek baar phir dekho')}</h2>
          <p>
            {t(
              'You solved these a while ago. A quick second round shows what stayed.',
              'Ye kaafi pehle solve kiye the. Ek chhota round batayega kitna yaad hai.',
            )}
          </p>
          <div className="actions">
            {due.slice(0, 4).map((id) => (
              <button key={id} type="button" onClick={() => go(id)}>
                {name(id)}
              </button>
            ))}
          </div>
        </section>
      )}
      <div className="ways">
        {registry.has('DAY-01') && (
          <section className="card">
            <h2>{name('DAY-01')}</h2>
            <p>
              {t(
                'A small new problem every day, the same for everyone. The last seven stay open.',
                'Har din ek nayi chhoti problem, sabke liye wahi. Pichle saat din khule rehte hain.',
              )}
            </p>
            <p className="week">
              <span aria-hidden="true">
                {[6, 5, 4, 3, 2, 1, 0].map((back) => (
                  <i key={back} data-on={!!days[daysBefore(now, back)]?.solved} />
                ))}
              </span>
              {t(
                `${[0, 1, 2, 3, 4, 5, 6].filter((b) => days[daysBefore(now, b)]?.solved).length} of 7 solved this week`,
                `Is hafte 7 mein se ${[0, 1, 2, 3, 4, 5, 6].filter((b) => days[daysBefore(now, b)]?.solved).length} solve kiye`,
              )}
            </p>
            <button type="button" className="open" onClick={() => go('DAY-01')}>
              {days[now]?.solved
                ? t('Open today’s problem again', 'Aaj ki problem phir kholo')
                : t('Play today’s problem', 'Aaj ki problem khelo')}
            </button>
          </section>
        )}
        {registry.has('BOX-01') && (
          <section className="card">
            <h2>{name('BOX-01')}</h2>
            <p>
              {t(
                'Your own ticket site. Send crowds, crash servers, change sizes. Nothing is graded.',
                'Tumhari apni ticket site. Bheed bhejo, servers girao, size badlo. Koi marks nahi.',
              )}
            </p>
            <button type="button" className="open" onClick={() => go('BOX-01')}>
              {t('Open the sandbox', 'Sandbox kholo')}
            </button>
          </section>
        )}
        {registry.has('INT-01') && (
          <section className="card">
            <h2>{name('INT-01')}</h2>
            <p>
              {t(
                'Four system design rounds: ask, estimate, design, survive a failure, review yourself.',
                'Chaar system design rounds: poocho, andaaza lagao, design karo, failure jhelo, khud review karo.',
              )}
            </p>
            <button type="button" className="open" onClick={() => go('INT-01')}>
              {t('Practise a round', 'Ek round karo')}
            </button>
          </section>
        )}
      </div>
      {extra.length > 0 && (
        <section className="card district">
          <h2>{t('More levels', 'Aur levels')}</h2>
          <ol>{extra.map((id) => row(id, '+'))}</ol>
        </section>
      )}
    </div>
  )
}
