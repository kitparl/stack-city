import { cell, chart, edge, graph, lanes, node, table } from '../boards'
import { assign, choice, type Frame, level, number, order, type Text, toggle, w } from '../model'

/* 1 · Three modules out of one */
const jobs = {
  hold: 'holdSeat',
  confirm: 'confirmSeat',
  price: 'priceTicket',
  charge: 'chargeCard',
  refund: 'refundCard',
  ticket: 'sendTicket',
  remind: 'sendReminder',
  fraud: 'checkFraud',
} as const
type Job = keyof typeof jobs
const modules = { booking: 'Booking', payments: 'Payments', messages: 'Messages' } as const
type Module = keyof typeof modules
const untangle = level({
  id: 'ARC-01',
  story: w(
    'All the code sits in one Booking module. A change to reminders needs a full booking test, and three people edit the same file every day.',
    'Saara code ek hi Booking module mein hai. Reminder badalne par poori booking test karni padti hai, aur teen log roz ek hi file edit karte hain.',
  ),
  goal: w(
    'Split it so that code that talks a lot stays together. No module holds more than 4 functions, and modules never call each other in a circle.',
    'Aise baanto ki jo code aapas mein zyada baat karta hai woh saath rahe. Ek module mein 4 se zyada functions nahi, aur modules ek doosre ko gol chakkar mein call na karein.',
  ),
  twist: w(
    'A fraud check arrives, and prices are now worked out at the moment of payment. The calls have moved, so the old borders may be wrong.',
    'Fraud check aa gaya hai, aur price ab payment ke waqt nikalta hai. Calls badal gayi hain, toh purani boundaries galat ho sakti hain.',
  ),
  controls: {
    home: assign(
      w('Put each function in a module', 'Har function ko ek module mein rakho'),
      [
        ['hold', jobs.hold],
        ['confirm', jobs.confirm],
        ['price', jobs.price],
        ['charge', jobs.charge],
        ['refund', jobs.refund],
        ['ticket', jobs.ticket],
        ['remind', jobs.remind],
        ['fraud', jobs.fraud, undefined, 'twist'],
      ],
      [
        ['booking', modules.booking],
        ['payments', modules.payments],
        ['messages', modules.messages],
      ],
      'booking',
    ),
  },
  run({ home }, twist) {
    const calls: [Job, Job, number][] = [
      ['hold', 'confirm', 9],
      ['confirm', 'charge', 2],
      ['confirm', 'ticket', 2],
      ['charge', 'refund', 7],
      ['ticket', 'remind', 6],
      ['refund', 'remind', 1],
      ...(twist
        ? ([
            ['hold', 'price', 2],
            ['charge', 'price', 8],
            ['charge', 'fraud', 8],
            ['hold', 'fraud', 1],
          ] as [Job, Job, number][])
        : ([['hold', 'price', 5]] as [Job, Job, number][])),
    ]
    const keys = Object.keys(modules) as Module[]
    const across = calls.filter(([a, b]) => home[a] !== home[b])
    const total = across.reduce((sum, c) => sum + c[2], 0)
    const limit = twist ? 8 : 5
    const between = new Map<string, number>()
    for (const [a, b, n] of across) {
      const key = `${home[a]}>${home[b]}`
      between.set(key, (between.get(key) ?? 0) + n)
    }
    const has = (a: Module, b: Module) => between.has(`${a}>${b}`)
    const loop =
      keys.some((a) => keys.some((b) => a < b && has(a, b) && has(b, a))) ||
      (has('booking', 'payments') && has('payments', 'messages') && has('messages', 'booking')) ||
      (has('booking', 'messages') && has('messages', 'payments') && has('payments', 'booking'))
    const inside = (m: Module) => (Object.keys(home) as Job[]).filter((j) => home[j] === m)
    const biggest = Math.max(...keys.map((m) => inside(m).length))
    const spots = { booking: [18, 28], payments: [80, 28], messages: [50, 78] } as const
    const map = graph(
      keys.map((m) =>
        node(m, spots[m][0], spots[m][1], modules[m], {
          size: Math.min(4, Math.max(1, inside(m).length)),
          tone: inside(m).length > 4 ? 'bad' : 'info',
          value: w(`${inside(m).length} functions`, `${inside(m).length} functions`),
        }),
      ),
      [...between].map(([key, n]) => {
        const [a = '', b = ''] = key.split('>')
        return edge(a, b, { flow: true, label: `${n}`, tone: n > 4 ? 'bad' : 'idle' })
      }),
      w('Calls that cross a border', 'Border paar karne wali calls'),
    )
    const list = lanes(
      keys.map((m) => ({ name: modules[m], cells: inside(m).map((j) => cell(jobs[j])) })),
    )
    const chatty = [...across].sort((a, b) => b[2] - a[2])[0]
    const frames: Frame[] = [
      {
        say: w('Three modules, and what each one holds.', 'Teen modules, aur kis mein kya hai.'),
        boards: [map, list],
      },
      {
        say: chatty
          ? w(
              `The busiest call across a border: ${jobs[chatty[0]]} → ${jobs[chatty[1]]}, ${chatty[2]} times per booking.`,
              `Border paar sabse zyada call: ${jobs[chatty[0]]} → ${jobs[chatty[1]]}, har booking par ${chatty[2]} baar.`,
            )
          : w('No call crosses a border.', 'Koi call border paar nahi karti.'),
        boards: [
          map,
          table(
            [w('Caller', 'Kaun'), w('Calls', 'Kise'), w('Per booking', 'Har booking par')],
            [...calls]
              .sort((a, b) => b[2] - a[2])
              .map(([a, b, n]) => ({
                cells: [jobs[a], jobs[b], n],
                tone: home[a] === home[b] ? ('good' as const) : ('warn' as const),
              })),
          ),
        ],
      },
    ]
    return {
      frames,
      checks: [
        {
          label: w(
            `At most ${limit} calls cross a border`,
            `Border paar zyada se zyada ${limit} calls`,
          ),
          ok: total <= limit,
          got: `${total}`,
          at: 1,
        },
        {
          label: w(
            'No module holds more than 4 functions',
            'Kisi module mein 4 se zyada functions nahi',
          ),
          ok: biggest <= 4,
          got: `${biggest}`,
          at: 0,
        },
        {
          label: w('Modules do not call in a circle', 'Modules gol chakkar mein call nahi karte'),
          ok: !loop,
          at: 0,
        },
      ],
    }
  },
  solution: [
    {
      home: {
        hold: 'booking',
        confirm: 'booking',
        price: 'booking',
        charge: 'payments',
        refund: 'payments',
        ticket: 'messages',
        remind: 'messages',
      },
    },
    {
      home: {
        hold: 'booking',
        confirm: 'booking',
        price: 'payments',
        charge: 'payments',
        refund: 'payments',
        ticket: 'messages',
        remind: 'messages',
        fraud: 'payments',
      },
    },
  ],
  hints: [
    w(
      'Run it and open the call table. Start with the biggest number and keep that pair together.',
      'Chalao aur call table dekho. Sabse bade number wali jodi ko saath rakho.',
    ),
    w(
      'A name can mislead. Follow the calls, not the words.',
      'Naam dhokha de sakta hai. Calls dekho, shabd nahi.',
    ),
  ],
  twistHints: [
    w('Who calls priceTicket most now?', 'priceTicket ko ab sabse zyada kaun call karta hai?'),
  ],
  why: {
    ask: w('Why did priceTicket move?', 'priceTicket kyun hata?'),
    right: 2,
    options: [
      [
        w('Payments had fewer functions', 'Payments mein functions kam the'),
        w(
          'Even sizes are nice, but they do not reduce the talk between modules.',
          'Barabar size achha hai, par usse modules ki baat-cheet kam nahi hoti.',
        ),
      ],
      [
        w('Price sounds like payment', 'Price sunne mein payment jaisa hai'),
        w(
          'It sounded that way before too, when it belonged with holding a seat.',
          'Pehle bhi waisa hi lagta tha, jab uski jagah seat hold ke saath thi.',
        ),
      ],
      [
        w('Its busiest caller changed', 'Use sabse zyada bulane wala badal gaya'),
        w(
          'Code belongs near the code that changes and talks with it.',
          'Code wahin rehna chahiye jahan uske saath badalne aur baat karne wala code hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'High cohesion inside, low coupling across. Borders follow how the work flows today, so check them again when the work changes.',
    'Andar high cohesion, beech mein low coupling. Boundary aaj ke kaam ke hisaab se banti hai. Kaam badle toh boundary phir dekho.',
  ),
})

/* 2 · One slow neighbour */
const isolate = level({
  id: 'ARC-02',
  story: w(
    'The booking page also shows “fans like you” suggestions. At tick 5 the suggestion service hangs. It never fails, it just never answers. Ten ticks later nobody can book.',
    'Booking page par “tumhare jaise fans” ke suggestions bhi aate hain. Tick 5 par suggestion service atak gayi. Fail nahi hoti, bas jawab nahi deti. Das tick baad koi booking nahi kar pa raha.',
  ),
  goal: w(
    'Keep at least 95% of bookings working while suggestions hang. The site has 20 workers and 5 fans arrive per tick.',
    'Suggestions atke rahein tab bhi kam se kam 95% bookings chalni chahiye. Site ke paas 20 workers hain aur har tick 5 fans aate hain.',
  ),
  twist: w(
    'Payments hang too, from tick 8 to 18. You can leave out a suggestion. You cannot invent a payment.',
    'Tick 8 se 18 tak payments bhi atke hain. Suggestion chhod sakte ho. Payment khud se bana nahi sakte.',
  ),
  controls: {
    timeout: number(w('Give up waiting after', 'Itne tick baad wait chhodo'), [1, 20, 1], 20, {
      unit: 'ticks',
    }),
    breaker: toggle(w('Circuit breaker', 'Circuit breaker'), {
      help: w(
        'After 3 failures in a row, skip the call and test it again every 5 ticks.',
        'Lagataar 3 fail ke baad call chhod do, har 5 tick mein ek baar phir try karo.',
      ),
    }),
    tips: choice(w('If suggestions do not answer', 'Suggestions jawab na dein toh'), 'error', [
      [
        'error',
        w('Show an error page', 'Error page dikhao'),
        w('The booking stops here.', 'Booking yahin ruk jaati hai.'),
      ],
      [
        'hide',
        w('Leave that box out', 'Woh box hata do'),
        w('Everything else still works.', 'Baaki sab chalta rehta hai.'),
      ],
    ]),
    money: choice(
      w('If payment does not answer', 'Payment jawab na de toh'),
      'error',
      [
        [
          'error',
          w('Show an error page', 'Error page dikhao'),
          w('The fan loses the seat.', 'Fan ki seat chali jaati hai.'),
        ],
        [
          'assume',
          w('Assume it was paid', 'Maan lo ki paisa mil gaya'),
          w('The ticket goes out at once.', 'Ticket turant bhej do.'),
        ],
        [
          'pending',
          w('Hold the seat, confirm later', 'Seat hold karo, baad mein confirm'),
          w('The fan sees “payment pending”.', 'Fan ko “payment pending” dikhta hai.'),
        ],
      ],
      { only: 'twist' },
    ),
  },
  run({ timeout, breaker, tips, money }, twist) {
    const pool = 20
    const busy: number[] = []
    const used: number[] = []
    const good: number[] = []
    let served = 0
    let unpaid = 0
    let firstBad = -1
    const guard = { tips: { fails: 0, retryAt: 0 }, pay: { fails: 0, retryAt: 0 } }
    const ask = (which: 'tips' | 'pay', t: number, hung: boolean) => {
      const g = guard[which]
      if (breaker && g.fails >= 3 && t < g.retryAt) return { wait: 0, ok: false }
      if (!hung) {
        g.fails = 0
        return { wait: 0, ok: true }
      }
      g.fails++
      g.retryAt = t + 5
      return { wait: timeout, ok: false }
    }
    const frames: Frame[] = []
    const story: { say: Text; tipsHung: boolean; payHung: boolean; inUse: number; ok: number }[] =
      []
    for (let t = 0; t < 30; t++) {
      for (let i = busy.length - 1; i >= 0; i--) if ((busy[i] ?? 0) <= t) busy.splice(i, 1)
      const tipsHung = t >= 5
      const payHung = twist && t >= 8 && t < 18
      let ok = 0
      let turned = 0
      for (let k = 0; k < 5; k++) {
        if (busy.length >= pool) {
          turned++
          continue
        }
        const a = ask('tips', t, tipsHung)
        let fine = a.ok || tips === 'hide'
        let wait = a.wait
        if (twist && fine) {
          const b = ask('pay', t, payHung)
          wait += b.wait
          if (!b.ok) {
            if (money === 'error') fine = false
            if (money === 'assume') unpaid++
          }
        }
        busy.push(t + 1 + wait)
        if (fine) ok++
      }
      if (ok < 5 && firstBad < 0) firstBad = t
      served += ok
      used.push(busy.length)
      good.push(ok)
      story.push({
        say: turned
          ? w(
              `Tick ${t}: all 20 workers are stuck waiting. ${turned} fans are turned away.`,
              `Tick ${t}: saare 20 workers wait mein atke hain. ${turned} fans laute.`,
            )
          : w(
              `Tick ${t}: ${ok} of 5 bookings work. ${busy.length} workers busy.`,
              `Tick ${t}: 5 mein se ${ok} bookings chalin. ${busy.length} workers busy.`,
            ),
        tipsHung,
        payHung,
        inUse: busy.length,
        ok,
      })
    }
    for (const [t, s] of story.entries())
      frames.push({
        say: s.say,
        boards: [
          graph(
            [
              node('fans', 12, 50, 'Fans', {
                size: 1,
                value: w(`${s.ok} of 5 served`, `5 mein se ${s.ok}`),
                tone: s.ok === 5 ? 'good' : 'bad',
              }),
              node('site', 46, 50, w('Booking site', 'Booking site'), {
                size: 4,
                value: `${s.inUse} / 20`,
                tone: s.inUse >= pool ? 'bad' : s.inUse > 12 ? 'warn' : 'info',
              }),
              node('tips', 84, 22, 'Suggestions', {
                tone: s.tipsHung ? 'bad' : 'good',
                value: s.tipsHung ? w('hanging', 'atka hua') : 'ok',
              }),
              node('pay', 84, 78, 'Payments', {
                tone: s.payHung ? 'bad' : 'good',
                value: s.payHung ? w('hanging', 'atka hua') : 'ok',
              }),
            ],
            [
              edge('fans', 'site', { flow: true }),
              edge('site', 'tips', { flow: !s.tipsHung, dashed: s.tipsHung }),
              edge('site', 'pay', { flow: !s.payHung, dashed: s.payHung }),
            ],
          ),
          chart(
            w('Workers in use', 'Busy workers'),
            t,
            [{ name: w('Busy workers', 'Busy workers'), points: used }],
            { name: w('All workers', 'Kul workers'), value: pool },
          ),
        ],
      })
    const share = Math.floor((served / 150) * 100)
    return {
      frames,
      checks: [
        {
          label: w('95% of bookings work', '95% bookings chalti hain'),
          ok: share >= 95,
          got: `${share}%`,
          at: Math.max(0, firstBad),
        },
        {
          label: w('Workers never run out', 'Workers kabhi khatam nahi hote'),
          ok: Math.max(...used) < pool,
          got: `${Math.max(...used)} / 20`,
          at: Math.max(
            0,
            used.findIndex((u) => u >= pool),
          ),
        },
        ...(twist
          ? [
              {
                label: w('No ticket goes out unpaid', 'Bina paise ke koi ticket nahi jaati'),
                ok: unpaid === 0,
                got: `${unpaid}`,
                at: 8,
              },
            ]
          : []),
      ],
    }
  },
  solution: [
    { timeout: 2, breaker: false, tips: 'hide' },
    { timeout: 2, breaker: true, tips: 'hide', money: 'pending' },
  ],
  hints: [
    w(
      'Busy workers ≈ arrivals × time each one is held. With 5 per tick and a wait of 20, how many do you need?',
      'Busy workers ≈ aane wale × har ek kitni der atka. Har tick 5 aayein aur wait 20 ho, toh kitne chahiye?',
    ),
    w(
      'A short wait frees the worker. You still have to say what the fan sees.',
      'Chhota wait worker ko free karta hai. Fan ko kya dikhe, ye bhi batana padega.',
    ),
  ],
  twistHints: [
    w(
      'Two waits now add up for every fan. Stop asking a service that keeps hanging.',
      'Ab har fan ke liye do wait judte hain. Jo service atki hui hai, use baar-baar mat poocho.',
    ),
  ],
  why: {
    ask: w(
      'Suggestions were not important. How did they stop all bookings?',
      'Suggestions zaroori nahi the. Phir saari bookings kaise rukin?',
    ),
    right: 1,
    options: [
      [
        w('They used up the database', 'Unhone database bhar diya'),
        w('The database was idle. The workers were not.', 'Database khaali tha. Workers nahi the.'),
      ],
      [
        w('Waiting calls held every worker', 'Wait karti calls ne har worker pakad liya'),
        w(
          'A worker that waits cannot serve anyone, even for work that is healthy.',
          'Wait karta worker kisi ka kaam nahi kar sakta, chahe woh kaam theek ho.',
        ),
      ],
      [
        w('Their errors spread', 'Unke errors phail gaye'),
        w(
          'There were no errors. A clean failure would have been kinder.',
          'Error aaye hi nahi. Seedha fail ho jaata toh behtar tha.',
        ),
      ],
    ],
  },
  lesson: w(
    'A slow dependency is worse than a dead one. Bound every wait, decide what each feature does without its helper, and stop calling what keeps failing. For money, “pending” is honest and “assumed” is not.',
    'Slow service, band service se buri hai. Har wait ki seema rakho, tay karo ki helper ke bina feature kya karega, aur jo fail ho raha hai use call mat karo. Paise ke liye “pending” sach hai, “maan liya” nahi.',
  ),
})

/* 3 · To split or not to split */
const split = level({
  id: 'ARC-03',
  story: w(
    'A team of five copied a big company and split the ticket site into four services. Bills went up, pages got slower, and one small change now needs three deploys.',
    'Paanch logon ki team ne badi company ko dekhkar ticket site ko chaar services mein baant diya. Bill badh gaya, pages slow ho gaye, aur chhote badlav ke liye teen deploy lagte hain.',
  ),
  goal: w(
    'Meet the page time and the monthly cost for the traffic you have today.',
    'Aaj ke traffic ke liye page time aur monthly cost dono poore karo.',
  ),
  twist: w(
    'Search now gets twenty times the traffic, from fans who only browse. Bookings stayed the same.',
    'Search par ab bees guna traffic hai, un fans se jo sirf dekhte hain. Bookings utni hi hain.',
  ),
  controls: {
    place: assign(
      w('Where does each part run?', 'Har hissa kahan chale?'),
      [
        ['search', 'Search'],
        ['booking', 'Booking'],
        ['payments', 'Payments'],
        ['messages', 'Messages'],
      ],
      [
        ['own', w('Its own service', 'Apni alag service')],
        ['shared', w('Inside the shared app', 'Shared app ke andar')],
      ],
      'own',
    ),
  },
  run({ place }, twist) {
    const loads = { search: twist ? 200 : 10, booking: 10, payments: 5, messages: 5 }
    type Part = keyof typeof loads
    const parts = Object.keys(loads) as Part[]
    const shared = parts.filter((p) => place[p] === 'shared')
    const sharedLoad = shared.reduce((sum, p) => sum + loads[p], 0)
    // One copy handles 20 units. Two copies at least, so one can fail.
    const copies = (load: number) => Math.max(2, Math.ceil(load / 20))
    const appCost = shared.length ? copies(sharedLoad) * 4 : 0
    const own = parts
      .filter((p) => place[p] === 'own')
      .map((p) => ({ part: p, copies: copies(loads[p]), cost: copies(loads[p]) * 2 + 3 }))
    const cost = appCost + own.reduce((sum, o) => sum + o.cost, 0)
    // A booking walks search → booking → payments → messages.
    const hops = parts
      .slice(1)
      .filter((p, i) => place[p] === 'own' || place[parts[i] as Part] === 'own').length
    const time = 40 + hops * 15
    const budget = twist ? 34 : 10
    const names = {
      search: 'Search',
      booking: 'Booking',
      payments: 'Payments',
      messages: 'Messages',
    }
    const frames: Frame[] = [
      {
        say: w(
          `One booking crosses the network ${hops} time${hops === 1 ? '' : 's'}: ${time} ms.`,
          `Ek booking ${hops} baar network paar karti hai: ${time} ms.`,
        ),
        boards: [
          graph(
            parts.map((p, i) =>
              node(p, 12 + i * 25, place[p] === 'own' ? 28 : 72, names[p], {
                value:
                  place[p] === 'own'
                    ? w('own service', 'alag service')
                    : w('shared app', 'shared app'),
                tone: place[p] === 'own' ? 'warn' : 'good',
                size: loads[p] > 100 ? 4 : 2,
              }),
            ),
            parts.slice(1).map((p, i) => {
              const from = parts[i] as Part
              const net = place[p] === 'own' || place[from] === 'own'
              return edge(from, p, {
                flow: true,
                ...(net && { label: '+15 ms', tone: 'warn' as const }),
              })
            }),
          ),
        ],
      },
      {
        say: w(`The bill comes to ${cost} credits a month.`, `Mahine ka bill ${cost} credits.`),
        boards: [
          table(
            [
              w('Runs as', 'Kaise chalta hai'),
              w('Traffic', 'Traffic'),
              w('Copies', 'Copies'),
              w('Cost', 'Kharcha'),
            ],
            [
              ...(shared.length
                ? [
                    {
                      cells: [
                        w(
                          `Shared app: ${shared.map((p) => names[p]).join(', ')}`,
                          `Shared app: ${shared.map((p) => names[p]).join(', ')}`,
                        ),
                        sharedLoad,
                        copies(sharedLoad),
                        appCost,
                      ],
                      tone: 'info' as const,
                    },
                  ]
                : []),
              ...own.map((o) => ({
                cells: [
                  names[o.part],
                  loads[o.part],
                  o.copies,
                  w(`${o.cost} (3 to operate)`, `${o.cost} (3 chalane ka)`),
                ],
                tone: 'warn' as const,
              })),
            ],
          ),
        ],
      },
    ]
    return {
      frames,
      checks: [
        {
          label: w('A booking takes 60 ms or less', 'Booking 60 ms ya kam mein'),
          ok: time <= 60,
          got: `${time} ms`,
          at: 0,
        },
        {
          label: w(`Costs at most ${budget} credits`, `Kharcha zyada se zyada ${budget} credits`),
          ok: cost <= budget,
          got: `${cost}`,
          at: 1,
        },
      ],
    }
  },
  solution: [
    { place: { search: 'shared', booking: 'shared', payments: 'shared', messages: 'shared' } },
    { place: { search: 'own', booking: 'shared', payments: 'shared', messages: 'shared' } },
  ],
  hints: [
    w(
      'Every service has a fixed cost before it does any work: two copies and someone to look after it.',
      'Har service ka kaam shuru hone se pehle bhi kharcha hai: do copies aur dekhbhaal.',
    ),
    w(
      'Count the times one booking crosses the network.',
      'Gino ek booking kitni baar network paar karti hai.',
    ),
  ],
  twistHints: [
    w(
      'The shared app grows as one piece. Which part forces the rest to grow with it?',
      'Shared app ek saath badhta hai. Kaunsa hissa baaki sabko saath badhne par majboor karta hai?',
    ),
  ],
  why: {
    ask: w('What made Search worth splitting out?', 'Search ko alag karna kab sahi hua?'),
    right: 0,
    options: [
      [
        w('It needed to grow very differently', 'Use bilkul alag tarah badhna tha'),
        w(
          'Its own copies are cheaper than growing the whole app ten times.',
          'Uski apni copies, poore app ko kai guna badhane se sasti hain.',
        ),
      ],
      [
        w('Services are more modern', 'Services zyada modern hain'),
        w(
          'The same four services lost on cost and speed a minute ago.',
          'Wahi chaar services abhi cost aur speed dono par haari thin.',
        ),
      ],
      [
        w('It has less code', 'Usme code kam hai'),
        w(
          'Size alone does not pay for a network hop.',
          'Sirf size se network hop ka kharcha nahi nikalta.',
        ),
      ],
    ],
  },
  lesson: w(
    'Start with one app and clear modules inside it. Split a part out when it has a different need, such as scale, security or its own release pace, and that need is worth more than the extra hop and upkeep.',
    'Ek app se shuru karo jiske andar saaf modules hon. Hissa tab alag karo jab uski zaroorat alag ho, jaise scale, security ya release ki speed, aur woh zaroorat extra hop aur dekhbhaal se badi ho.',
  ),
})

/* 4 · Move house without closing the shop */
type Step = 'read' | 'drop' | 'backfill' | 'create' | 'stop' | 'dual'
const stepNames: Record<Step, ReturnType<typeof w>> = {
  create: w('Create the new table', 'Nayi table banao'),
  dual: w('Write to both tables', 'Dono tables mein likho'),
  backfill: w('Copy the old rows', 'Purani rows copy karo'),
  read: w('Read from the new table', 'Nayi table se padho'),
  stop: w('Stop writing to the old one', 'Purani table mein likhna band'),
  drop: w('Drop the old table', 'Purani table hatao'),
}
const migrate = level({
  id: 'ARC-04',
  story: w(
    'Bookings must move to a new table. Last time the site closed for a night. This time fans keep booking while you work.',
    'Bookings ko nayi table mein le jaana hai. Pichli baar site raat bhar band rahi. Is baar kaam ke dauraan bhi fans booking karte rahenge.',
  ),
  goal: w(
    'Put the six steps in an order where no booking is lost, no read is wrong, and you can still go back when reads move over.',
    'Chhe steps ko aise order mein rakho ki koi booking na khoye, koi read galat na ho, aur reads badalte waqt wapas lautna mumkin rahe.',
  ),
  twist: w(
    'The table is huge, so the copy takes a while. A fan changes seat in the middle of it.',
    'Table bahut badi hai, isliye copy mein samay lagta hai. Beech mein ek fan apni seat badal leta hai.',
  ),
  controls: {
    steps: order(w('Migration plan', 'Migration plan'), [
      ['create', stepNames.create],
      ['backfill', stepNames.backfill],
      ['read', stepNames.read],
      ['dual', stepNames.dual],
      ['drop', stepNames.drop],
      ['stop', stepNames.stop],
    ]),
    rule: choice(
      w('When the copy meets a row that already exists', 'Copy ko pehle se maujood row mile toh'),
      'overwrite',
      [
        [
          'overwrite',
          w('Replace it', 'Badal do'),
          w('The copy always wins.', 'Copy hamesha jeetegi.'),
        ],
        [
          'newer',
          w('Keep the newer one', 'Nayi wali rakho'),
          w('Compare version numbers.', 'Version number dekho.'),
        ],
      ],
      { only: 'twist' },
    ),
  },
  run({ steps, rule }, twist) {
    let old: Map<number, number> | null = new Map([
      [1, 1],
      [2, 1],
      [3, 1],
    ])
    let fresh: Map<number, number> | null = null
    const truth = new Map(old)
    let writes: 'old' | 'both' | 'new' = 'old'
    let reads: 'old' | 'new' = 'old'
    let nextId = 4
    let badRead = -1
    let badWrite = -1
    let noReturn = -1
    const write = (id: number, version: number) => {
      const targets = writes === 'both' ? [old, fresh] : writes === 'new' ? [fresh] : [old]
      if (targets.some((x) => !x)) return false
      for (const x of targets) x?.set(id, version)
      truth.set(id, version)
      return true
    }
    const view = () => {
      const row = (name: Text, map: Map<number, number> | null) => ({
        name,
        cells: map
          ? [...map]
              .sort((a, b) => a[0] - b[0])
              .map(([id, v]) => cell(`#${id} v${v}`, truth.get(id) === v ? 'good' : 'bad'))
          : [cell(w('does not exist', 'hai hi nahi'), 'off')],
      })
      return [
        lanes([
          row(w('Old table', 'Purani table'), old),
          row(w('New table', 'Nayi table'), fresh),
          {
            name: w('Site', 'Site'),
            cells: [
              cell(
                w(`reads ${reads}`, `${reads === 'old' ? 'purani' : 'nayi'} se padhti hai`),
                'info',
              ),
              cell(
                writes === 'both'
                  ? w('writes both', 'dono mein likhti hai')
                  : w(
                      `writes ${writes}`,
                      `${writes === 'old' ? 'purani' : 'nayi'} mein likhti hai`,
                    ),
                'info',
              ),
            ],
          },
        ]),
      ]
    }
    const frames: Frame[] = [
      {
        say: w('Three bookings live in the old table.', 'Purani table mein teen bookings hain.'),
        boards: view(),
      },
    ]
    for (const step of steps) {
      let note: ReturnType<typeof w> | null = null
      if (step === 'create') fresh ??= new Map()
      if (step === 'dual') writes = 'both'
      if (step === 'stop') writes = 'new'
      if (step === 'drop') old = null
      if (step === 'read') {
        reads = 'new'
        if (!old || writes !== 'both') noReturn = frames.length
      }
      if (step === 'backfill') {
        const snapshot = new Map(old ?? [])
        if (twist) write(2, (truth.get(2) ?? 1) + 1)
        for (const [id, v] of snapshot)
          if (fresh && (rule === 'overwrite' || (fresh.get(id) ?? 0) < v)) fresh.set(id, v)
        if (twist)
          note = w(
            'Booking #2 changed seat during the copy.',
            'Copy ke beech booking #2 ki seat badli.',
          )
      }
      const id = nextId++
      const wrote = write(id, 1)
      const table = reads === 'new' ? fresh : old
      const wrong = !table || [...truth].some(([k, v]) => table.get(k) !== v)
      if (!wrote && badWrite < 0) badWrite = frames.length
      if (wrong && badRead < 0) badRead = frames.length
      frames.push({
        say: w(
          `${stepNames[step].en}. ${note ? `${note.en} ` : ''}${wrote ? `Booking #${id} arrives.` : 'A new booking fails: its table is missing.'}${wrong ? ' Fans now see missing or old bookings.' : ''}`,
          `${stepNames[step]['hi-Latn']}. ${note ? `${note['hi-Latn']} ` : ''}${wrote ? `Booking #${id} aayi.` : 'Nayi booking fail hui: table hai hi nahi.'}${wrong ? ' Fans ko bookings gayab ya purani dikh rahi hain.' : ''}`,
        ),
        boards: view(),
      })
    }
    const clean = !old && writes === 'new' && reads === 'new'
    return {
      frames,
      checks: [
        {
          label: w('Every booking is saved', 'Har booking save hoti hai'),
          ok: badWrite < 0,
          at: Math.max(0, badWrite),
        },
        {
          label: w('Fans always see correct bookings', 'Fans ko hamesha sahi bookings dikhti hain'),
          ok: badRead < 0,
          at: Math.max(0, badRead),
        },
        {
          label: w('You can go back when reads move', 'Reads badalne par wapas laut sakte ho'),
          ok: noReturn < 0,
          at: Math.max(0, noReturn),
        },
        {
          label: w('Only the new table is left', 'Sirf nayi table bachi'),
          ok: clean,
          at: frames.length - 1,
        },
      ],
    }
  },
  solution: [
    { steps: ['create', 'dual', 'backfill', 'read', 'stop', 'drop'] },
    { steps: ['create', 'dual', 'backfill', 'read', 'stop', 'drop'], rule: 'newer' },
  ],
  hints: [
    w(
      'Copy first, then write to both: what happens to the booking that arrives between those two steps?',
      'Pehle copy, phir dono mein likhna: in do steps ke beech aayi booking ka kya hoga?',
    ),
    w(
      'Removing things comes last. Anything still in use must exist.',
      'Hatane ka kaam sabse aakhir mein. Jo use ho raha hai woh maujood hona chahiye.',
    ),
  ],
  twistHints: [
    w(
      'The copy carries a row from before the seat change. Which version should win?',
      'Copy ke paas seat badalne se pehle ki row hai. Kaunsa version jeetna chahiye?',
    ),
  ],
  why: {
    ask: w(
      'Why write to both tables before copying?',
      'Copy karne se pehle dono tables mein likhna kyun?',
    ),
    right: 0,
    options: [
      [
        w(
          'So new bookings are not missed during the copy',
          'Taaki copy ke beech ki bookings na chhootein',
        ),
        w(
          'From that moment on, every new row lands in both places.',
          'Us pal se har nayi row dono jagah pahunchti hai.',
        ),
      ],
      [
        w('To make the copy faster', 'Copy fast karne ke liye'),
        w(
          'It adds writes, so it is a little slower.',
          'Writes badhte hain, thoda slow hi hota hai.',
        ),
      ],
      [
        w('Because the new table needs data to exist', 'Nayi table ko data chahiye hota hai'),
        w(
          'An empty table is fine. Missing rows later are not.',
          'Khaali table chalegi. Baad mein gayab rows nahi.',
        ),
      ],
    ],
  },
  lesson: w(
    'Expand, move, then contract. Each step works with the one before it, so you can stop or go back at any point. In real life also compare both tables before you move the reads.',
    'Pehle badhao, phir move karo, phir ghatao. Har step pichle ke saath chalta hai, isliye kahin bhi ruk ya laut sakte ho. Asli kaam mein reads badalne se pehle dono tables compare bhi karo.',
  ),
})

export default [untangle, isolate, split, migrate]
