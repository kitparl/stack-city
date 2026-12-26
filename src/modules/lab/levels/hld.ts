import { chart, edge, graph, node } from '../boards'
import { choice, type Frame, level, number, toggle, w } from '../model'

const ticks = (n: number) => Array.from({ length: n }, (_, i) => i)
const firstOver = (points: number[], limit: number) => points.findIndex((p) => p > limit)

/* 2 · One server goes quiet */
const balancing = level({
  id: 'HLD-02',
  story: w(
    'Three servers share the gate traffic. Server B crashes at tick 6. The balancer keeps sending it a third of all fans, because nobody told it.',
    'Teen servers gate ka traffic baant rahe hain. Tick 6 par server B crash ho gaya. Balancer phir bhi ek tihaai fans wahin bhej raha hai, kyunki use kisi ne bataya nahi.',
  ),
  goal: w(
    'Lose at most 12 requests, and never remove a server that is fine. Server C will miss one ping at tick 10 for no reason.',
    'Zyada se zyada 12 requests khoyein, aur theek server ko kabhi mat hatao. Server C tick 10 par bina wajah ek ping miss karega.',
  ),
  twist: w(
    'This time B does not crash. It answers every ping but works at a sixth of its speed. Health checks see nothing wrong.',
    'Is baar B crash nahi hua. Har ping ka jawab deta hai, par speed chhatha hissa reh gayi. Health check ko sab theek lagta hai.',
  ),
  controls: {
    policy: choice(w('Send the next request to…', 'Agli request kahan bhejein?'), 'robin', [
      [
        'robin',
        w('Each server in turn', 'Baari-baari se'),
        w('Round robin. Everyone gets an equal share.', 'Round robin. Sabko barabar hissa.'),
      ],
      [
        'least',
        w('The server with the fewest waiting', 'Jahan sabse kam wait hai'),
        w('Least outstanding requests.', 'Least outstanding requests.'),
      ],
    ]),
    every: number(w('Ping every', 'Ping har'), [1, 6, 1], 5, { unit: 'ticks' }),
    misses: number(w('Remove after missed pings', 'Itne ping miss hone par hatao'), [1, 4, 1], 3),
  },
  run({ policy, every, misses }, twist) {
    const names = ['A', 'B', 'C'] as const
    const queue = [0, 0, 0]
    const missed = [0, 0, 0]
    const out = [false, false, false]
    let turn = 0
    let lost = 0
    let wrongly = -1
    const lostAt: number[] = []
    const waiting: number[] = []
    const raw = ticks(24).map((t) => {
      const down = !twist && t >= 6 && t < 16
      const cap = [6, down ? 0 : twist && t >= 6 ? 1 : 6, 6]
      if (t % every === 0)
        for (const i of [0, 1, 2]) {
          const bad = (i === 1 && down) || (!twist && i === 2 && t === 10)
          missed[i] = bad ? (missed[i] ?? 0) + 1 : 0
          out[i] = (missed[i] ?? 0) >= misses
          if (out[i] && i !== 1 && wrongly < 0) wrongly = t
        }
      const open = [0, 1, 2].filter((i) => !out[i])
      const got = [0, 0, 0]
      let gone = 0
      for (let k = 0; k < 12; k++) {
        const pick =
          policy === 'robin'
            ? open[turn++ % Math.max(1, open.length)]
            : [...open].sort((a, b) => (queue[a] ?? 0) - (queue[b] ?? 0) || a - b)[0]
        if (pick === undefined || cap[pick] === 0) gone++
        else queue[pick] = (queue[pick] ?? 0) + 1
        if (pick !== undefined) got[pick] = (got[pick] ?? 0) + 1
      }
      for (const i of [0, 1, 2]) queue[i] = Math.max(0, (queue[i] ?? 0) - (cap[i] ?? 0))
      lost += gone
      lostAt.push(lost)
      waiting.push(Math.max(...queue))
      return { down, out: [...out], got, queue: [...queue], gone }
    })
    const frames: Frame[] = raw.map((s, t) => ({
      say: s.gone
        ? w(
            `Tick ${t}: ${s.gone} requests went to a dead server.`,
            `Tick ${t}: ${s.gone} requests dead server par gayin.`,
          )
        : w(
            `Tick ${t}: longest line ${Math.max(...s.queue)}.`,
            `Tick ${t}: sabse lambi line ${Math.max(...s.queue)}.`,
          ),
      boards: [
        graph(
          [
            node('lb', 14, 50, w('Balancer', 'Balancer'), { value: '12 / tick', tone: 'info' }),
            ...names.map((name, i) =>
              node(name, 78, 18 + i * 32, `Server ${name}`, {
                size: 3,
                tone: s.out[i]
                  ? 'off'
                  : i === 1 && s.down
                    ? 'bad'
                    : (s.queue[i] ?? 0) > 12
                      ? 'warn'
                      : 'good',
                value: s.out[i]
                  ? w('taken out', 'hataya gaya')
                  : w(`${s.queue[i]} waiting`, `${s.queue[i]} wait mein`),
              }),
            ),
          ],
          names.map((name, i) =>
            edge('lb', name, {
              flow: (s.got[i] ?? 0) > 0,
              label: `${s.got[i]}`,
              dashed: !!s.out[i],
            }),
          ),
        ),
        chart(
          w('Over time', 'Samay ke saath'),
          t,
          [
            { name: w('Requests lost', 'Khoyi requests'), points: lostAt },
            { name: w('Longest line', 'Sabse lambi line'), points: waiting },
          ],
          { name: w('Limit', 'Seema'), value: 12 },
        ),
      ],
    }))
    return {
      frames,
      checks: [
        {
          label: w('At most 12 requests lost', 'Zyada se zyada 12 requests khoyein'),
          ok: lost <= 12,
          got: `${lost}`,
          at: Math.max(0, firstOver(lostAt, 12)),
        },
        {
          label: w('No line longer than 12', 'Koi line 12 se lambi nahi'),
          ok: Math.max(...waiting) <= 12,
          got: `${Math.max(...waiting)}`,
          at: Math.max(0, firstOver(waiting, 12)),
        },
        {
          label: w('Healthy servers stay in', 'Theek servers bane rahein'),
          ok: wrongly < 0,
          ...(wrongly >= 0 && {
            got: w(
              `A healthy server was removed at tick ${wrongly}`,
              `Tick ${wrongly} par theek server hata diya`,
            ),
            at: wrongly,
          }),
        },
      ],
    }
  },
  solution: [
    { policy: 'robin', every: 1, misses: 2 },
    { policy: 'least', every: 1, misses: 2 },
  ],
  hints: [
    w(
      'Time to notice is roughly ping gap × missed pings. Every tick costs 4 requests.',
      'Pata chalne ka samay lagbhag ping gap × missed pings hai. Har tick 4 requests jaati hain.',
    ),
    w(
      'Removing after a single miss is fast, but one lost ping is not a crash.',
      'Ek miss par hatana fast hai, par ek ping khona crash nahi hota.',
    ),
  ],
  twistHints: [
    w(
      'B gets 4 per tick and finishes 1. Which rule would notice a long line?',
      'B ko har tick 4 milti hain, 1 poori hoti hai. Lambi line kaunsa rule dekh paayega?',
    ),
  ],
  why: {
    ask: w(
      'The slow server passed every health check. What saved the fans?',
      'Slow server ne har health check pass kiya. Fans ko kisne bachaya?',
    ),
    right: 0,
    options: [
      [
        w('Sending by real load', 'Asli load dekhkar bhejna'),
        w(
          'Its line stayed long, so it was given little new work.',
          'Uski line lambi rahi, isliye naya kaam kam mila.',
        ),
      ],
      [
        w('Pinging more often', 'Zyada baar ping karna'),
        w(
          'A ping asks “are you there?”. It was there, only slow.',
          'Ping poochta hai “ho kya?”. Server tha, bas slow tha.',
        ),
      ],
      [
        w('Equal shares', 'Barabar hissa'),
        w(
          'Equal shares gave the slow server more than it could finish.',
          'Barabar hisse ne slow server ko uski taakat se zyada diya.',
        ),
      ],
    ],
  },
  lesson: w(
    'Health checks find dead servers. Load-aware routing finds slow ones. Watch out for the reverse: a crashed server that fails instantly looks idle, so fewest-waiting sends it everything until it is removed.',
    'Health check dead server dhoondta hai, load dekhne wala rule slow server. Ulta bhi hota hai: jo server turant fail kare woh khaali dikhta hai, toh hatne tak saari requests wahin jaati hain.',
  ),
})

/* 3 · The moment the cache goes cold */
const stampede = level({
  id: 'HLD-03',
  story: w(
    'The match page is read 40 times per tick from the cache. The moment its copy expires, all 40 readers ask the database at once, and again on the next tick.',
    'Match page cache se har tick 40 baar padha jaata hai. Copy expire hote hi saare 40 readers ek saath database ke paas jaate hain, aur agle tick phir se.',
  ),
  goal: w(
    'Keep the database at 10 rebuilds at a time or fewer. Nobody waits, and the page is never older than 12 ticks.',
    'Database par ek saath 10 se zyada rebuild na ho. Koi wait na kare, aur page 12 tick se purana na ho.',
  ),
  twist: w(
    'Now 16 match pages are loaded together at opening time, so they all expire together too. One rebuild per page is already too many.',
    'Ab opening ke waqt 16 match pages ek saath load hote hain, toh expire bhi ek saath hote hain. Har page ka ek rebuild bhi zyada hai.',
  ),
  controls: {
    ttl: number(w('Keep a copy for', 'Copy itni der rakho'), [2, 20, 1], 16, { unit: 'ticks' }),
    single: toggle(w('One rebuild per page at a time', 'Ek page ka ek hi rebuild'), {
      help: w(
        'Others wait for that result. Also called request coalescing.',
        'Baaki usi result ka wait karte hain. Ise request coalescing kehte hain.',
      ),
    }),
    stale: toggle(w('Serve the old copy while rebuilding', 'Rebuild tak purani copy do'), {
      help: w('Also called stale-while-revalidate.', 'Ise stale-while-revalidate kehte hain.'),
    }),
    jitter: toggle(w('Vary each expiry a little', 'Har expiry thodi alag rakho'), {
      help: w(
        'Each copy lives up to half as long, at random.',
        'Har copy ki umar thodi kam, alag-alag. Zyada se zyada aadhi.',
      ),
    }),
  },
  run({ ttl, single, stale, jitter }, twist) {
    const pages = twist ? 16 : 1
    const readers = twist ? 3 : 40
    const life = (page: number, round: number) =>
      jitter ? ttl - ((page + round * 4) % (Math.floor(ttl / 2) + 1)) : ttl
    const copies = ticks(pages).map((p) => ({
      born: 0,
      until: life(p, 0),
      round: 0,
      ready: -1,
      calls: 0,
    }))
    const load: number[] = []
    const age: number[] = []
    const waits: number[] = []
    for (const t of ticks(30)) {
      let waiting = 0
      let oldest = 0
      for (const [p, c] of copies.entries()) {
        if (c.ready === t) {
          c.born = t
          c.round++
          c.until = t + life(p, c.round)
          c.ready = -1
          c.calls = 0
        }
        if (t < c.until) oldest = Math.max(oldest, t - c.born)
        else {
          if (c.ready < 0) c.ready = t + 2
          c.calls = single ? 1 : c.calls + readers
          if (stale) oldest = Math.max(oldest, t - c.born)
          else waiting += readers
        }
      }
      load.push(copies.reduce((sum, c) => sum + c.calls, 0))
      age.push(oldest)
      waits.push(waiting)
    }
    const peak = Math.max(...load)
    const old = Math.max(...age)
    const stuck = waits.reduce((a, b) => a + b, 0)
    const frames: Frame[] = ticks(30).map((t) => ({
      say: load[t]
        ? w(
            `Tick ${t}: ${load[t]} rebuilds hit the database.${waits[t] ? ` ${waits[t]} fans wait.` : ''}`,
            `Tick ${t}: database par ${load[t]} rebuild.${waits[t] ? ` ${waits[t]} fans wait mein.` : ''}`,
          )
        : w(
            `Tick ${t}: every read comes from the cache.`,
            `Tick ${t}: har read cache se aa raha hai.`,
          ),
      boards: [
        graph(
          [
            node('fans', 12, 50, 'Fans', {
              size: 1,
              value: `${pages * readers} / tick`,
              tone: waits[t] ? 'bad' : 'good',
            }),
            node('cache', 48, 50, 'Cache', {
              value: w(`${age[t]} ticks old`, `${age[t]} tick purani`),
              tone: (age[t] ?? 0) > 12 ? 'bad' : 'info',
            }),
            node('db', 86, 50, 'Database', {
              size: 4,
              value: w(`${load[t]} rebuilds`, `${load[t]} rebuild`),
              tone: (load[t] ?? 0) > 10 ? 'bad' : load[t] ? 'warn' : 'idle',
            }),
          ],
          [edge('fans', 'cache', { flow: true }), edge('cache', 'db', { flow: !!load[t] })],
        ),
        chart(
          w('Rebuilds running on the database', 'Database par chalte rebuild'),
          t,
          [{ name: w('Rebuilds', 'Rebuild'), points: load }],
          { name: w('Limit', 'Seema'), value: 10 },
        ),
      ],
    }))
    return {
      frames,
      checks: [
        {
          label: w('At most 10 rebuilds at once', 'Ek saath 10 se zyada rebuild nahi'),
          ok: peak <= 10,
          got: `${peak}`,
          at: Math.max(0, firstOver(load, 10)),
        },
        {
          label: w('Nobody waits for a page', 'Page ke liye koi wait nahi karta'),
          ok: stuck === 0,
          got: w(`${stuck} waits`, `${stuck} baar wait`),
          at: Math.max(0, firstOver(waits, 0)),
        },
        {
          label: w('Pages are at most 12 ticks old', 'Page 12 tick se purana nahi'),
          ok: old <= 12,
          got: w(`${old} ticks`, `${old} tick`),
          at: Math.max(0, firstOver(age, 12)),
        },
      ],
    }
  },
  solution: [
    { ttl: 8, single: true, stale: true, jitter: false },
    { ttl: 10, single: true, stale: true, jitter: true },
  ],
  hints: [
    w(
      'Watch the tick right after the copy expires. How many of the 40 requests ask for the same thing?',
      'Copy expire hone ke agle tick dekho. 40 mein se kitni requests ek hi cheez maang rahi hain?',
    ),
    w(
      'An old copy keeps ageing while the new one is built. Leave 2 ticks for that.',
      'Nayi copy banne tak purani copy aur purani hoti hai. Uske liye 2 tick chhodo.',
    ),
  ],
  twistHints: [
    w(
      '16 pages, one birthday. Give them different ones.',
      '16 pages, sabka ek hi birthday. Alag-alag kar do.',
    ),
  ],
  why: {
    ask: w(
      'What does jitter fix that one-rebuild-per-page cannot?',
      'Jitter kya theek karta hai jo ek-page-ek-rebuild nahi kar sakta?',
    ),
    right: 2,
    options: [
      [
        w('Many readers of one page', 'Ek page ke bahut readers'),
        w(
          'One rebuild per page already handles that.',
          'Woh toh ek rebuild wala rule hi sambhal leta hai.',
        ),
      ],
      [
        w('Pages that are too old', 'Bahut purane pages'),
        w(
          'Age is set by how long you keep a copy.',
          'Umar is se tay hoti hai ki copy kitni der rakhi.',
        ),
      ],
      [
        w('Many pages expiring together', 'Bahut pages ka ek saath expire hona'),
        w('It spreads the rebuilds over several ticks.', 'Rebuild kai ticks mein bant jaate hain.'),
      ],
    ],
  },
  lesson: w(
    'A cache hides load until it expires. Share one rebuild, serve the old copy while you rebuild if the data allows it, and spread expiries. Never do this for live seat checks.',
    'Cache load ko expire hone tak chhupata hai. Ek rebuild share karo, data allow kare toh purani copy do, aur expiry phailao. Live seat check ke liye ye kabhi mat karo.',
  ),
})

/* 4 · Room for a burst, no room for a flood */
const limits = level({
  id: 'HLD-04',
  story: w(
    'A travel app books seats through your API. When a match is announced it sends 24 requests in one tick, which is fine. At tick 18 a bug makes it send 20 every tick, which is not.',
    'Ek travel app tumhari API se seats book karta hai. Match announce hote hi ek tick mein 24 requests bhejta hai, woh theek hai. Tick 18 par bug se har tick 20 bhejne lagta hai, woh theek nahi.',
  ),
  goal: w(
    'Accept the honest burst. Keep the line behind the API at 20 or fewer, even during the bug. The backend finishes 8 per tick.',
    'Asli burst ko aane do. API ke peeche ki line 20 se zyada na ho, bug ke waqt bhi. Backend har tick 8 poori karta hai.',
  ),
  twist: w(
    'A bot now sends 20 per tick from tick 6, on the same API as your fans. Fans should hardly notice.',
    'Ab tick 6 se ek bot har tick 20 requests bhej raha hai, usi API par jahan fans hain. Fans ko pata bhi nahi chalna chahiye.',
  ),
  controls: {
    refill: number(w('New tokens per tick', 'Har tick naye tokens'), [1, 14, 1], 12),
    size: number(w('Bucket holds at most', 'Bucket mein zyada se zyada'), [2, 40, 2], 4, {
      unit: 'tokens',
    }),
    scope: choice(w('Who shares a bucket?', 'Ek bucket kiske liye?'), 'all', [
      [
        'all',
        w('Everyone together', 'Sab ek saath'),
        w('One bucket for the whole API.', 'Poori API ka ek bucket.'),
      ],
      [
        'each',
        w('One bucket per client', 'Har client ka alag bucket'),
        w('Each API key has its own tokens.', 'Har API key ke apne tokens.'),
      ],
    ]),
  },
  run({ refill, size, scope }, twist) {
    // First client is honest in the changed case. In the first job it is the app with the bug.
    const send = (t: number): [number, number] =>
      twist ? [t === 12 ? 12 : 4, t >= 6 ? 20 : 0] : [t === 8 ? 24 : t >= 18 ? 20 : 4, 0]
    const buckets = [size, size]
    let line = 0
    const honest = { sent: 0, ok: 0, firstNo: -1 }
    const lines: number[] = []
    const accepted: number[] = []
    const steps = ticks(30).map((t) => {
      const [a, b] = send(t)
      for (const i of [0, 1]) buckets[i] = Math.min(size, (buckets[i] ?? 0) + (t ? refill : 0))
      let okA: number
      let okB: number
      if (scope === 'each') {
        okA = Math.min(a, buckets[0] ?? 0)
        okB = Math.min(b, buckets[1] ?? 0)
        buckets[0] = (buckets[0] ?? 0) - okA
        buckets[1] = (buckets[1] ?? 0) - okB
      } else {
        // A shared bucket is spent in proportion to who asks most.
        const room = Math.min(a + b, buckets[0] ?? 0)
        okA = a + b ? Math.floor((room * a) / (a + b)) : 0
        okB = Math.min(b, room - okA)
        buckets[0] = (buckets[0] ?? 0) - okA - okB
      }
      if (twist || t < 18) {
        honest.sent += a
        honest.ok += okA
        if (okA < a && honest.firstNo < 0) honest.firstNo = t
      }
      line = Math.max(0, line + okA + okB - 8)
      lines.push(line)
      accepted.push(okA + okB)
      return { a, b, okA, okB, left: [...buckets] }
    })
    const share = Math.floor((honest.ok / honest.sent) * 100)
    const longest = Math.max(...lines)
    const frames: Frame[] = steps.map((s, t) => ({
      say: w(
        `Tick ${t}: ${s.a + s.b} arrive, ${s.okA + s.okB} pass, ${lines[t]} wait behind the API.`,
        `Tick ${t}: ${s.a + s.b} aayin, ${s.okA + s.okB} andar, API ke peeche ${lines[t]} wait mein.`,
      ),
      boards: [
        graph(
          [
            node('app', 12, twist ? 26 : 50, twist ? 'Fans' : w('Travel app', 'Travel app'), {
              size: 1,
              value: w(`${s.okA} of ${s.a} pass`, `${s.a} mein se ${s.okA}`),
              tone: s.okA < s.a && (twist || t < 18) ? 'bad' : 'good',
            }),
            ...(twist
              ? [
                  node('bot', 12, 76, 'Bot', {
                    size: 1,
                    value: w(`${s.okB} of ${s.b} pass`, `${s.b} mein se ${s.okB}`),
                    tone: 'warn',
                  }),
                ]
              : []),
            node('api', 48, 50, w('Limiter', 'Limiter'), {
              value: w(
                `${scope === 'each' && twist ? s.left.join(' + ') : s.left[0]} tokens`,
                `${scope === 'each' && twist ? s.left.join(' + ') : s.left[0]} tokens`,
              ),
              tone: 'info',
            }),
            node('back', 86, 50, 'Backend', {
              size: 3,
              value: w(`${lines[t]} waiting`, `${lines[t]} wait mein`),
              tone: (lines[t] ?? 0) > 20 ? 'bad' : 'good',
            }),
          ],
          [
            edge('app', 'api', { flow: s.a > 0 }),
            ...(twist ? [edge('bot', 'api', { flow: s.b > 0 })] : []),
            edge('api', 'back', { flow: s.okA + s.okB > 0 }),
          ],
        ),
        chart(
          w('Behind the API', 'API ke peeche'),
          t,
          [
            { name: w('Waiting', 'Wait mein'), points: lines },
            { name: w('Let in', 'Andar aayin'), points: accepted },
          ],
          { name: w('Limit', 'Seema'), value: 20 },
        ),
      ],
    }))
    return {
      frames,
      checks: [
        {
          label: w('95% of honest requests get in', '95% asli requests andar aati hain'),
          ok: share >= 95,
          got: `${share}%`,
          at: Math.max(0, honest.firstNo),
        },
        {
          label: w('Never more than 20 waiting', 'Kabhi 20 se zyada wait mein nahi'),
          ok: longest <= 20,
          got: `${longest}`,
          at: Math.max(0, firstOver(lines, 20)),
        },
      ],
    }
  },
  solution: [
    { refill: 6, size: 24, scope: 'all' },
    { refill: 4, size: 12, scope: 'each' },
  ],
  hints: [
    w(
      'Two dials, two jobs. The bucket size decides how big a burst fits. The refill decides the long run.',
      'Do dials, do kaam. Bucket ka size burst tay karta hai. Refill lambi daud tay karta hai.',
    ),
    w(
      'In the long run nothing above 8 per tick can be served.',
      'Lambi daud mein har tick 8 se zyada kaam ho hi nahi sakta.',
    ),
  ],
  twistHints: [
    w(
      'Fans need 4 per tick and the backend has 8. What is left for the bot?',
      'Fans ko har tick 4 chahiye aur backend ke paas 8 hain. Bot ke liye kitna bacha?',
    ),
  ],
  why: {
    ask: w('Why did the shared bucket hurt the fans?', 'Ek hi bucket se fans ko nuksaan kyun hua?'),
    right: 1,
    options: [
      [
        w('It was too small', 'Bucket chhota tha'),
        w(
          'A bigger shared bucket is still emptied by whoever sends most.',
          'Bada bucket bhi wahi khaali karega jo sabse zyada bhejta hai.',
        ),
      ],
      [
        w('The bot spent most of the tokens', 'Zyadatar tokens bot ne kharch kiye'),
        w(
          'With separate buckets a noisy client only runs out of its own.',
          'Alag bucket ho toh shor machane wala sirf apne tokens khatam karta hai.',
        ),
      ],
      [
        w('Tokens refill too slowly', 'Tokens dheere bharte hain'),
        w(
          'Refilling faster lets the bot in faster too.',
          'Tez refill se bot bhi tezi se andar aata hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'A token bucket has two numbers because traffic has two shapes: short bursts and long floods. Choose who shares a bucket as carefully as you choose its size.',
    'Token bucket mein do numbers hote hain kyunki traffic ki do shakal hoti hai: chhota burst aur lambi baadh. Bucket kaun share karega, ye bhi size jitna hi soch kar chuno.',
  ),
})

export default [balancing, stampede, limits]
