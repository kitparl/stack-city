import { chart, edge, graph, node, table, type Tone } from '../boards'
import { choice, type Frame, level, number, toggle, w } from '../model'

/** Nothing to pass here. A small queueing model, tick by tick, that the learner can push around. */
const sandbox = level({
  id: 'BOX-01',
  free: true,
  story: w(
    'Your own ticket site. No goal, no stars, no way to fail. Change one thing, run it and see what moves.',
    'Tumhari apni ticket site. Na goal, na stars, na fail. Ek cheez badlo, chalao aur dekho kya hilta hai.',
  ),
  goal: w(
    'Things to try: find the smallest site that survives the opening bell. Then switch off a server. Then see what a line at the door changes.',
    'Karke dekho: sabse chhoti site dhoondho jo pehli ghanti jhel jaaye. Phir ek server band karo. Phir dekho darwaze ki line se kya badalta hai.',
  ),
  controls: {
    crowd: choice(w('Traffic', 'Traffic'), 'bell', [
      ['steady', w('Even all day', 'Poora din barabar')],
      [
        'bell',
        w('Opening bell', 'Pehli ghanti'),
        w('Five times as many at the start.', 'Shuru mein paanch guna.'),
      ],
      ['waves', w('Waves', 'Lehrein'), w('A rush every 12 ticks.', 'Har 12 tick par bheed.')],
    ]),
    fans: number(w('Fans per tick on average', 'Har tick average fans'), [10, 200, 10], 60),
    servers: number(
      w('Servers (30 fans per tick each)', 'Servers (har ek 30 fans per tick)'),
      [1, 12, 1],
      3,
    ),
    cache: number(w('Reads answered by the cache', 'Cache se milne wale jawab'), [0, 95, 5], 0, {
      unit: '%',
    }),
    db: number(
      w('Database operations per tick', 'Database operations per tick'),
      [50, 600, 50],
      200,
    ),
    door: toggle(w('Line at the door', 'Darwaze par line'), {
      help: w(
        'Lets in only as many fans as the slowest part can serve.',
        'Utne hi fans andar jitne sabse slow part sambhal sake.',
      ),
    }),
    trouble: choice(w('Trouble at tick 20', 'Tick 20 par gadbad'), 'none', [
      ['none', w('None', 'Kuch nahi')],
      ['server', w('Two servers crash', 'Do servers crash')],
      ['db', w('The database drops to half speed', 'Database aadhi speed par')],
      [
        'cache',
        w('The cache is emptied', 'Cache khaali ho gaya'),
        w('It needs 10 ticks to fill again.', 'Phir bharne mein 10 tick.'),
      ],
    ]),
  },
  run({ crowd, fans, servers, cache, db, door, trouble }) {
    const ticks = 48
    const shape = Array.from({ length: ticks }, (_, t) =>
      crowd === 'steady'
        ? 1
        : crowd === 'bell'
          ? 0.55 + 4.6 * Math.exp(-t / 5)
          : 1 + 0.9 * Math.sin((t / 12) * 2 * Math.PI),
    )
    const mean = shape.reduce((a, b) => a + b, 0) / ticks
    let queue = 0
    let outside = 0
    let lost = 0
    let total = 0
    const rows = shape.map((s, t) => {
      const hurt = t >= 20
      const come = Math.round((fans * s) / mean)
      const up = Math.max(0, servers - (hurt && trouble === 'server' ? 2 : 0))
      const hit = (cache / 100) * (hurt && trouble === 'cache' ? Math.min(1, (t - 20) / 10) : 1)
      const speed = hurt && trouble === 'db' ? db / 2 : db
      // Each fan looks at four pages and writes once.
      const perFan = 4 * (1 - hit) + 1
      const room = Math.floor(Math.min(up * 30, speed / perFan))
      outside += come
      const letIn = door ? Math.min(outside, Math.max(0, room - queue)) : outside
      outside -= letIn
      queue += letIn
      const served = Math.min(queue, room)
      queue -= served
      // Fans give up after waiting inside for about four ticks.
      const gone = Math.max(0, queue - room * 4)
      queue -= gone
      lost += gone
      total += served
      const slowest = up * 30 <= speed / perFan ? 'app' : 'db'
      return {
        come,
        served,
        queue,
        outside,
        gone,
        room,
        up,
        hit,
        speed,
        slowest,
        wait: room ? (queue + outside) / room : 99,
        load: Math.round(served * perFan),
      }
    })
    const line = { name: w('Fans arriving', 'Aane wale fans'), points: rows.map((r) => r.come) }
    const done = { name: w('Fans served', 'Jinka kaam hua'), points: rows.map((r) => r.served) }
    const inside = { name: w('Waiting inside', 'Andar ruke'), points: rows.map((r) => r.queue) }
    const outer = {
      name: w('Waiting at the door', 'Darwaze par ruke'),
      points: rows.map((r) => r.outside),
    }
    const frames: Frame[] = rows.map((r, t) => {
      const full = r.served >= r.room
      const tone = (part: string): Tone =>
        full && r.slowest === part ? (r.queue + r.outside > r.room ? 'bad' : 'warn') : 'good'
      return {
        say: r.gone
          ? w(
              `Tick ${t}: ${r.gone} fans give up. The ${r.slowest === 'db' ? 'database' : 'servers'} cannot keep up.`,
              `Tick ${t}: ${r.gone} fans haar kar chale gaye. ${r.slowest === 'db' ? 'Database' : 'Servers'} peeche reh gaye.`,
            )
          : r.queue + r.outside
            ? w(
                `Tick ${t}: about ${r.wait.toFixed(1)} ticks of waiting.`,
                `Tick ${t}: lagbhag ${r.wait.toFixed(1)} tick ka intezaar.`,
              )
            : w(`Tick ${t}: everyone is served at once.`, `Tick ${t}: sabka kaam turant.`),
        boards: [
          graph(
            [
              node('door', 9, 50, w('Door', 'Darwaza'), {
                value: `${r.outside}`,
                tone: r.outside ? 'info' : 'idle',
                size: 1,
              }),
              node('app', 38, 50, w('Servers', 'Servers'), {
                value: `${r.up} × 30`,
                tone: r.up ? tone('app') : 'bad',
                size: Math.min(4, 1 + Math.ceil(r.up / 4)),
              }),
              node('cache', 68, 18, 'Cache', {
                value: `${Math.round(r.hit * 100)}%`,
                tone: r.hit ? 'good' : 'off',
                size: 1,
              }),
              node('db', 86, 70, 'Database', {
                value: `${r.load} / ${r.speed}`,
                tone: tone('db'),
                size: 3,
              }),
            ],
            [
              edge('door', 'app', { flow: r.served > 0 }),
              edge('app', 'cache', { flow: r.hit > 0, dashed: r.hit === 0 }),
              edge('app', 'db', {
                flow: r.served > 0,
                tone: tone('db') === 'bad' ? 'bad' : 'idle',
              }),
            ],
          ),
          chart(w('Arriving and served', 'Aaye aur nipte'), t, [line, done]),
          chart(w('Where fans wait', 'Fans kahan ruke hain'), t, [inside, outer]),
          table(
            [w('Whole run', 'Poora run'), ''],
            [
              { cells: [w('Served', 'Kaam hua'), total] },
              {
                cells: [w('Gave up', 'Haar gaye'), lost],
                tone: lost ? ('bad' as const) : ('idle' as const),
              },
              {
                cells: [w('Still waiting at the end', 'Aakhir mein ruke hue'), queue + outside],
                tone: queue + outside > fans ? ('warn' as const) : ('idle' as const),
              },
              {
                cells: [
                  w(
                    'Coins for this site (server 4, 50 operations 2, cache 4)',
                    'Is site ke coins (server 4, 50 operations 2, cache 4)',
                  ),
                  servers * 4 + (db / 50) * 2 + (cache ? 4 : 0),
                ],
              },
            ],
          ),
        ],
      }
    })
    return { frames, checks: [] }
  },
  solution: [{}],
  hints: [],
  lesson: w(
    'Only the slowest part decides how many fans get through. Making any other part bigger changes nothing.',
    'Kitne fans niptenge, ye sirf sabse slow part tay karta hai. Koi aur part bada karne se kuch nahi badalta.',
  ),
})

export default [sandbox]
