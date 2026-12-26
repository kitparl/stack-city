import { chart, edge, graph, node } from '../boards'
import { choice, type Frame, level, number, toggle, w } from '../model'

const first = (list: number[], test: (n: number) => boolean) => Math.max(0, list.findIndex(test))

/* 2 · The booking that vanished */
const lag = level({
  id: 'DST-02',
  story: w(
    'Asha books a seat, refreshes, and the booking is gone. Refresh again and it is back. Writes go to the primary. Reads go to two copies that run a few ticks behind.',
    'Asha seat book karti hai, refresh karti hai, booking gayab. Phir refresh, wapas aa gayi. Writes primary par jaate hain. Reads do copies par, jo kuch tick peeche chalti hain.',
  ),
  goal: w(
    'Everyone who books must see their booking at once. The primary can take 12 requests per tick, and it already gets 2 writes.',
    'Jo bhi book kare use apni booking turant dikhe. Primary har tick 12 requests le sakta hai, 2 writes pehle se aate hain.',
  ),
  twist: w(
    'From tick 8, copy 2 falls 9 ticks behind. A fixed waiting time that worked before may not be enough now.',
    'Tick 8 se copy 2 nau tick peeche chali gayi. Jo fixed samay pehle kaafi tha, ab shayad na ho.',
  ),
  controls: {
    route: choice(w('Where do reads go?', 'Reads kahan jaayein?'), 'any', [
      [
        'any',
        w('Any copy', 'Kisi bhi copy par'),
        w('Cheap, and sometimes behind.', 'Sasta, par kabhi-kabhi peeche.'),
      ],
      [
        'primary',
        w('Always the primary', 'Hamesha primary par'),
        w('Always right, and it does all the work.', 'Hamesha sahi, par saara kaam uska.'),
      ],
      [
        'window',
        w('Primary for a while after you book', 'Booking ke baad kuch der primary'),
        w('Everyone else reads from a copy.', 'Baaki sab copy se padhte hain.'),
      ],
      [
        'version',
        w('A copy that already has your booking', 'Jis copy mein tumhari booking aa chuki ho'),
        w(
          'Carry the booking’s version. Use the primary if no copy has it.',
          'Booking ka version saath bhejo. Kisi copy mein na ho toh primary.',
        ),
      ],
    ]),
    window: number(w('Stay on the primary for', 'Primary par itni der raho'), [1, 12, 1], 1, {
      unit: 'ticks',
      help: w('Only used by the third choice.', 'Sirf teesre option mein kaam aata hai.'),
    }),
  },
  run({ route, window }, twist) {
    // Two fans book every tick and look at their booking on each of the next ten ticks.
    const load: number[] = []
    const lost: number[] = []
    const frames: Frame[] = []
    const steps = Array.from({ length: 24 }, (_, t) => {
      const behind = [2, twist && t >= 8 ? 9 : 3] as const
      const caught = behind.map((b) => t - b)
      let primary = 2
      let missing = 0
      for (let age = 1; age <= 10; age++) {
        const booked = t - age
        if (booked < 0) continue
        for (const fan of [0, 1]) {
          const copy = (booked + fan + t) % 2
          const has = (c: number) => (caught[c] ?? 0) >= booked
          if (route === 'primary' || (route === 'window' && age <= window)) primary++
          else if (route === 'version') {
            if (!has(0) && !has(1)) primary++
          } else if (!has(copy)) missing++
        }
      }
      if (route === 'primary') primary += 20
      load.push(primary)
      lost.push(missing)
      return { behind, primary, missing }
    })
    for (const [t, s] of steps.entries())
      frames.push({
        say: s.missing
          ? w(
              `Tick ${t}: ${s.missing} fans refresh and cannot see their booking.`,
              `Tick ${t}: ${s.missing} fans ne refresh kiya, booking nahi dikhi.`,
            )
          : w(`Tick ${t}: every fan sees their booking.`, `Tick ${t}: har fan ko booking dikhi.`),
        boards: [
          graph(
            [
              node('fans', 12, 50, 'Fans', {
                size: 1,
                tone: s.missing ? 'bad' : 'good',
                value: s.missing
                  ? w(`${s.missing} see nothing`, `${s.missing} ko kuch nahi dikha`)
                  : 'ok',
              }),
              node('primary', 50, 22, 'Primary', {
                size: 4,
                tone: s.primary > 12 ? 'bad' : 'info',
                value: `${s.primary} / 12`,
              }),
              node('one', 86, 22, 'Copy 1', {
                value: w(`${s.behind[0]} behind`, `${s.behind[0]} peeche`),
                tone: 'good',
              }),
              node('two', 62, 80, 'Copy 2', {
                value: w(`${s.behind[1]} behind`, `${s.behind[1]} peeche`),
                tone: s.behind[1] > 5 ? 'bad' : 'good',
              }),
            ],
            [
              edge('fans', 'primary', { flow: true }),
              edge('primary', 'one', { flow: true, dashed: true }),
              edge('primary', 'two', { flow: true, dashed: true }),
              ...(route === 'primary'
                ? []
                : [
                    edge('fans', 'two', { flow: true, ...(s.missing && { tone: 'bad' as const }) }),
                  ]),
            ],
          ),
          chart(
            w('Primary load and missing bookings', 'Primary ka load aur gayab bookings'),
            t,
            [
              { name: w('Primary requests', 'Primary requests'), points: load },
              { name: w('Bookings not seen', 'Bookings nahi dikhin'), points: lost },
            ],
            { name: w('Primary limit', 'Primary ki seema'), value: 12 },
          ),
        ],
      })
    const peak = Math.max(...load)
    const gone = lost.reduce((a, b) => a + b, 0)
    return {
      frames,
      checks: [
        {
          label: w('Everyone sees their own booking', 'Sabko apni booking dikhti hai'),
          ok: gone === 0,
          got: w(`${gone} times not seen`, `${gone} baar nahi dikhi`),
          at: first(lost, (n) => n > 0),
        },
        {
          label: w('The primary stays at 12 or fewer', 'Primary 12 ya usse kam par'),
          ok: peak <= 12,
          got: `${peak}`,
          at: first(load, (n) => n > 12),
        },
      ],
    }
  },
  solution: [
    { route: 'window', window: 3 },
    { route: 'version', window: 3 },
  ],
  hints: [
    w(
      'How far behind is the slowest copy? A fan who booked more recently than that may miss it.',
      'Sabse slow copy kitni peeche hai? Usse baad mein book karne wale ko booking nahi dikhegi.',
    ),
    w(
      'Each extra tick on the primary costs 2 more requests.',
      'Primary par har extra tick 2 aur requests jodta hai.',
    ),
  ],
  twistHints: [
    w(
      'Time is a guess about the copies. Is there something you can check instead?',
      'Samay copies ke baare mein andaaza hai. Iski jagah kya check kar sakte ho?',
    ),
  ],
  why: {
    ask: w(
      'Why did carrying a version beat waiting a fixed time?',
      'Fixed samay rukne se version saath rakhna behtar kyun raha?',
    ),
    right: 2,
    options: [
      [
        w('It made copy 2 catch up', 'Usse copy 2 barabar aa gayi'),
        w(
          'Copy 2 stayed 9 behind. Reads just stopped trusting it blindly.',
          'Copy 2 nau peeche hi rahi. Reads ne bas aankh band karke bharosa karna chhoda.',
        ),
      ],
      [
        w('It skips the copies', 'Woh copies ko chhod deta hai'),
        w('It still uses copy 1 for most reads.', 'Zyadatar reads ab bhi copy 1 se hote hain.'),
      ],
      [
        w('It asks the copy, not the clock', 'Woh ghadi se nahi, copy se poochta hai'),
        w(
          'Lag can grow at any time. A version proves the copy has your write.',
          'Lag kabhi bhi badh sakta hai. Version saabit karta hai ki tumhara write aa chuka hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'Copies are allowed to be behind. Decide which reads cannot be: usually a person’s own recent writes. This is called read-your-writes.',
    'Copies peeche ho sakti hain. Tay karo kaunse reads peeche nahi ho sakte: aam taur par insaan ke apne taaza writes. Ise read-your-writes kehte hain.',
  ),
})

/* 3 · Help that hurts */
const storm = level({
  id: 'DST-03',
  story: w(
    'Payments went down for 4 ticks and came back. The site did not. Every app retried at once, again and again, and the healthy service drowned in repeats.',
    'Payments 4 tick band rahe aur wapas aa gaye. Site nahi aayi. Har app ne ek saath, baar-baar retry kiya, aur theek ho chuki service repeats mein doob gayi.',
  ),
  goal: w(
    'Be back to normal by tick 24, never send more than 130 calls in a tick, and still rescue the payments that failed. The service handles 100 per tick, 60 are new.',
    'Tick 24 tak sab normal ho, ek tick mein 130 se zyada calls na jaayein, aur fail hue payments phir bhi bachao. Service har tick 100 sambhalti hai, 60 nayi aati hain.',
  ),
  twist: w(
    'The app, the gateway and the booking service all retry on their own. One failed payment now becomes many calls.',
    'App, gateway aur booking service, teenon apne aap retry karte hain. Ek failed payment ab kai calls ban jaata hai.',
  ),
  controls: {
    tries: number(w('Retries per payment', 'Har payment ke retries'), [0, 6, 1], 5),
    wait: choice(w('Wait before a retry', 'Retry se pehle wait'), 'none', [
      [
        'none',
        w('Retry at once', 'Turant retry'),
        w('On the very next tick.', 'Bilkul agle tick par.'),
      ],
      ['fixed', w('The same wait each time', 'Har baar barabar wait'), w('4 ticks.', '4 tick.')],
      [
        'double',
        w('Double the wait each time', 'Har baar wait dugna'),
        w('2, 4, 8, 16 ticks. Exponential backoff.', '2, 4, 8, 16 tick. Exponential backoff.'),
      ],
    ]),
    jitter: toggle(w('Spread retries out', 'Retries ko phailao'), {
      help: w(
        'Adds a random extra wait to each one. Also called jitter.',
        'Har retry mein thoda random wait jodta hai. Ise jitter kehte hain.',
      ),
    }),
    layer: choice(
      w('Who retries?', 'Retry kaun karta hai?'),
      'every',
      [
        [
          'every',
          w('Every layer', 'Har layer'),
          w(
            'Each one repeats the calls of the one before.',
            'Har layer pichli ki calls dohraati hai.',
          ),
        ],
        [
          'edge',
          w('Only the app', 'Sirf app'),
          w(
            'The layers below report the failure at once.',
            'Neeche ki layers turant bata deti hain ki fail hua.',
          ),
        ],
      ],
      { only: 'twist' },
    ),
  },
  run({ tries, wait, jitter, layer }, twist) {
    const length = 48
    const due: number[][] = Array.from({ length: length + 60 }, () => [])
    const copies = twist && layer === 'every' ? (1 + Math.min(tries, 3)) ** 2 : 1
    const calls: number[] = []
    const served: number[] = []
    let rescued = 0
    let failed = 0
    let hash = 7
    for (let t = 0; t < length; t++) {
      const batch = [...Array.from({ length: 60 }, () => 0), ...(due[t] ?? [])]
      const cap = t >= 5 && t < 9 ? 0 : 100
      // Only calls that fail get repeated inside. When a service is over capacity it wastes work on them.
      const over = cap === 0 || batch.length > cap
      const total = over ? batch.length * copies : batch.length
      const good = cap === 0 ? 0 : total <= cap ? batch.length : Math.floor((cap * cap) / total)
      calls.push(total)
      served.push(Math.min(good, batch.length))
      // The served ones are spread evenly over new and repeated payments.
      for (const [i, attempt] of batch.entries()) {
        const ok =
          Math.floor(((i + 1) * good) / batch.length) > Math.floor((i * good) / batch.length)
        if (ok) {
          if (attempt) rescued++
          continue
        }
        if (attempt >= tries) {
          failed++
          continue
        }
        const pause = wait === 'none' ? 1 : wait === 'fixed' ? 4 : 2 ** (attempt + 1)
        hash = (hash * 1103515245 + 12345) % 2147483648
        const extra = jitter ? Math.floor((hash / 2147483648) * (pause + 4)) : 0
        due[t + pause + extra]?.push(attempt + 1)
      }
    }
    const shown = calls.slice(0, 36)
    const calm = (() => {
      for (let t = 35; t >= 9; t--) if ((calls[t] ?? 0) > 100) return t + 1
      return 9
    })()
    const peak = Math.max(...shown)
    const share = Math.round((rescued / Math.max(1, rescued + failed)) * 100)
    const frames: Frame[] = shown.map((n, t) => ({
      say:
        t >= 5 && t < 9
          ? w(
              `Tick ${t}: payments are down. ${n} calls fail.`,
              `Tick ${t}: payments band hain. ${n} calls fail.`,
            )
          : n > 100
            ? w(
                `Tick ${t}: the service is up but gets ${n} calls. Only ${served[t]} finish.`,
                `Tick ${t}: service chalu hai par ${n} calls aa rahi hain. Sirf ${served[t]} poori hui.`,
              )
            : w(`Tick ${t}: ${n} calls, all served.`, `Tick ${t}: ${n} calls, sab poori.`),
      boards: [
        graph(
          [
            node('app', 12, 50, 'App', { size: 1, value: '60 new' }),
            node('gate', 38, 50, 'Gateway', { tone: 'info' }),
            node('book', 63, 50, 'Booking', { tone: 'info' }),
            node('pay', 89, 50, 'Payments', {
              size: 3,
              value: `${n} / 100`,
              tone: t >= 5 && t < 9 ? 'off' : n > 100 ? 'bad' : 'good',
            }),
          ],
          [
            edge('app', 'gate', { flow: true }),
            edge('gate', 'book', { flow: true }),
            edge('book', 'pay', { flow: true, ...(n > 100 && { tone: 'bad' as const }) }),
          ],
        ),
        chart(
          w('Calls to payments', 'Payments ko calls'),
          t,
          [
            { name: w('Calls sent', 'Bheji gayi calls'), points: shown },
            { name: w('Finished', 'Poori hui'), points: served.slice(0, 36) },
          ],
          { name: w('Capacity', 'Capacity'), value: 100 },
        ),
      ],
    }))
    return {
      frames,
      checks: [
        {
          label: w('Back to normal by tick 24', 'Tick 24 tak normal'),
          ok: calm <= 24,
          got: w(
            calm >= 36 ? 'Still overloaded at the end' : `Calm from tick ${calm}`,
            calm >= 36 ? 'Aakhir tak overload' : `Tick ${calm} se shaant`,
          ),
          at: 24,
        },
        {
          label: w(
            'Never more than 130 calls in a tick',
            'Ek tick mein kabhi 130 se zyada calls nahi',
          ),
          ok: peak <= 130,
          got: `${peak}`,
          at: first(shown, (n) => n > 130),
        },
        {
          label: w(
            'At least 60% of failed payments rescued',
            'Kam se kam 60% failed payments bache',
          ),
          ok: share >= 60,
          got: `${share}%`,
          at: 35,
        },
      ],
    }
  },
  solution: [
    { tries: 3, wait: 'double', jitter: true },
    { tries: 3, wait: 'double', jitter: true, layer: 'edge' },
  ],
  hints: [
    w(
      'Capacity is 100 and new work is 60. Only 40 per tick are left for repeats.',
      'Capacity 100 hai aur nayi requests 60. Repeats ke liye har tick sirf 40 bachte hain.',
    ),
    w(
      'If all wait the same time, they all come back at the same time.',
      'Sab barabar wait karein toh sab ek saath wapas aate hain.',
    ),
  ],
  twistHints: [
    w(
      'Three layers with 3 retries each can turn one payment into dozens of calls. Who really needs to retry?',
      'Teen layers, har ek 3 retries: ek payment dheron calls ban jaata hai. Retry karna sach mein kisko chahiye?',
    ),
  ],
  why: {
    ask: w(
      'Payments were healthy again at tick 9. What kept them down?',
      'Tick 9 par payments theek the. Phir unhe kisne giraye rakha?',
    ),
    right: 1,
    options: [
      [
        w('The original fault came back', 'Purani kharaabi laut aayi'),
        w('The fault was over. The load was new.', 'Kharaabi khatam ho chuki thi. Load naya tha.'),
      ],
      [
        w('Repeats of old failures', 'Purani failures ke repeats'),
        w(
          'Repeats fail under load and create more repeats, so the overload feeds itself.',
          'Load mein repeats fail hote hain aur naye repeats bante hain. Overload khud ko paalta hai.',
        ),
      ],
      [
        w('Too many new payments', 'Bahut zyada naye payments'),
        w(
          'New payments stayed at 60, below the 100 it can handle.',
          'Naye payments 60 hi rahe, 100 ki capacity se kam.',
        ),
      ],
    ],
  },
  lesson: w(
    'Retry few times, wait longer each time, add randomness, and retry at one layer only. And only retry what is safe to repeat, as you saw with the last seat.',
    'Kam retry karo, har baar zyada ruko, thoda random jodo, aur ek hi layer par retry karo. Aur sirf wahi retry karo jo dohraana safe ho, jaisa aakhri seat mein dekha.',
  ),
})

/* 4 · Which dial is full? */
const saturation = level({
  id: 'DST-04',
  story: w(
    'Pages take 3 seconds. The database looks bored at 25% CPU, so someone wants to buy more app servers. Requests are waiting somewhere, but where?',
    'Pages 3 second le rahe hain. Database 25% CPU par khaali baitha hai, toh koi aur app servers khareedna chahta hai. Requests kahin toh ruki hain, par kahan?',
  ),
  goal: w(
    'Serve all 120 requests per second within 400 ms. The database accepts at most 60 connections.',
    'Saari 120 requests per second 400 ms ke andar poori karo. Database 60 se zyada connections nahi leta.',
  ),
  twist: w(
    'A new filter made every query heavier: 400 ms of real CPU work instead of 100. The same page is slow again, for a different reason.',
    'Naye filter se har query bhaari ho gayi: 100 ki jagah 400 ms ka asli CPU kaam. Page phir slow hai, par wajah alag hai.',
  ),
  controls: {
    workers: number(w('App workers', 'App workers'), [20, 200, 20], 100),
    pool: number(w('Database connections', 'Database connections'), [5, 80, 5], 10),
    fix: choice(w('One bigger change', 'Ek bada badlav'), 'none', [
      ['none', w('Nothing else', 'Aur kuch nahi')],
      [
        'cpu',
        w('Double the database CPU', 'Database CPU dugna'),
        w('32 cores instead of 16.', '16 ki jagah 32 cores.'),
      ],
      [
        'index',
        w('Add an index for this query', 'Is query ke liye index'),
        w('The query reads far fewer rows.', 'Query bahut kam rows padhti hai.'),
      ],
    ]),
  },
  run({ workers, pool, fix }, twist) {
    const cores = fix === 'cpu' ? 32 : 16
    const cpu = fix === 'index' ? 0.02 : twist ? 0.4 : 0.1
    // A query also waits on disk and network while it holds its connection.
    const alone = cpu + (fix === 'index' ? 0.03 : 0.15)
    const crowd = Math.max(1, (pool * (cpu / alone)) / cores)
    const query = cpu * crowd + (alone - cpu)
    const caps = { workers: workers / (query + 0.05), pool: pool / query, cpu: cores / cpu }
    const rate = Math.min(120, caps.workers, caps.pool, caps.cpu)
    const short = 120 - rate
    // Work that does not fit waits. Ten seconds of traffic is enough to feel it.
    const latency = Math.round((query + 0.05 + (short > 0.5 ? (short * 10) / rate : 0)) * 1000)
    const need = Math.ceil(120 * query)
    const cpuUse = Math.min(100, Math.round((rate * cpu * 100) / cores))
    const full =
      rate >= 119.5
        ? null
        : ((Object.entries(caps) as [keyof typeof caps, number][]).sort(
            (a, b) => a[1] - b[1],
          )[0]?.[0] ?? null)
    const names = {
      workers: w('App workers', 'App workers'),
      pool: w('Connections', 'Connections'),
      cpu: w('Database CPU', 'Database CPU'),
    }
    const board = (hot: string) => [
      graph(
        [
          node('in', 9, 50, w('Fans', 'Fans'), { size: 1, value: '120 / s' }),
          node('workers', 36, 50, names.workers, {
            value: `${Math.min(workers, Math.ceil(rate * (query + 0.05) + (full === 'pool' || full === 'cpu' ? workers : 0)))} / ${workers}`,
            tone: full === 'workers' ? 'bad' : full ? 'warn' : 'good',
          }),
          node('pool', 63, 50, names.pool, {
            value: `${full === 'workers' ? Math.ceil(rate * query) : Math.min(pool, full ? pool : need)} / ${pool}`,
            tone: full === 'pool' ? 'bad' : full === 'cpu' ? 'warn' : 'good',
          }),
          node('cpu', 90, 50, names.cpu, {
            size: 4,
            value: `${cpuUse}%`,
            tone: full === 'cpu' ? 'bad' : cpuUse > 85 ? 'warn' : 'good',
          }),
        ],
        [
          edge('in', 'workers', { flow: hot === 'workers' }),
          edge('workers', 'pool', { flow: hot === 'pool' }),
          edge('pool', 'cpu', { flow: hot === 'cpu' }),
        ],
      ),
    ]
    const ms = Math.round(query * 1000)
    const frames: Frame[] = [
      {
        say: w('120 requests arrive every second.', 'Har second 120 requests aati hain.'),
        boards: board('workers'),
      },
      {
        say: w(
          `A query takes ${ms} ms. 120 × ${(ms / 1000).toFixed(2)} s means ${need} are open at once.`,
          `Ek query ${ms} ms leti hai. 120 × ${(ms / 1000).toFixed(2)} s, yaani ek saath ${need} khuli.`,
        ),
        boards: board('pool'),
      },
      {
        say: w(`Database CPU is ${cpuUse}% busy.`, `Database CPU ${cpuUse}% busy hai.`),
        boards: board('cpu'),
      },
      {
        say: full
          ? w(
              `${names[full].en} is the full one. ${Math.floor(rate)} per second get through.`,
              `${names[full]['hi-Latn']} bhar gaya hai. Har second ${Math.floor(rate)} nikal pa rahi hain.`,
            )
          : w(
              'Nothing is full. All 120 get through.',
              'Kuch bhi bhara nahi. Saari 120 nikal gayin.',
            ),
        boards: board(full ?? 'cpu'),
      },
    ]
    return {
      frames,
      checks: [
        {
          label: w('All 120 per second are served', 'Har second ki saari 120 poori'),
          ok: rate >= 119.5,
          got: `${Math.floor(rate)} / s`,
          at: 3,
        },
        {
          label: w('Pages take 400 ms or less', 'Pages 400 ms ya kam mein'),
          ok: latency <= 400,
          got: `${latency} ms`,
          at: 1,
        },
        {
          label: w('At most 60 connections', 'Zyada se zyada 60 connections'),
          ok: pool <= 60,
          got: `${pool}`,
          at: 1,
        },
      ],
    }
  },
  solution: [
    { workers: 100, pool: 35, fix: 'none' },
    { workers: 100, pool: 35, fix: 'index' },
  ],
  hints: [
    w(
      'Open at once = arrivals per second × seconds each one takes. Work it out for the connections.',
      'Ek saath khuli = har second aane wali × har ek ke second. Connections ke liye nikaalo.',
    ),
    w(
      'A quiet CPU with a slow page means the wait is in front of the CPU.',
      'CPU shaant aur page slow, matlab wait CPU se pehle hai.',
    ),
  ],
  twistHints: [
    w(
      'Each second now asks for 120 × 0.4 = 48 cores of work. Can any number of connections create cores?',
      'Har second ab 120 × 0.4 = 48 cores ka kaam hai. Kya connections badhane se cores bante hain?',
    ),
  ],
  why: {
    ask: w(
      'More connections helped the first time and not the second. Why?',
      'Connections badhane se pehli baar faayda hua, doosri baar nahi. Kyun?',
    ),
    right: 0,
    options: [
      [
        w('The full part had moved to the CPU', 'Bhara hua hissa ab CPU tha'),
        w(
          'Extra connections only add a longer line in front of a full CPU.',
          'Extra connections bhare CPU ke aage bas line lambi karte hain.',
        ),
      ],
      [
        w('Connections have a limit of 60', 'Connections ki seema 60 hai'),
        w(
          'True, but 60 would not help here either.',
          'Sahi hai, par yahan 60 se bhi kaam nahi banta.',
        ),
      ],
      [
        w('There were too few app workers', 'App workers kam the'),
        w('Workers were waiting, not missing.', 'Workers kam nahi the, wait kar rahe the.'),
      ],
    ],
  },
  lesson: w(
    'Find the one part that is full before you add anything. Arrivals × time gives the number in progress (Little’s law). Then ask whether to give that part more, or give it less to do.',
    'Kuch badhane se pehle woh ek hissa dhoondo jo bhara hai. Aane wali × samay = ek saath chalti requests (Little’s law). Phir socho: use aur do, ya uska kaam kam karo.',
  ),
})

export default [lag, storm, saturation]
