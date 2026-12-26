import { dayNumber } from './day'
import { type Board, cell, edge, graph, lanes, node, table, type Tone } from '../lab/boards'
import {
  assign,
  type Check,
  type Control,
  choice,
  type Frame,
  type Level,
  level,
  number,
  order,
  pick,
  type Settings,
  settle,
  type Text,
  toggle,
  w,
} from '../lab/model'

type Roll = {
  /** Whole number from low to high, both included. */
  int: (low: number, high: number) => number
  one: <T>(list: readonly T[]) => T
  mix: <T>(list: readonly T[]) => T[]
}
/** The same seed gives the same puzzle in every browser. */
function rolls(seed: number): Roll {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let x = Math.imul(state ^ (state >>> 15), 1 | state)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
  const int = (low: number, high: number) => low + Math.floor(next() * (high - low + 1))
  return {
    int,
    one: (list) => list[int(0, list.length - 1)] as (typeof list)[number],
    mix(list) {
      const out = [...list]
      for (let i = out.length - 1; i > 0; i--) {
        const j = int(0, i)
        ;[out[i], out[j]] = [out[j] as (typeof out)[number], out[i] as (typeof out)[number]]
      }
      return out
    },
  }
}

/** Every setting a control can take. Puzzles keep these small enough to try them all. */
function values(control: Control): unknown[] {
  switch (control.kind) {
    case 'choice':
      return control.options.map((o) => o.id)
    case 'number':
      return Array.from(
        { length: Math.round((control.max - control.min) / control.step) + 1 },
        (_, i) => control.min + i * control.step,
      )
    case 'toggle':
      return [false, true]
    case 'pick':
      // Each bit of n says whether one item is in the set.
      return Array.from({ length: 2 ** control.items.length }, (_, n) =>
        control.items.flatMap(({ id }, i) => ((n >> i) & 1 ? [id] : [])),
      ).filter((s) => s.length <= control.max)
    case 'order': {
      const all = (ids: string[]): string[][] =>
        ids.length
          ? ids.flatMap((id) => all(ids.filter((x) => x !== id)).map((rest) => [id, ...rest]))
          : [[]]
      return all(control.items.map((i) => i.id))
    }
    case 'assign':
      return control.items.reduce<Record<string, string>[]>(
        (maps, { id }) => maps.flatMap((m) => control.bins.map((b) => ({ ...m, [id]: b.id }))),
        [{}],
      )
    case 'sql':
      return []
  }
}
export const everySetup = (controls: Record<string, Control>) =>
  Object.entries(controls).reduce<Settings[]>(
    (all, [key, control]) => {
      const list = values(control)
      return all.flatMap((s) => list.map((v) => ({ ...s, [key]: v })))
    },
    [{}],
  )

type Puzzle = {
  story: Text
  goal: Text
  controls: Record<string, Control>
  /** Fast, without drawing. The search calls it for every setup. */
  judge: (settings: never) => Check[]
  frames: (settings: never) => Frame[]
  hints: Text[]
  lesson: Text
}
/** Keeps each puzzle's own setting types while the list treats them alike. */
const puzzle = <S>(
  p: Omit<Puzzle, 'judge' | 'frames'> & { judge: (s: S) => Check[]; frames: (s: S) => Frame[] },
): Puzzle => p as Puzzle

const cities: [string, string][] = [
  ['Mumbai', 'Mumbai'],
  ['Delhi', 'Delhi'],
  ['Chennai', 'Chennai'],
  ['Singapore', 'Singapore'],
  ['Frankfurt', 'Frankfurt'],
  ['Dubai', 'Dubai'],
]

/* Which lines catch the bots, and who gets a human look? */
function bots(r: Roll): Puzzle {
  const bands = [10, 20, 30, 40, 50, 60, 70, 80, 90]
  const bad = bands.map((_, i) => r.int(0, 1 + Math.floor(i / 2)))
  const good = bands.map((_, i) => r.int(0, 14 - i))
  const [fan, bot, look] = [r.int(2, 5), r.int(6, 12), 1]
  const people = r.int(8, 16)
  const cost = (block: number, check: number) => {
    let sum = 0
    let checked = 0
    bands.forEach((b, i) => {
      const [x, y] = [bad[i] ?? 0, good[i] ?? 0]
      if (b >= block) sum += y * fan
      else if (b >= check) {
        checked += x + y
        sum += (x + y) * look
      } else sum += x * bot
    })
    return { sum, checked }
  }
  const all = bands
    .flatMap((block) => bands.map((check) => cost(block, check)))
    .filter((c) => c.checked <= people)
  const best = Math.min(...all.map((c) => c.sum))
  type S = { block: number; check: number }
  return puzzle<S>({
    story: w(
      'Overnight, ticket bots changed their pattern. Every visitor has a bot score, and a few helpers can check doubtful ones by hand.',
      'Raat mein ticket bots ne apna tareeka badla. Har visitor ka ek bot score hai, aur kuch helpers shak wale visitors ko haath se check kar sakte hain.',
    ),
    goal: w(
      `Total cost ${best + 2} or less. A blocked fan costs ${fan}, a missed bot ${bot}, a check ${look}. Helpers can check ${people} visitors.`,
      `Kul kharcha ${best + 2} ya kam. Roka gaya fan ${fan} ka, chhoota bot ${bot} ka, ek check ${look} ka. Helpers ${people} visitors check kar sakte hain.`,
    ),
    controls: {
      block: number(w('Block from this score', 'Is score se upar roko'), [10, 90, 10], 90),
      check: number(
        w('Check by hand from this score', 'Is score se haath se check karo'),
        [10, 90, 10],
        90,
      ),
    },
    judge({ block, check }) {
      const c = cost(block, check)
      return [
        {
          label: w(`Cost ${best + 2} or less`, `Kharcha ${best + 2} ya kam`),
          ok: c.sum <= best + 2,
          got: `${c.sum}`,
          at: 0,
        },
        {
          label: w(`At most ${people} checks by hand`, `Haath se ${people} checks tak`),
          ok: c.checked <= people,
          got: `${c.checked}`,
          at: 0,
        },
      ]
    },
    frames({ block, check }) {
      const zone = (b: number) => (b >= block ? 2 : b >= check ? 1 : 0)
      const row = (list: number[], right: number) =>
        bands.map((b, i) =>
          cell(
            `${b}+: ${list[i]}`,
            !list[i] ? 'off' : zone(b) === 1 ? 'info' : zone(b) === right ? 'good' : 'bad',
          ),
        )
      return [
        {
          say: w(
            `From ${block} blocked, from ${Math.min(check, block)} checked by hand, the rest walks in.`,
            `${block} se upar roka, ${Math.min(check, block)} se upar haath se check, baaki andar.`,
          ),
          boards: [
            lanes([
              { name: w('Bots, by score', 'Bots, score ke hisaab se'), cells: row(bad, 2) },
              { name: w('Fans, by score', 'Fans, score ke hisaab se'), cells: row(good, 0) },
            ]),
          ],
        },
      ]
    },
    hints: [
      w(
        'Look at the bands one by one. Is it cheaper to block, to check or to let them all in?',
        'Ek-ek band dekho. Rokna, check karna ya sabko aane dena, kya sasta hai?',
      ),
      w(
        'Checking is cheap but limited. Spend it on bands where bots and fans are mixed.',
        'Check karna sasta hai par limited. Use wahan lagao jahan bots aur fans mile hue hain.',
      ),
    ],
    lesson: w(
      'Two lines are often better than one: act alone when you are sure, ask a person in between.',
      'Ek line se aksar do line behtar hain: pakka ho toh khud karo, beech mein insaan se poocho.',
    ),
  })
}

/* Copies far apart, answers close by. */
function copies(r: Roll): Puzzle {
  const spots = cities.map(([en, hi], i) => ({
    id: `c${i}`,
    name: w(en, hi),
    ms: r.int(2, 24) * 5,
    price: r.int(1, 5),
  }))
  const read = (s: { places: string[]; write: number; read: number }) => {
    const chosen = spots.filter((x) => s.places.includes(x.id)).sort((a, b) => a.ms - b.ms)
    const time = (n: number) => chosen[n - 1]?.ms ?? Number.POSITIVE_INFINITY
    // With the nearest city down, each quorum needs one city further out.
    return {
      chosen,
      n: chosen.length,
      writeMs: time(s.write + 1),
      readMs: time(s.read + 1),
      price: chosen.reduce((a, c) => a + c.price, 0),
    }
  }
  const secret = {
    places: r
      .mix(spots)
      .slice(0, r.one([3, 5]))
      .map((s) => s.id),
    write: 0,
    read: 0,
  }
  secret.write = secret.places.length === 3 ? 2 : r.int(2, 4)
  secret.read = secret.places.length + 1 - secret.write
  const target = read(secret)
  const [writeMax, readMax, priceMax] = [target.writeMs, target.readMs, target.price]
  const shown = (ms: number) => (Number.isFinite(ms) ? `${ms} ms` : w('no answer', 'jawab nahi'))
  return puzzle<{ places: string[]; write: number; read: number }>({
    story: w(
      'Tonight one city’s data centre will be switched off for repairs. Nobody can tell you which one.',
      'Aaj raat ek sheher ka data centre repair ke liye band hoga. Kaunsa, koi nahi bata sakta.',
    ),
    goal: w(
      `Choose cities for the copies and how many must answer. Every read must see the last write. With the nearest city down: writes within ${writeMax} ms, reads within ${readMax} ms. Budget: ${priceMax} coins.`,
      `Copies ke liye sheher chuno aur kitnon ka jawab zaroori hai. Har read ko aakhri write dikhe. Sabse paas wala sheher band ho tab bhi: write ${writeMax} ms mein, read ${readMax} ms mein. Budget: ${priceMax} coins.`,
    ),
    controls: {
      places: pick(
        w('Copies in', 'Copies kahan'),
        spots.map(
          (s) =>
            [
              s.id,
              s.name,
              w(`${s.ms} ms away, ${s.price} coins`, `${s.ms} ms door, ${s.price} coins`),
            ] as const,
        ),
        5,
      ),
      write: number(
        w('Copies that must confirm a write', 'Write par kitni copies haan bolein'),
        [1, 5, 1],
        1,
      ),
      read: number(w('Copies asked for a read', 'Read par kitni copies se poochho'), [1, 5, 1], 1),
    },
    judge(s) {
      const x = read(s)
      return [
        {
          label: w('Every read meets the last write', 'Har read ko aakhri write milta hai'),
          ok: x.n > 0 && s.write + s.read > x.n && s.write <= x.n && s.read <= x.n,
          got: `${s.write} + ${s.read} / ${x.n}`,
          at: 0,
        },
        {
          label: w(
            `Writes within ${writeMax} ms, one city down`,
            `Write ${writeMax} ms mein, ek sheher band`,
          ),
          ok: x.writeMs <= writeMax,
          got: shown(x.writeMs),
          at: 1,
        },
        {
          label: w(
            `Reads within ${readMax} ms, one city down`,
            `Read ${readMax} ms mein, ek sheher band`,
          ),
          ok: x.readMs <= readMax,
          got: shown(x.readMs),
          at: 1,
        },
        {
          label: w(`At most ${priceMax} coins`, `${priceMax} coins tak`),
          ok: x.price <= priceMax,
          got: `${x.price}`,
          at: 0,
        },
      ]
    },
    frames(s) {
      const x = read(s)
      const board = (down: boolean): Board => {
        const alive = down ? x.chosen.slice(1) : x.chosen
        return graph(
          [
            node('app', 50, 86, w('Your app', 'Tumhara app'), { size: 1 }),
            ...spots.map((c, i) => {
              const used = x.chosen.includes(c)
              const off = down && used && !alive.includes(c)
              const tone: Tone = !used
                ? 'off'
                : off
                  ? 'bad'
                  : alive.indexOf(c) < Math.max(s.write, s.read)
                    ? 'good'
                    : 'idle'
              return node(c.id, 9 + i * 16.4, i % 2 ? 26 : 42, c.name, {
                value: `${c.ms} ms`,
                tone,
                size: used ? 2 : 1,
              })
            }),
          ],
          x.chosen.map((c) =>
            edge('app', c.id, { flow: alive.includes(c), dashed: !alive.includes(c) }),
          ),
        )
      }
      return [
        {
          say: w(`${x.n} copies, ${x.price} coins.`, `${x.n} copies, ${x.price} coins.`),
          boards: [board(false)],
        },
        {
          say: x.n
            ? w(
                'The nearest city is switched off. The app has to wait for the ones further away.',
                'Sabse paas wala sheher band. App ko door walon ka intezaar karna padta hai.',
              )
            : w('There are no copies yet.', 'Abhi koi copy nahi hai.'),
          boards: [board(true)],
        },
      ]
    },
    hints: [
      w(
        'Write copies + read copies must be more than all copies. Then the two groups share at least one city.',
        'Write copies + read copies, kul copies se zyada hon. Tab dono group mein kam se kam ek sheher common hoga.',
      ),
      w(
        'An even number of copies rarely helps. Try three, then five.',
        'Even number ki copies kam hi kaam aati hain. Pehle teen, phir paanch try karo.',
      ),
    ],
    lesson: w(
      'If W + R is more than N, every read meets the newest write. Moving one from W to R makes writes faster and reads slower.',
      'W + R agar N se zyada ho, toh har read ko naya write milta hai. W se ek R mein le jao toh write tez, read slow.',
    ),
  })
}

/* Two indexes, five questions. */
function indexes(r: Roll): Puzzle {
  type Ask = { text: ReturnType<typeof w>; same: string[]; sort?: string; times: number }
  const names: Record<string, ReturnType<typeof w>> = {
    match: w('match', 'match'),
    stand: w('stand', 'stand'),
    price: w('price', 'price'),
    buyer: w('buyer', 'buyer'),
  }
  const kinds: Omit<Ask, 'times'>[] = [
    { text: w('Tickets of one match', 'Ek match ki tickets'), same: ['match'] },
    { text: w('One stand of one match', 'Ek match ka ek stand'), same: ['match', 'stand'] },
    {
      text: w('One match, cheapest first', 'Ek match, saste pehle'),
      same: ['match'],
      sort: 'price',
    },
    { text: w('Everything one buyer has', 'Ek buyer ki saari tickets'), same: ['buyer'] },
    {
      text: w('One buyer, dearest first', 'Ek buyer, mehenge pehle'),
      same: ['buyer'],
      sort: 'price',
    },
    { text: w('One stand in all matches', 'Saare matches ka ek stand'), same: ['stand'] },
  ]
  const asks: Ask[] = r
    .mix(kinds)
    .slice(0, 4)
    .map((k) => ({ ...k, times: r.int(1, 9) * 10 }))
  const options = [
    ['match'],
    ['match', 'stand'],
    ['match', 'price'],
    ['buyer'],
    ['buyer', 'price'],
    ['stand', 'match'],
    ['price', 'match'],
  ]
  const writes = r.int(2, 6) * 10
  const share: Record<string, number> = { match: 0.05, stand: 0.125, buyer: 0.001, price: 0.1 }
  /** Rows touched: the leading equal columns narrow the search, a sort adds work unless the index is already sorted. */
  const work = (q: Ask, index: string[] | null) => {
    let rows = 1000
    let used = 0
    for (const c of index ?? []) {
      if (!q.same.includes(c)) break
      rows *= share[c] ?? 1
      used++
    }
    const found = q.same.reduce((n, c) => n * (share[c] ?? 1), 1000)
    const sorted = used === q.same.length && index?.[used] === q.sort
    return Math.max(1, rows) + (q.sort && !sorted ? Math.max(1, found) * 0.5 : 0)
  }
  const plan = (chosen: string[]) => {
    const list = chosen.map((c) => options[Number(c.slice(1))] ?? [])
    const best = asks.map((q) => Math.min(...[null, ...list].map((i) => work(q, i))))
    return {
      best,
      total: Math.round(
        asks.reduce((n, q, i) => n + q.times * (best[i] ?? 0), 0) + writes * list.length * 5,
      ),
    }
  }
  const controls = {
    chosen: pick(
      w('Indexes (2 at most)', 'Indexes (zyada se zyada 2)'),
      options.map((o, i) => [`i${i}`, w(o.join(', '), o.join(', ')), undefined] as const),
      2,
    ),
  }
  const limit = Math.ceil(
    Math.min(...everySetup(controls).map((s) => plan(s.chosen as string[]).total)) * 1.03,
  )
  return puzzle<{ chosen: string[] }>({
    story: w(
      'The ticket table has a new set of regular questions today, and somebody dropped all indexes.',
      'Ticket table par aaj naye sawaal aa rahe hain, aur kisi ne saare indexes hata diye.',
    ),
    goal: w(
      `Get today’s work down to ${limit} row reads or fewer. Each index makes the ${writes} writes dearer.`,
      `Aaj ka kaam ${limit} row reads ya kam mein karo. Har index ${writes} writes ko mehenga karta hai.`,
    ),
    controls,
    judge({ chosen }) {
      const { total } = plan(chosen)
      return [
        {
          label: w(`${limit} row reads or fewer`, `${limit} row reads ya kam`),
          ok: total <= limit,
          got: `${total}`,
          at: 0,
        },
      ]
    },
    frames({ chosen }) {
      const { best, total } = plan(chosen)
      return [
        {
          say: w(
            `Total: ${total} row reads, including index upkeep.`,
            `Kul: ${total} row reads, index sambhalne ka kaam mila kar.`,
          ),
          boards: [
            table(
              [
                w('Question', 'Sawaal'),
                w('Times', 'Kitni baar'),
                w('Rows read each time', 'Har baar rows'),
                w('Sum', 'Kul'),
              ],
              [
                ...asks.map((q, i) => ({
                  cells: [
                    q.text,
                    q.times,
                    Math.round(best[i] ?? 0),
                    Math.round(q.times * (best[i] ?? 0)),
                  ],
                  tone: ((best[i] ?? 0) > 100 ? 'warn' : 'good') as Tone,
                })),
                {
                  cells: [
                    w('New tickets', 'Nayi tickets'),
                    writes,
                    chosen.length * 5,
                    writes * chosen.length * 5,
                  ],
                },
              ],
            ),
            table(
              [w('Column', 'Column'), w('Rows left out of 1,000', '1,000 mein se bachi rows')],
              Object.entries(names).map(([c, n]) => ({
                cells: [n, Math.round(1000 * (share[c] ?? 1))],
              })),
            ),
          ],
        },
      ]
    },
    hints: [
      w(
        'An index works from its first column on. Which question makes the biggest sum?',
        'Index apne pehle column se kaam karta hai. Kis sawaal ka kul sabse bada hai?',
      ),
      w(
        'One index with two columns can answer the one-column question too.',
        'Do column wala ek index, ek column wale sawaal ka jawab bhi de sakta hai.',
      ),
    ],
    lesson: w(
      'Pay for an index where questions are frequent and rows are many. The first column decides whether it can be used at all.',
      'Index wahan lagao jahan sawaal baar-baar aate hain aur rows bahut hain. Pehla column tay karta hai ki index chalega ya nahi.',
    ),
  })
}

/* As small as possible, but no smaller. */
function capacity(r: Roll): Puzzle {
  const peak = r.int(4, 12) * 50
  const views = r.int(3, 7)
  const each = r.one([60, 80, 100])
  const [serverPrice, cachePrice, dbPrice] = [r.int(2, 4), r.int(1, 2), r.int(2, 3)]
  type S = { servers: number; cache: number; db: number }
  const look = ({ servers, cache, db }: S) => {
    const load = Math.round(peak * (views * (1 - cache / 100) + 1))
    return {
      room: (servers - 1) * each,
      load,
      cost: servers * serverPrice + (cache / 10) * cachePrice + (db / 200) * dbPrice,
    }
  }
  const controls = {
    servers: number(
      w(
        `Servers (${each} fans each, ${serverPrice} coins)`,
        `Servers (har ek ${each} fans, ${serverPrice} coins)`,
      ),
      [1, 12, 1],
      2,
    ),
    cache: number(
      w(
        `Cache hits (${cachePrice} coins per 10%)`,
        `Cache se jawab (har 10% ke ${cachePrice} coins)`,
      ),
      [0, 90, 10],
      0,
      { unit: '%' },
    ),
    db: number(
      w(
        `Database operations (${dbPrice} coins per 200)`,
        `Database operations (har 200 ke ${dbPrice} coins)`,
      ),
      [200, 2000, 200],
      400,
    ),
  }
  const fits = (s: S) => {
    const x = look(s)
    return x.room >= peak && x.load <= s.db
  }
  const costs = everySetup(controls)
    .filter((s) => fits(s as S))
    .map((s) => look(s as S).cost)
  const budget = Math.min(...costs) + 1
  return puzzle<S>({
    story: w(
      'A friendly match was announced an hour ago. You get to choose the site’s size, once.',
      'Ek ghante pehle friendly match announce hua. Site ka size tum chunoge, ek hi baar.',
    ),
    goal: w(
      `${peak} fans per tick at the peak. Each opens ${views} pages and books once. One server may fail at any time. Budget: ${budget} coins.`,
      `Peak par har tick ${peak} fans. Har fan ${views} pages kholta hai aur ek booking karta hai. Ek server kabhi bhi fail ho sakta hai. Budget: ${budget} coins.`,
    ),
    controls,
    judge(s) {
      const x = look(s)
      return [
        {
          label: w(
            'Servers keep up, even with one down',
            'Ek band ho tab bhi servers sambhal lein',
          ),
          ok: x.room >= peak,
          got: `${x.room} / ${peak}`,
          at: 1,
        },
        {
          label: w('The database keeps up', 'Database sambhal le'),
          ok: x.load <= s.db,
          got: `${x.load} / ${s.db}`,
          at: 0,
        },
        {
          label: w(`At most ${budget} coins`, `${budget} coins tak`),
          ok: x.cost <= budget,
          got: `${x.cost}`,
          at: 0,
        },
      ]
    },
    frames(s) {
      const x = look(s)
      const board = (down: boolean) => {
        const room = down ? x.room : s.servers * each
        return graph(
          [
            node('fans', 10, 50, w('Fans', 'Fans'), { value: `${peak}`, tone: 'info', size: 1 }),
            node('app', 40, 50, w('Servers', 'Servers'), {
              value: `${peak} / ${room}`,
              tone: room >= peak ? 'good' : 'bad',
              size: Math.min(4, Math.ceil(s.servers / 3)),
            }),
            node('cache', 68, 18, 'Cache', {
              value: `${s.cache}%`,
              tone: s.cache ? 'good' : 'off',
              size: 1,
            }),
            node('db', 88, 70, 'Database', {
              value: `${x.load} / ${s.db}`,
              tone: x.load <= s.db ? 'good' : 'bad',
              size: 3,
            }),
          ],
          [
            edge('fans', 'app', { flow: true }),
            edge('app', 'cache', { flow: s.cache > 0, dashed: !s.cache }),
            edge('app', 'db', { flow: true }),
          ],
        )
      }
      return [
        {
          say: w(
            `Kick-off: ${peak} fans arrive every tick.`,
            `Kick-off: har tick ${peak} fans aate hain.`,
          ),
          boards: [board(false)],
        },
        {
          say: w('One server fails at the worst moment.', 'Sabse bure pal par ek server fail.'),
          boards: [board(true)],
        },
      ]
    },
    hints: [
      w(
        `Database work = fans × (${views} × the part the cache misses + 1 booking).`,
        `Database ka kaam = fans × (${views} × jo cache mein nahi mila + 1 booking).`,
      ),
      w(
        'Size the servers for one less than you buy.',
        'Servers itne lo ki ek kam ho tab bhi chale.',
      ),
    ],
    lesson: w(
      'Multiply before you buy: fans, pages per fan, share that misses the cache. Then keep one spare.',
      'Kharidne se pehle guna karo: fans, har fan ke pages, cache se chhoota hissa. Phir ek spare rakho.',
    ),
  })
}

/* Six matches, three readers. */
function balance(r: Roll): Puzzle {
  const teams = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
  const loads = r.mix([
    r.int(38, 55),
    r.int(28, 37),
    r.int(22, 30),
    r.int(14, 21),
    r.int(10, 18),
    r.int(5, 12),
    r.int(4, 9),
  ])
  const jobs = teams.map((t, i) => ({ id: `m${i}`, name: `Match ${t}`, load: loads[i] ?? 0 }))
  const bins = ['r1', 'r2', 'r3']
  type S = { who: Record<string, string> }
  const sums = (s: S) =>
    bins.map((b) => jobs.filter((j) => s.who[j.id] === b).reduce((n, j) => n + j.load, 0))
  const controls = {
    who: assign(
      w('Who reads which match?', 'Kaunsa match kaun padhe?'),
      jobs.map(
        (j) => [j.id, j.name, w(`${j.load} events per tick`, `${j.load} events per tick`)] as const,
      ),
      [
        ['r1', w('Reader 1', 'Reader 1')],
        ['r2', w('Reader 2', 'Reader 2')],
        ['r3', w('Reader 3', 'Reader 3')],
      ] as const,
      'r1',
    ),
  }
  const limit = Math.min(...everySetup(controls).map((s) => Math.max(...sums(s as S)))) + 1
  return puzzle<S>({
    story: w(
      'Seven matches are live. The events of one match must stay in order, so each match belongs to exactly one reader.',
      'Saat matches live hain. Ek match ke events order mein rehne chahiye, isliye har match ek hi reader ka hai.',
    ),
    goal: w(
      `Share the matches so that no reader gets more than ${limit} events per tick.`,
      `Matches aise baanto ki kisi reader ko har tick ${limit} se zyada events na milein.`,
    ),
    controls,
    judge(s) {
      const most = Math.max(...sums(s))
      return [
        {
          label: w(`No reader above ${limit}`, `Koi reader ${limit} se upar nahi`),
          ok: most <= limit,
          got: `${most}`,
          at: 0,
        },
      ]
    },
    frames(s) {
      const total = sums(s)
      return [
        {
          say: w(
            `Busiest reader: ${Math.max(...total)} events per tick.`,
            `Sabse busy reader: har tick ${Math.max(...total)} events.`,
          ),
          boards: [
            lanes(
              bins.map((b, i) => ({
                name: `Reader ${i + 1}`,
                cells: jobs
                  .filter((j) => s.who[j.id] === b)
                  .map((j) =>
                    cell(`${j.name.slice(6)}: ${j.load}`, (total[i] ?? 0) > limit ? 'bad' : 'good'),
                  ),
                note: `${total[i]} / ${limit}`,
              })),
            ),
          ],
        },
      ]
    },
    hints: [
      w(
        'Place the biggest match first, then always give the next one to the least busy reader.',
        'Sabse bada match pehle rakho, phir agla hamesha sabse kam busy reader ko do.',
      ),
      w(
        'Close, but not there? Swap two matches of similar size between the fullest and the emptiest reader.',
        'Bas thoda baaki? Sabse full aur sabse khaali reader ke beech milte-julte size ke do matches badlo.',
      ),
    ],
    lesson: w(
      'When order ties work to one owner, balance depends on how you group the keys. The biggest key sets the floor.',
      'Order ki wajah se kaam ek maalik ka ho, toh balance keys ki grouping par hai. Sabse badi key se kam kuch nahi ho sakta.',
    ),
  })
}

/* Six jobs before the gates open. */
function deadlines(r: Roll): Puzzle {
  const names: [string, string][] = [
    ['Print passes', 'Pass chhaapo'],
    ['Load seat map', 'Seat map daalo'],
    ['Warm the cache', 'Cache garam karo'],
    ['Back up orders', 'Orders ka backup'],
    ['Send reminders', 'Yaad dilao'],
    ['Check scanners', 'Scanners check karo'],
  ]
  const order1 = r.mix(names.map((_, i) => i))
  let clock = 0
  const jobs = names.map(([en, hi], i) => ({
    id: `j${i}`,
    name: w(en, hi),
    takes: r.int(1, 6),
    due: 0,
  }))
  for (const i of order1) {
    const j = jobs[i]
    if (!j) continue
    clock += j.takes
    j.due = clock + r.int(0, 2)
  }
  const run = (ids: string[]) => {
    let t = 0
    return ids.flatMap((id) => {
      const j = jobs.find((x) => x.id === id)
      if (!j) return []
      const from = t
      t += j.takes
      return [{ ...j, from, to: t, late: t > j.due }]
    })
  }
  return puzzle<{ plan: string[] }>({
    story: w(
      'One worker, six jobs, and the gates open soon. In the current order some jobs miss their time.',
      'Ek worker, chhe kaam, aur gates khulne wale hain. Abhi ke order mein kuch kaam late ho jaate hain.',
    ),
    goal: w(
      'Put the jobs in an order in which every one is ready on time.',
      'Kaamon ko aise order mein rakho ki sab time par ho jaayein.',
    ),
    controls: {
      plan: order(
        w('Order of work', 'Kaam ka order'),
        jobs.map(
          (j) =>
            [
              j.id,
              j.name,
              w(`takes ${j.takes}, due at ${j.due}`, `${j.takes} lagte hain, ${j.due} tak chahiye`),
            ] as const,
        ),
      ),
    },
    judge({ plan }) {
      const late = run(plan).filter((j) => j.late).length
      return [
        {
          label: w('Every job is on time', 'Har kaam time par'),
          ok: late === 0,
          got: w(`${late} late`, `${late} late`),
          at: Math.max(
            0,
            run(plan).findIndex((j) => j.late),
          ),
        },
      ]
    },
    frames({ plan }) {
      const list = run(plan)
      return list.map((j, i) => ({
        say: j.late
          ? w(
              `${j.name.en} is ready at ${j.to}, due at ${j.due}. Too late.`,
              `${j.name['hi-Latn']} ${j.to} par hua, ${j.due} tak chahiye tha. Late.`,
            )
          : w(
              `${j.name.en} is ready at ${j.to}, due at ${j.due}.`,
              `${j.name['hi-Latn']} ${j.to} par hua, ${j.due} tak chahiye tha.`,
            ),
        boards: [
          table(
            [w('Job', 'Kaam'), w('Ready', 'Kab hua'), w('Due', 'Kab tak')],
            list.slice(0, i + 1).map((x) => ({
              cells: [x.name, x.to, x.due],
              tone: (x.late ? 'bad' : 'good') as Tone,
            })),
          ),
        ],
      }))
    },
    hints: [
      w(
        'A long job is not urgent just because it is long. Look at the due times.',
        'Lamba kaam sirf lamba hone se urgent nahi hota. “Kab tak” dekho.',
      ),
      w('Try the earliest due time first.', 'Jiska time sabse pehle hai, use pehle karke dekho.'),
    ],
    lesson: w(
      'Earliest deadline first: if any order gets everything done in time, this one does.',
      'Sabse pehli deadline pehle: agar koi bhi order sab time par kar sakta hai, toh ye karega.',
    ),
  })
}

/* Long enough to survive, few enough to be kind. */
function retries(r: Roll): Puzzle {
  const outage = r.int(6, 24)
  const patience = outage + r.int(5, 12)
  const calls = r.int(4, 6)
  type S = { tries: number; first: number; growth: 'same' | 'double'; spread: boolean }
  const times = ({ tries, first, growth }: S) => {
    let t = 0
    return Array.from({ length: tries }, (_, i) => {
      if (i) t += growth === 'double' ? first * 2 ** (i - 1) : first
      return t
    })
  }
  return puzzle<S>({
    story: w(
      `The payment partner has announced a break of ${outage} seconds today. Nobody knows when. 5,000 phones will notice it at the same moment.`,
      `Payment partner ne aaj ${outage} second ka break bataya hai. Kab, pata nahi. 5,000 phones ko ek hi pal pata chalega.`,
    ),
    goal: w(
      `Every payment must get through after the break and within ${patience} seconds. At most ${calls} calls per phone, and the phones must not come back all at once.`,
      `Har payment break ke baad aur ${patience} second ke andar ho jaaye. Har phone se zyada se zyada ${calls} calls, aur saare phones ek saath wapas na aayein.`,
    ),
    controls: {
      tries: number(w('Calls per payment', 'Har payment par calls'), [1, 8, 1], 8),
      first: number(w('First pause', 'Pehla break'), [1, 8, 1], 1, { unit: 's' }),
      growth: choice(w('Later pauses', 'Baad ke breaks'), 'same', [
        ['same', w('Always the same', 'Hamesha barabar')],
        ['double', w('Twice as long each time', 'Har baar do guna')],
      ]),
      spread: toggle(w('Add a small random delay', 'Thodi random der jodo')),
    },
    judge(s) {
      const at = times(s)
      const last = at.at(-1) ?? 0
      const hit = at.find((t) => t >= outage)
      return [
        {
          label: w('The payment gets through', 'Payment ho jaata hai'),
          ok: hit !== undefined && hit <= patience,
          got:
            hit === undefined ? w(`gave up at ${last} s`, `${last} s par haar gaya`) : `${hit} s`,
          at: at.length - 1,
        },
        {
          label: w(`At most ${calls} calls per phone`, `Har phone se ${calls} calls tak`),
          ok: at.length <= calls,
          got: `${at.length}`,
          at: Math.min(calls, at.length - 1),
        },
        {
          label: w(
            'The phones do not come back all at once',
            'Saare phones ek saath wapas nahi aate',
          ),
          ok: s.spread,
          at: 0,
        },
      ]
    },
    frames(s) {
      const at = times(s)
      return at.map((t, i) => ({
        say:
          t >= outage
            ? w(
                `Call ${i + 1} after ${t} s: the partner is back.`,
                `Call ${i + 1}, ${t} s baad: partner wapas hai.`,
              )
            : w(
                `Call ${i + 1} after ${t} s: still on its break.`,
                `Call ${i + 1}, ${t} s baad: abhi break chal raha hai.`,
              ),
        boards: [
          lanes([
            {
              name: w('Calls', 'Calls'),
              cells: at
                .slice(0, i + 1)
                .map((x) =>
                  cell(`${x} s`, x >= outage ? (x <= patience ? 'good' : 'warn') : 'bad'),
                ),
              note: w(
                `break: ${outage} s, patience: ${patience} s`,
                `break: ${outage} s, sabr: ${patience} s`,
              ),
            },
            {
              name: w('5,000 phones', '5,000 phones'),
              cells: s.spread
                ? [1, 2, 3, 4, 5].map(() => cell('1,000', 'good'))
                : [cell('5,000', 'bad')],
              note: w('per second', 'har second'),
            },
          ]),
        ],
      }))
    },
    hints: [
      w(
        'Doubling reaches far with few calls: 1, 3, 7, 15, 31 seconds.',
        'Do guna karne se kam calls mein door tak jaate ho: 1, 3, 7, 15, 31 second.',
      ),
      w(
        'The call that counts is the first one after the break. It must also be before the fan gives up.',
        'Kaam ki call break ke baad wali pehli hai. Woh fan ke haarne se pehle bhi honi chahiye.',
      ),
    ],
    lesson: w(
      'Growing pauses outlast a break with few calls, and a little randomness keeps everyone from knocking at once.',
      'Badhte breaks kam calls mein lamba break jhel lete hain, aur thodi randomness sabko ek saath darwaza khatkhatane se rokti hai.',
    ),
  })
}

const kinds = [bots, copies, indexes, capacity, balance, deadlines, retries]
/** One puzzle per calendar day. A setup that cannot be solved, or that anyone would guess, is dealt again. */
export function daily(date: string): Level {
  const day = dayNumber(date)
  const make = kinds[(((day * 3 + Math.floor(day / 7)) % 7) + 7) % 7] ?? bots
  for (let deal = 0; deal < 60; deal++) {
    const p = make(rolls(day * 1009 + deal * 7919))
    const judge = p.judge as (s: Settings) => Check[]
    const good = (s: Settings) => judge(s).every((c) => c.ok)
    const all = everySetup(p.controls)
    const winners = all.filter(good)
    const answer = winners[0]
    if (!answer || winners.length > all.length / 5 || good(settle(p.controls, {}, false))) continue
    const { story, goal, controls, hints, lesson } = p
    const frames = p.frames as (s: Settings) => Frame[]
    return level({
      id: `DAY-${date}`,
      story,
      goal,
      controls,
      hints,
      lesson,
      solution: [answer],
      run: (s) => ({ frames: frames(s), checks: judge(s) }),
    })
  }
  throw Error(`no puzzle for ${date}`)
}
