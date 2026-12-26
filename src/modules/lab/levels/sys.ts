import { cell, chart, edge, graph, lanes, node, table, type Tone } from '../boards'
import { choice, type Frame, level, number, pick, w } from '../model'

/* 1 · The page that takes three seconds */
const wire = level({
  id: 'NET-01',
  story: w(
    'On stadium Wi-Fi the match page takes three seconds. The app team blames the network. The network team blames the app. Nobody has looked.',
    'Stadium ke Wi-Fi par match page teen second leta hai. App team network ko dosh deti hai. Network team app ko. Dekha kisi ne nahi.',
  ),
  goal: w(
    'Collect two pieces of evidence, name the cause and fix it. At most one of the four files may be late (over 400 ms), and the page must never hang.',
    'Do saboot jama karo, wajah batao aur theek karo. Chaar mein se zyada se zyada ek file late ho (400 ms se upar), aur page kabhi na atke.',
  ),
  twist: w(
    'A week later the page is slow again. From outside it looks exactly the same.',
    'Ek hafte baad page phir slow hai. Bahar se bilkul waisa hi dikhta hai.',
  ),
  controls: {
    look: pick(
      w('Look at two things', 'Do cheezein dekho'),
      [
        [
          'page',
          w('Browser timings', 'Browser ke timings'),
          w('Which file arrives when.', 'Kaunsi file kab aayi.'),
        ],
        [
          'packets',
          w('Packet counters', 'Packet counters'),
          w('How many had to be sent again.', 'Kitne dobara bhejne pade.'),
        ],
        [
          'trace',
          w('Server trace', 'Server trace'),
          w('Where a request spends its time inside.', 'Andar request ka time kahan gaya.'),
        ],
        [
          'cpu',
          w('Server CPU', 'Server CPU'),
          w('How busy the machines are.', 'Machines kitni busy hain.'),
        ],
      ],
      2,
    ),
    cause: choice(w('What is the cause?', 'Wajah kya hai?'), 'cpu', [
      ['cpu', w('The servers are too busy', 'Servers bahut busy hain')],
      ['loss', w('Packets get lost on the way', 'Raaste mein packets kho rahe hain')],
      ['db', w('The app waits for the database', 'App database ka intezaar kar raha hai')],
    ]),
    way: choice(w('How do files travel?', 'Files kaise jaati hain?'), 'h2', [
      [
        'h2',
        w('HTTP/2: all files in one TCP stream', 'HTTP/2: saari files ek TCP stream mein'),
        w('TCP hands over bytes strictly in order.', 'TCP bytes ko sakht order mein deta hai.'),
      ],
      [
        'h3',
        w('HTTP/3: each file is its own stream', 'HTTP/3: har file apni stream mein'),
        w('A lost packet holds up only its own file.', 'Khoya packet sirf apni file ko rokta hai.'),
      ],
    ]),
    db: choice(w('When the database is slow', 'Database slow ho toh'), 'wait', [
      ['wait', w('Wait for it', 'Intezaar karo')],
      ['more', w('Open more connections to it', 'Aur connections kholo')],
      [
        'old',
        w(
          'After 200 ms show the last score, marked “2 min old”',
          '200 ms baad pichla score dikhao, “2 min purana” likh kar',
        ),
      ],
    ]),
  },
  run({ look, cause, way, db }, twist) {
    const names = [
      w('Page', 'Page'),
      w('Style', 'Style'),
      w('Seat map', 'Seat map'),
      w('Live score', 'Live score'),
    ]
    const base = [120, 140, 160, 180]
    // Base: one packet of the second file is lost and sent again after a timeout.
    // Twist: the score query waits for a database connection.
    const inside = twist ? (db === 'wait' ? 2900 : db === 'more' ? 3300 : 200) : 20
    const arrive = base.map((at, i) => {
      if (!twist) return i === 1 || (way === 'h2' && i > 1) ? at + 1200 + i * 600 : at
      if (i !== 3) return at
      return at + inside
    })
    const late = arrive.filter((a) => a > 400).length
    const slow = Math.max(...arrive)
    const real = twist ? 'db' : 'loss'
    const key = twist ? 'trace' : 'packets'
    const facts: Record<string, { cells: ReturnType<typeof w>[]; tone: Tone }> = {
      page: {
        cells: [
          w('Browser timings', 'Browser timings'),
          twist
            ? w(
                'Three files are quick, the score takes 3 s.',
                'Teen files fast, score 3 s leta hai.',
              )
            : w(
                'The first file is quick. All others stop together.',
                'Pehli file fast. Baaki sab ek saath ruk jaati hain.',
              ),
        ],
        tone: 'info',
      },
      packets: {
        cells: [
          w('Packet counters', 'Packet counters'),
          twist
            ? w('0.1% sent again. Normal.', '0.1% dobara gaye. Normal.')
            : w('4% sent again. Normal is 0.1%.', '4% dobara gaye. Normal 0.1% hai.'),
        ],
        tone: twist ? 'good' : 'bad',
      },
      trace: {
        cells: [
          w('Server trace', 'Server trace'),
          twist
            ? w(
                'Score request: 2.9 s waiting for a database connection.',
                'Score request: 2.9 s database connection ka intezaar.',
              )
            : w(
                'Every answer leaves the server after 20 ms.',
                'Har jawab 20 ms mein server se nikal jaata hai.',
              ),
        ],
        tone: twist ? 'bad' : 'good',
      },
      cpu: { cells: [w('Server CPU', 'Server CPU'), w('22% busy.', '22% busy.')], tone: 'good' },
    }
    const evidence = table(
      [w('You looked at', 'Tumne dekha'), w('What it says', 'Kya mila')],
      look.length
        ? look.map((l) => facts[l]).filter((f) => !!f)
        : [{ cells: [w('Nothing yet', 'Abhi kuch nahi'), ''] }],
      w('Evidence', 'Saboot'),
    )
    const steps = [0, 150, 300, 400, 800, 1600, 2400, 3200, 4000].filter(
      (_, i, all) => i === 0 || (all[i - 1] ?? 0) < slow,
    )
    const frames: Frame[] = [
      {
        say: w('First the evidence, then the fix.', 'Pehle saboot, phir ilaaj.'),
        boards: [evidence],
      },
      ...steps.map((ms) => ({
        say: w(
          `${ms} ms: ${arrive.filter((a) => a <= ms).length} of 4 files are here.`,
          `${ms} ms: 4 mein se ${arrive.filter((a) => a <= ms).length} files aa gayi.`,
        ),
        boards: [
          lanes(
            names.map((n, i) => {
              const at = arrive[i] ?? 0
              const here = at <= ms
              const old = twist && db === 'old' && i === 3
              return {
                name: n,
                cells: [
                  cell(
                    here
                      ? old
                        ? w(`${at} ms, marked as old`, `${at} ms, “purana” likha`)
                        : `${at} ms`
                      : w('waiting', 'ruka hai'),
                    here ? (at > 400 ? 'bad' : 'good') : ms > 400 ? 'bad' : 'idle',
                  ),
                ],
              }
            }),
            w('The page on the fan’s phone', 'Fan ke phone par page'),
          ),
          evidence,
        ],
      })),
    ]
    const end = frames.length - 1
    return {
      frames,
      checks: [
        {
          label: w(
            'Your evidence can tell the causes apart',
            'Tumhare saboot se wajah pakki hoti hai',
          ),
          ok: look.includes(key),
          at: 0,
        },
        {
          label: w('The named cause fits the evidence', 'Batayi wajah saboot se milti hai'),
          ok: cause === real,
          at: 0,
        },
        {
          label: w('At most one file is late', 'Zyada se zyada ek file late'),
          ok: late <= 1,
          got: `${late}`,
          at: end,
        },
        ...(twist
          ? [
              {
                label: w(
                  'The score never holds the page for seconds',
                  'Score page ko seconds tak nahi rokta',
                ),
                ok: slow <= 400,
                got: `${slow} ms`,
                at: end,
              },
            ]
          : []),
      ],
    }
  },
  solution: [
    { look: ['page', 'packets'], cause: 'loss', way: 'h3' },
    { look: ['page', 'trace'], cause: 'db', way: 'h3', db: 'old' },
  ],
  hints: [
    w(
      'Pick evidence that would look different for each cause. Browser timings alone fit both.',
      'Aisa saboot chuno jo har wajah mein alag dikhe. Sirf browser timings dono par fit hote hain.',
    ),
    w(
      'In one TCP stream, everything behind a lost packet has to wait for it.',
      'Ek TCP stream mein khoye packet ke peeche sab ko rukna padta hai.',
    ),
  ],
  twistHints: [
    w(
      'Repeated packets are normal this time. Look inside the server: who is it waiting for?',
      'Is baar dobara bheje packets normal hain. Server ke andar dekho: woh kiska intezaar kar raha hai?',
    ),
  ],
  why: {
    ask: w(
      'Why did one lost packet delay files it had nothing to do with?',
      'Ek khoye packet ne un files ko kyun roka jinse uska koi lena-dena nahi?',
    ),
    right: 1,
    options: [
      [
        w('The Wi-Fi switched off for a moment', 'Wi-Fi ek pal ke liye band hua'),
        w(
          'The later packets did arrive. They were held back.',
          'Baad ke packets aa gaye the. Unhe roka gaya.',
        ),
      ],
      [
        w(
          'TCP delivers one ordered stream and does not know about files',
          'TCP ek hi order wali stream deta hai, use files ka pata nahi',
        ),
        w(
          'HTTP/3 has a separate order for each stream, so only one file waits.',
          'HTTP/3 mein har stream ka apna order hai, toh sirf ek file rukti hai.',
        ),
      ],
      [
        w('The server sends files one after another', 'Server files ek ke baad ek bhejta hai'),
        w(
          'It mixes them. That is why they all stopped together.',
          'Woh mila kar bhejta hai. Isiliye sab ek saath ruki.',
        ),
      ],
    ],
  },
  lesson: w(
    'Same symptom, different cause. Choose the measurement that separates two explanations before you change anything.',
    'Lakshan ek, wajah alag. Kuch badalne se pehle woh naap lo jo do wajahon ko alag kare.',
  ),
})

/* 2 · Let 5% find the bug */
const canary = level({
  id: 'OPS-01',
  story: w(
    'You promised that 99.9% of bookings work. That allows 1,000 failures a month. 700 are used up, and a new version is waiting. The last one went to everyone at once and failed 2% of bookings.',
    'Tumne vaada kiya hai ki 99.9% bookings chalengi. Yaani mahine mein 1,000 failures tak. 700 ho chuke, aur naya version taiyaar hai. Pichla sab par ek saath gaya tha aur 2% bookings fail hui.',
  ),
  goal: w(
    'This version has the same kind of bug, but you do not know that. Set up the release so that it is taken back with at most 50 failures. A healthy version must still reach everyone within 40 minutes. There are 5,000 bookings a minute.',
    'Is version mein bhi waisa bug hai, par tumhe pata nahi. Release aise set karo ki 50 failures tak mein wapas ho jaaye. Theek version 40 minutes mein sab tak pahunchna chahiye. Har minute 5,000 bookings hain.',
  ),
  twist: w(
    'The next version is fine for eight minutes. Then memory runs full and 6% of its bookings fail. Same limits.',
    'Agla version aath minute theek chalta hai. Phir memory bhar jaati hai aur uski 6% bookings fail hoti hain. Limits wahi.',
  ),
  controls: {
    first: number(w('First group', 'Pehla group'), [1, 100, 1], 100, { unit: '%' }),
    wait: number(
      w(
        'Minutes before the next step (then 25%, then everyone)',
        'Agle step se pehle minutes (phir 25%, phir sab)',
      ),
      [1, 30, 1],
      1,
    ),
    alarm: number(
      w('Go back when this share fails', 'Itna hissa fail ho toh wapas'),
      [0, 5, 0.5],
      5,
      {
        unit: '%',
        help: w(
          'Even a healthy version fails 0.1% of the time. The alarm needs 100 bookings a minute to judge, and it sees them one minute late.',
          'Theek version bhi 0.1% fail hota hai. Alarm ko faisle ke liye har minute 100 bookings chahiye, aur use ek minute late dikhta hai.',
        ),
      },
    ),
  },
  run({ first, wait, alarm }, twist) {
    const healthy = 0.1
    const stages = first >= 25 ? [first, 100] : [first, 25, 100]
    const total = (stages.length - 1) * wait
    const sim = (bad: boolean) => {
      const out: { t: number; share: number; failed: number; rate: number; back: boolean }[] = []
      let failed = 0
      let before = 0
      for (let t = 0; t < 40; t++) {
        const share = stages[Math.min(stages.length - 1, Math.floor(t / wait))] ?? 100
        const rate = !bad ? healthy : twist ? (t < 8 ? healthy : 6) : 2
        const seen = (5000 * share) / 100
        failed += (seen * rate) / 100
        // Monitoring is one minute behind: the bad minute is over when the alarm rings.
        const back = before >= alarm && seen >= 100
        before = rate
        out.push({ t, share, failed: Math.round(failed), rate, back })
        if (back) break
      }
      return out
    }
    const run = sim(true)
    const good = sim(false)
    const falseAlarm = good.some((g) => g.back)
    const end = run.at(-1)
    const lost = end?.failed ?? 0
    const points = run.map((r) => r.failed)
    return {
      frames: run.map((r) => ({
        say: r.back
          ? w(
              `Minute ${r.t}: ${r.rate}% fail. The old version is back.`,
              `Minute ${r.t}: ${r.rate}% fail. Purana version wapas.`,
            )
          : w(
              `Minute ${r.t}: ${r.share}% use the new version. ${r.failed} failures so far.`,
              `Minute ${r.t}: ${r.share}% naye version par. Ab tak ${r.failed} failures.`,
            ),
        boards: [
          graph(
            [
              node('fans', 10, 50, w('Bookings', 'Bookings'), { size: 2 }),
              node('old', 60, 22, w('Old version', 'Purana version'), {
                value: `${r.back ? 100 : 100 - r.share}%`,
                tone: r.back || r.share < 100 ? 'good' : 'off',
                size: 2,
              }),
              node('new', 60, 78, w('New version', 'Naya version'), {
                value: `${r.back ? 0 : r.share}%`,
                tone: r.back ? 'off' : r.rate > 1 ? 'bad' : 'info',
                size: 2,
              }),
            ],
            [
              edge('fans', 'old', { flow: r.back || r.share < 100 }),
              edge('fans', 'new', { flow: !r.back, tone: r.rate > 1 ? 'bad' : 'idle' }),
            ],
          ),
          chart(
            w('Failed bookings', 'Fail hui bookings'),
            r.t,
            [{ name: w('Failures so far', 'Ab tak failures'), points }],
            { name: w('Your limit', 'Tumhari limit'), value: 50 },
          ),
        ],
      })),
      checks: [
        {
          label: w('The bad version is taken back', 'Kharab version wapas hua'),
          ok: !!end?.back,
          got: end?.back ? w(`minute ${end.t}`, `minute ${end.t}`) : w('never', 'kabhi nahi'),
          at: run.length - 1,
        },
        {
          label: w('At most 50 failed bookings', '50 tak fail bookings'),
          ok: lost <= 50,
          got: `${lost}`,
          at: Math.max(
            0,
            points.findIndex((p) => p > 50),
          ),
        },
        {
          label: w(
            'A healthy version reaches everyone in 40 minutes',
            'Theek version 40 minutes mein sab tak',
          ),
          ok: !falseAlarm && total <= 40,
          got: falseAlarm
            ? w('stopped by a false alarm', 'jhoothe alarm ne roka')
            : w(`${total} minutes`, `${total} minutes`),
          at: 0,
        },
      ],
    }
  },
  solution: [
    { first: 5, wait: 5, alarm: 1 },
    { first: 5, wait: 10, alarm: 1 },
  ],
  hints: [
    w(
      '2% of 5,000 bookings is 100 failures every minute. What if only a few bookings use the new version?',
      '5,000 ka 2% yaani har minute 100 failures. Agar naye version par thodi hi bookings ho toh?',
    ),
    w(
      'The alarm must sit between healthy (0.1%) and broken (2%).',
      'Alarm theek (0.1%) aur kharab (2%) ke beech hona chahiye.',
    ),
  ],
  twistHints: [
    w(
      'For eight minutes there is nothing to see. How large should the group be when minute 8 comes?',
      'Aath minute tak kuch nahi dikhega. Minute 8 par group kitna bada hona chahiye?',
    ),
  ],
  why: {
    ask: w(
      '300 failures are left this month. What is that number for?',
      'Is mahine 300 failures bache hain. Ye number kis kaam ka hai?',
    ),
    right: 0,
    options: [
      [
        w(
          'It tells you how much risk you can still take',
          'Batata hai abhi kitna risk le sakte ho',
        ),
        w(
          'Budget left: release. Budget gone: fix reliability first.',
          'Budget bacha: release karo. Khatam: pehle reliability theek karo.',
        ),
      ],
      [
        w('It is a target to reach', 'Ye target hai jo poora karna hai'),
        w('Nobody wins by failing 300 more fans.', '300 aur fans ko fail karke koi nahi jeetta.'),
      ],
      [
        w('It proves the system is broken', 'Sabit karta hai ki system kharab hai'),
        w(
          '99.9% allows some failures. Zero would mean never changing anything.',
          '99.9% mein kuch failures chalte hain. Zero matlab kabhi kuch badlo hi mat.',
        ),
      ],
    ],
  },
  lesson: w(
    'Release to a few, long enough for slow problems to show, with an alarm that goes back by itself. Speed comes from small steps you trust.',
    'Pehle thode logon par release karo, itni der ki dheere aane wali problem dikhe, aur alarm khud wapas le jaaye. Speed chhote bharose wale steps se aati hai.',
  ),
})

/* 3 · One cook, many orders */
const cpu = level({
  id: 'OS-01',
  story: w(
    'One processor does everything. A video report that needs 24 ticks arrived first, and now every small booking request waits behind it.',
    'Ek hi processor sab karta hai. 24 tick wali video report pehle aa gayi, aur ab har chhoti booking request uske peeche khadi hai.',
  ),
  goal: w(
    'Eight bookings of 2 ticks each arrive while the report runs. On average a booking should be done within 12 ticks of arriving. Everything must be finished by tick 46.',
    'Report ke dauraan 2-2 tick ki aath bookings aati hain. Average booking aane ke 12 tick ke andar poori ho. Sab kuch tick 46 tak khatam ho.',
  ),
  twist: w(
    'Bookings no longer stop: one arrives every 3 ticks for a long time. The report still has to be ready by tick 60, and the bookings done by then must average 16 ticks or less.',
    'Ab bookings rukti nahi: bahut der tak har 3 tick mein ek aati hai. Report phir bhi tick 60 tak chahiye, aur tab tak poori hui bookings ka average 16 tick ya kam ho.',
  ),
  controls: {
    rule: choice(w('Who runs next?', 'Agla kaun chalega?'), 'fifo', [
      ['fifo', w('Whoever came first, until done', 'Jo pehle aaya, poora hone tak')],
      ['short', w('Whoever has the least work left', 'Jiska sabse kam kaam bacha hai')],
      [
        'turns',
        w('Take turns', 'Baari-baari'),
        w(
          'Each runs for one slice, then goes to the back.',
          'Har koi ek slice chalta hai, phir line ke peeche.',
        ),
      ],
      [
        'share',
        w('Reserve a share for the report', 'Report ke liye hissa pakka'),
        w(
          'Every second slice belongs to the report, the rest to bookings.',
          'Har doosri slice report ki, baaki bookings ki.',
        ),
      ],
    ]),
    slice: number(w('Slice length in ticks', 'Slice kitne tick ki'), [1, 8, 1], 1, {
      help: w(
        'Changing to another job costs half a tick.',
        'Doosre kaam par jaane mein aadha tick lagta hai.',
      ),
    }),
  },
  run({ rule, slice }, twist) {
    type Job = { id: string; at: number; left: number; end: number }
    const jobs: Job[] = [
      { id: 'R', at: 0, left: 24, end: -1 },
      ...Array.from({ length: twist ? 36 : 8 }, (_, i) => ({
        id: `B${i + 1}`,
        at: 1 + i * (twist ? 3 : 2),
        left: 2,
        end: -1,
      })),
    ]
    const stop = twist ? 60 : 90
    const strip: { id: string; from: number; to: number }[] = []
    const line: Job[] = []
    let next = 0
    let now = 0
    let last = ''
    let turn = 0
    const arrive = () => {
      while ((jobs[next]?.at ?? Number.POSITIVE_INFINITY) <= now) {
        const j = jobs[next++]
        if (j) line.push(j)
      }
    }
    while (now < stop) {
      arrive()
      if (!line.length) {
        if (next >= jobs.length) break
        now = jobs[next]?.at ?? stop
        continue
      }
      let at = 0
      if (rule === 'short')
        at = line.reduce((best, j, i) => (j.left < (line[best]?.left ?? 0) ? i : best), 0)
      if (rule === 'share') {
        const mine =
          turn % 2 === 0 ? line.findIndex((j) => j.id === 'R') : line.findIndex((j) => j.id !== 'R')
        at = Math.max(0, mine)
        turn++
      }
      const job = line.splice(at, 1)[0]
      if (!job) break
      if (last && last !== job.id) now += 0.5
      last = job.id
      const long = Math.min(job.left, rule === 'fifo' ? job.left : rule === 'short' ? 1 : slice)
      const prev = strip.at(-1)
      if (prev && prev.id === job.id && prev.to === now) prev.to += long
      else strip.push({ id: job.id, from: now, to: now + long })
      now += long
      job.left -= long
      arrive()
      if (job.left > 0)
        (rule === 'turns' || rule === 'share') && job.id !== 'R' && rule === 'share'
          ? line.unshift(job)
          : line.push(job)
      else job.end = now
    }
    const done = jobs.filter((j) => j.id !== 'R' && j.end >= 0 && j.end <= stop)
    const average = done.length ? done.reduce((s, j) => s + j.end - j.at, 0) / done.length : 99
    const report = jobs[0]?.end ?? -1
    const all = jobs.every((j) => j.end >= 0) ? Math.max(...jobs.map((j) => j.end)) : -1
    const every = Math.ceil(strip.length / 40)
    const frames: Frame[] = []
    for (let i = 0; i < strip.length; i += every) {
      const shown = strip.slice(0, i + every)
      const s = shown.at(-1)
      const t = s?.to ?? 0
      const waiting = jobs.filter(
        (j) => j.id !== 'R' && j.at <= t && (j.end < 0 || j.end > t),
      ).length
      frames.push({
        say: w(
          `Tick ${t}: ${s?.id === 'R' ? 'the report' : `booking ${s?.id}`} ran. ${waiting} bookings are waiting.`,
          `Tick ${t}: ${s?.id === 'R' ? 'report' : `booking ${s?.id}`} chali. ${waiting} bookings ruki hain.`,
        ),
        boards: [
          lanes([
            {
              name: 'Processor',
              cells: shown
                .slice(-14)
                .map((x) => cell(`${x.id} · ${x.to - x.from}`, x.id === 'R' ? 'info' : 'good')),
              note: w('newest last', 'naya aakhir mein'),
            },
            {
              name: w('Waiting', 'Ruke hue'),
              cells: jobs
                .filter((j) => j.at <= t && (j.end < 0 || j.end > t))
                .slice(0, 14)
                .map((j) => cell(j.id, j.id === 'R' ? 'info' : 'warn')),
            },
          ]),
          table(
            ['', w('So far', 'Ab tak')],
            [
              {
                cells: [
                  w('Bookings done', 'Bookings poori'),
                  done.filter((j) => j.end <= t).length,
                ],
              },
              {
                cells: [
                  w('Report', 'Report'),
                  report >= 0 && report <= t
                    ? w(`ready at ${report}`, `${report} par taiyaar`)
                    : w('not ready', 'taiyaar nahi'),
                ],
                tone: report >= 0 && report <= t ? 'good' : 'idle',
              },
            ],
          ),
        ],
      })
    }
    const end = frames.length - 1
    return {
      frames,
      checks: [
        {
          label: twist
            ? w('Bookings take 16 ticks or less on average', 'Booking average 16 tick ya kam')
            : w('Bookings take 12 ticks or less on average', 'Booking average 12 tick ya kam'),
          ok: average <= (twist ? 16 : 12),
          got: average.toFixed(1),
          at: end,
        },
        twist
          ? {
              label: w('The report is ready by tick 60', 'Report tick 60 tak taiyaar'),
              ok: report >= 0 && report <= 60,
              got: report < 0 ? w('not ready', 'taiyaar nahi') : `${report}`,
              at: end,
            }
          : {
              label: w('Everything is finished by tick 46', 'Sab kuch tick 46 tak khatam'),
              ok: all >= 0 && all <= 46,
              got: `${all}`,
              at: end,
            },
      ],
    }
  },
  solution: [{ rule: 'short' }, { rule: 'share', slice: 2 }],
  hints: [
    w(
      'The first booking needs 2 ticks and waits for 24. Who should go first?',
      'Pehli booking ko 2 tick chahiye aur 24 rukti hai. Pehle kaun jaaye?',
    ),
    w(
      'Taking turns works too, but every change of job costs time. Very short slices waste a lot of it.',
      'Baari-baari bhi chalta hai, par har badlav mein time lagta hai. Bahut chhoti slices bahut time khaati hain.',
    ),
  ],
  twistHints: [
    w(
      'There is always a shorter job than the report now. What gives the report a guaranteed turn?',
      'Ab report se chhota kaam hamesha maujood hai. Report ko pakki baari kaise milegi?',
    ),
  ],
  why: {
    ask: w(
      'Shortest first is great on average. What is its danger?',
      '“Sabse chhota pehle” average mein badhiya hai. Khatra kya hai?',
    ),
    right: 2,
    options: [
      [w('It uses more memory', 'Zyada memory leta hai'), w('Hardly.', 'Na ke barabar.')],
      [
        w('It is unfair to short jobs', 'Chhote kaamon ke saath naainsaafi'),
        w('Short jobs love it.', 'Chhote kaam toh khush hain.'),
      ],
      [
        w('A long job may never run', 'Lamba kaam shayad kabhi na chale'),
        w(
          'That is starvation. A guaranteed share prevents it.',
          'Ise starvation kehte hain. Pakka hissa ise rokta hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'An average can look good while one job waits forever. Look at the longest wait too, and give important work a guaranteed share.',
    'Average achha dikh sakta hai jab ek kaam hamesha ruka ho. Sabse lamba intezaar bhi dekho, aur zaroori kaam ko pakka hissa do.',
  ),
})

export default [wire, canary, cpu]
