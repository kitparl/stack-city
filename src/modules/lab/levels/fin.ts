import { cell, chart, edge, graph, lanes, node, table, type Tone } from '../boards'
import { assign, choice, type Frame, level, number, toggle, w } from '../model'

/* 1 · Everything at once */
const sale = level({
  id: 'FIN-01',
  story: w(
    'Festival final. 600 seats, 6,000 fans, one opening bell. Last year the site fell over in the first minute, and three fans arrived with the same seat number.',
    'Festival final. 600 seats, 6,000 fans, ek hi ghanti. Pichle saal site pehle minute mein gir gayi thi, aur teen fans ek hi seat number lekar aaye the.',
  ),
  goal: w(
    'Sell all 600 seats by tick 9 without overload. One in three fans buys. Every fan opens the seat map 5 times. A server handles 200 fans per tick, the database 1,000 operations. Budget: 16 coins (server 4, cache 4).',
    '600 seats tick 9 tak becho, bina overload ke. Teen mein se ek fan kharidta hai. Har fan seat map 5 baar kholta hai. Ek server har tick 200 fans sambhalta hai, database 1,000 operations. Budget: 16 coins (server 4, cache 4).',
  ),
  twist: w(
    'Three ticks in, the payment partner becomes four times slower. Answers get lost, and nervous fans press “Pay” again.',
    'Teen tick baad payment partner chaar guna slow ho jaata hai. Jawab kho jaate hain, aur ghabraye fans phir “Pay” dabate hain.',
  ),
  controls: {
    gate: number(w('Fans let in per tick', 'Har tick kitne fans andar'), [100, 3000, 100], 3000),
    servers: number(w('Servers', 'Servers'), [1, 8, 1], 2),
    cache: toggle(w('Cache the seat map', 'Seat map ka cache'), {
      help: w(
        'Nine out of ten map views no longer reach the database.',
        'Das mein se nau map views database tak nahi jaate.',
      ),
    }),
    seat: choice(w('How is a seat taken?', 'Seat kaise li jaati hai?'), 'look', [
      ['look', w('Check that it is free, then write', 'Dekho khaali hai, phir likho')],
      [
        'one',
        w(
          'The database allows one booking per seat',
          'Database ek seat par ek hi booking maanta hai',
        ),
      ],
    ]),
    pay: choice(w('While the payment runs', 'Payment ke dauraan'), 'inline', [
      ['inline', w('The server waits with the fan', 'Server fan ke saath ruka rehta hai')],
      ['short', w('Seat is kept 5 ticks, then released', 'Seat 5 tick rakho, phir chhod do')],
      [
        'until',
        w('Seat is kept until the bank says yes or no', 'Bank ke haan ya na tak seat rakho'),
      ],
    ]),
    again: choice(
      w('The fan presses “Pay” again', 'Fan phir “Pay” dabata hai'),
      'new',
      [
        ['new', w('A new payment starts', 'Naya payment shuru hota hai')],
        ['same', w('It is the same payment, with the same number', 'Wahi payment, wahi number')],
      ],
      { only: 'twist' },
    ),
  },
  run({ gate, servers, cache, seat, pay, again }, twist) {
    const crowd = [3000, 2000, 1000]
    const room = servers * 200
    const load: number[] = []
    const work: number[] = []
    const line: number[] = []
    const held: number[] = []
    const frames: Frame[] = []
    const buyers: number[] = []
    let waiting = 0
    let taken = 0
    let failed = 0
    let soldAt = -1
    for (let t = 0; t < 14; t++) {
      waiting += crowd[t] ?? 0
      const come = taken >= 600 ? 0 : Math.min(gate, waiting)
      waiting -= come
      const slow = twist && t >= 3
      const linger = pay === 'inline' ? buyers.slice(-(slow ? 8 : 2)).reduce((a, b) => a + b, 0) : 0
      const app = come + linger
      const db = Math.round(come * (cache ? 1.5 : 6))
      // Whatever does not fit fails. Those fans give up.
      const fit = Math.min(1, app ? room / app : 1, db ? 1000 / db : 1)
      const ok = Math.floor(come * fit)
      failed += come - ok
      const buy = Math.min(600 - taken, Math.round(ok / 3))
      buyers.push(buy)
      taken += buy
      if (taken >= 600 && soldAt < 0) soldAt = t
      load.push(app)
      work.push(db)
      line.push(waiting)
      held.push(taken)
      const appTone: Tone = app > room ? 'bad' : app > room * 0.8 ? 'warn' : 'good'
      const dbTone: Tone = db > 1000 ? 'bad' : db > 800 ? 'warn' : 'good'
      frames.push({
        say:
          fit < 1
            ? w(
                `Tick ${t}: too much for the ${app / room > db / 1000 ? 'servers' : 'database'}. ${come - ok} fans see an error.`,
                `Tick ${t}: ${app / room > db / 1000 ? 'servers' : 'database'} par zyada load. ${come - ok} fans ko error dikha.`,
              )
            : taken >= 600
              ? w(
                  `Tick ${t}: sold out. Everyone in line is told so.`,
                  `Tick ${t}: sold out. Line mein sabko bata diya.`,
                )
              : w(
                  `Tick ${t}: ${come} fans let in, ${taken} seats taken.`,
                  `Tick ${t}: ${come} fans andar, ${taken} seats gayi.`,
                ),
        boards: [
          graph(
            [
              node('line', 9, 50, w('Line', 'Line'), {
                value: `${waiting}`,
                tone: 'info',
                size: 2,
              }),
              node('app', 36, 50, w('Servers', 'Servers'), {
                value: `${app} / ${room}`,
                tone: appTone,
                size: 3,
              }),
              node('cache', 63, 18, 'Cache', {
                value: cache ? w('on', 'chalu') : w('off', 'band'),
                tone: cache ? 'good' : 'off',
                size: 1,
              }),
              node('db', 63, 72, 'Database', { value: `${db} / 1000`, tone: dbTone, size: 3 }),
              node('bank', 91, 50, w('Payment', 'Payment'), {
                value: slow ? w('slow', 'slow') : w('normal', 'normal'),
                tone: slow ? 'warn' : 'good',
                size: 2,
              }),
            ],
            [
              edge('line', 'app', { flow: come > 0 }),
              edge('app', 'cache', { flow: cache && come > 0, dashed: !cache }),
              edge('app', 'db', { flow: come > 0, tone: db > 1000 ? 'bad' : 'idle' }),
              edge('app', 'bank', { flow: linger > 0 || buy > 0 }),
            ],
          ),
        ],
      })
      if (taken >= 600 || (!waiting && t >= 3)) break
    }
    for (const [t, f] of frames.entries())
      f.boards.push(
        chart(w('Seats taken', 'Seats gayi'), t, [{ name: w('Taken', 'Gayi'), points: held }], {
          name: w('All seats', 'Saari seats'),
          value: 600,
        }),
      )
    const end = frames.length - 1
    const cost = servers * 4 + (cache ? 4 : 0)
    // Two fans check the same seat in the same tick whenever a crowd is inside.
    const twice = seat === 'look' ? Math.max(1, Math.round((buyers[0] ?? 0) / 25)) : 0
    const lost = twist && pay === 'short' ? buyers.slice(2).reduce((n, b) => n + b, 0) : 0
    return {
      frames,
      checks: [
        {
          label: w('No seat is sold twice', 'Koi seat do baar nahi biki'),
          ok: twice === 0,
          got: `${twice}`,
          at: 0,
        },
        {
          label: w('Nobody sees an error', 'Kisi ko error nahi dikha'),
          ok: failed === 0,
          got: `${failed}`,
          at: Math.max(
            0,
            load.findIndex((l, t) => l > room || (work[t] ?? 0) > 1000),
          ),
        },
        {
          label: w('All seats are taken by tick 9', 'Tick 9 tak saari seats gayi'),
          ok: soldAt >= 0 && soldAt <= 9,
          got:
            soldAt < 0
              ? w(`only ${taken}`, `sirf ${taken}`)
              : w(`tick ${soldAt}`, `tick ${soldAt}`),
          at: end,
        },
        { label: w('At most 16 coins', '16 coins tak'), ok: cost <= 16, got: `${cost}`, at: end },
        ...(twist
          ? [
              {
                label: w(
                  'Nobody pays for a seat that was released',
                  'Kisi ne chhodi hui seat ke paise nahi diye',
                ),
                ok: lost === 0,
                got: `${lost}`,
                at: Math.min(end, 3),
              },
              {
                label: w('Nobody pays twice', 'Kisi ne do baar pay nahi kiya'),
                ok: again === 'same',
                at: Math.min(end, 3),
              },
            ]
          : []),
      ],
    }
  },
  solution: [
    { gate: 300, servers: 2, cache: true, seat: 'one', pay: 'short' },
    { gate: 300, servers: 2, cache: true, seat: 'one', pay: 'until', again: 'same' },
  ],
  hints: [
    w(
      '600 seats and one buyer in three: 1,800 fans must get through in 10 ticks. More than that only adds load.',
      '600 seats, teen mein ek kharidta hai: 10 tick mein 1,800 fans kaafi hain. Usse zyada sirf load hai.',
    ),
    w(
      'One fan costs the database 5 map views and 1 booking. How many fans fit into 1,000 operations, with and without the cache?',
      'Ek fan database par 5 map views aur 1 booking daalta hai. 1,000 operations mein kitne fans aate hain, cache ke saath aur bina?',
    ),
  ],
  twistHints: [
    w(
      'A payment now takes 8 ticks. Compare that with how long the seat is kept.',
      'Payment ab 8 tick leta hai. Dekho seat kitni der rakhi jaati hai.',
    ),
    w(
      'Servers that wait for the bank are not serving anyone else.',
      'Jo server bank ka intezaar karta hai, woh kisi aur ko nahi sambhalta.',
    ),
  ],
  why: {
    ask: w(
      '6,000 fans want 600 seats. What does the line at the door do?',
      '6,000 fans, 600 seats. Darwaze ki line kya karti hai?',
    ),
    right: 1,
    options: [
      [
        w('It makes the servers faster', 'Servers ko tez karti hai'),
        w(
          'They work at the same speed. They just get less at once.',
          'Speed wahi hai. Bas ek saath kam aata hai.',
        ),
      ],
      [
        w(
          'It keeps the crowd outside the parts that can break',
          'Bheed ko un hisson se bahar rakhti hai jo toot sakte hain',
        ),
        w(
          'Waiting in line is cheap. Waiting inside a database is not.',
          'Line mein rukna sasta hai. Database ke andar rukna nahi.',
        ),
      ],
      [
        w('It gives everyone a seat', 'Sabko seat deti hai'),
        w(
          'Nothing can. It can only say no early and kindly.',
          'Koi nahi de sakta. Bas jaldi aur pyaar se na bol sakti hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'Work out how much each step can take, let in only that much, and let the database guard the one rule that must never break.',
    'Nikaalo ki har step kitna le sakta hai, utna hi andar aane do, aur jo rule kabhi nahi tootna chahiye use database se bachao.',
  ),
})

/* 2 · Everyone needs to know, now */
const train = level({
  id: 'FIN-02',
  story: w(
    'The festival train is late. 2,400 fans get a new gate time, and three ticks later the delay changes again. Last time fans got the old time after the new one.',
    'Festival train late hai. 2,400 fans ko naya gate time milna hai, aur teen tick baad delay phir badal jaata hai. Pichli baar fans ko naye time ke baad purana time mila tha.',
  ),
  goal: w(
    'Everyone’s last message must show the right time by tick 10. The 800 fans with the earliest gate must know by tick 5. The SMS partner takes 400 messages per tick and blocks you for 4 ticks above that.',
    'Tick 10 tak har fan ka aakhri message sahi time dikhaye. Sabse pehle gate wale 800 fans ko tick 5 tak pata ho. SMS partner har tick 400 messages leta hai, usse upar 4 tick ke liye block.',
  ),
  twist: w(
    'The delay changes a third time at tick 6, and the sending program crashes at tick 7 between two saves. Deadline: tick 13. Nobody should be left out or get the same message twice.',
    'Tick 6 par delay teesri baar badalta hai, aur tick 7 par bhejne wala program do saves ke beech crash ho jaata hai. Deadline: tick 13. Na koi chhoote, na kisi ko wahi message do baar mile.',
  ),
  controls: {
    rate: number(w('Messages per tick', 'Har tick kitne messages'), [50, 1000, 50], 1000),
    text: choice(
      w('Which time goes into the message?', 'Message mein kaunsa time jaata hai?'),
      'event',
      [
        [
          'event',
          w('The time from the change that caused it', 'Us change ka time jisse message bana'),
          w('One message for every change.', 'Har change ka ek message.'),
        ],
        [
          'latest',
          w('The newest time, looked up while sending', 'Bhejte waqt ka sabse naya time'),
          w('Fans who already know it are skipped.', 'Jinhe pata hai unhe chhod do.'),
        ],
      ],
    ),
    first: choice(w('Who is told first?', 'Pehle kise batayein?'), 'name', [
      ['name', w('In order of the ticket number', 'Ticket number ke order mein')],
      ['soon', w('Whoever has to be at the gate first', 'Jise sabse pehle gate par hona hai')],
    ]),
    save: choice(
      w('When is a message marked as sent?', 'Message “bhej diya” kab likhein?'),
      'before',
      [
        ['before', w('Before sending', 'Bhejne se pehle')],
        ['after', w('After sending', 'Bhejne ke baad')],
        [
          'id',
          w(
            'After sending, and each message carries an id',
            'Bhejne ke baad, aur har message par ek id',
          ),
          w(
            'The SMS partner drops an id it has seen.',
            'SMS partner dekhi hui id ko chhod deta hai.',
          ),
        ],
      ],
    ),
  },
  run({ rate, text, first, save }, twist) {
    const changes = twist ? [0, 3, 6] : [0, 3]
    const limit = twist ? 13 : 10
    /** Fans are 24 groups of 100. The first 8 groups by gate time are the early ones. */
    const early = (g: number) => g % 3 === 0
    const list = Array.from({ length: 24 }, (_, g) => g)
    const order =
      first === 'soon'
        ? [...list].sort((a, b) => Number(early(b)) - Number(early(a)) || a - b)
        : list
    const knows = list.map(() => 0)
    let queue: { g: number; v: number; left: number }[] = []
    let version = 0
    let blocked = 0
    let twice = 0
    let missed = 0
    let doneAt = -1
    let earlyAt = -1
    const points: number[] = []
    const frames: Frame[] = []
    for (let t = 0; t <= 20; t++) {
      if (changes.includes(t)) {
        version++
        if (text === 'event') queue.push(...order.map((g) => ({ g, v: version, left: 100 })))
        else queue = order.map((g) => ({ g, v: version, left: 100 }))
      }
      let say = w('', '')
      if (blocked > 0) {
        blocked--
        say = w(
          `Tick ${t}: blocked by the SMS partner. Nothing goes out.`,
          `Tick ${t}: SMS partner ne block kiya. Kuch nahi jaata.`,
        )
      } else if (rate > 400 && queue.length) {
        blocked = 4
        say = w(
          `Tick ${t}: ${rate} messages at once. The partner blocks you.`,
          `Tick ${t}: ek saath ${rate} messages. Partner ne block kar diya.`,
        )
      } else {
        let room = rate
        for (const m of queue) {
          if (!room) break
          const n = Math.min(room, m.left)
          m.left -= n
          room -= n
          if (m.left === 0) knows[m.g] = m.v
        }
        queue = queue.filter((m) => m.left > 0)
        say = w(
          `Tick ${t}: ${rate - room} messages sent.`,
          `Tick ${t}: ${rate - room} messages gaye.`,
        )
        if (twist && t === 7) {
          if (save === 'before') missed = 100
          if (save === 'after') twice = 100
          say = w(
            `Tick 7: crash and restart. ${save === 'before' ? '100 fans were marked as told, but were not.' : save === 'after' ? '100 fans get the same message again.' : '100 messages go out again and the partner drops them.'}`,
            `Tick 7: crash aur restart. ${save === 'before' ? '100 fans “bhej diya” likhe gaye, par message gaya nahi.' : save === 'after' ? '100 fans ko wahi message phir mila.' : '100 messages phir gaye, partner ne chhod diye.'}`,
          )
        }
      }
      const right = list.filter((g) => knows[g] === version).length
      points.push(right * 100 - (version === changes.length ? missed : 0))
      if (version === changes.length && right === 24 && doneAt < 0) doneAt = t
      // The question at tick 5 is about the time that is valid then.
      if (t >= 3 && earlyAt < 0 && list.filter(early).every((g) => knows[g] === version))
        earlyAt = t
      frames.push({
        say,
        boards: [
          lanes(
            [
              {
                name: w('Early gate', 'Pehla gate'),
                cells: list
                  .filter(early)
                  .map((g) =>
                    cell(
                      knows[g] ? w(`time ${knows[g]}`, `time ${knows[g]}`) : '–',
                      knows[g] === version ? 'good' : knows[g] ? 'bad' : 'idle',
                    ),
                  ),
              },
              {
                name: w('Later gates', 'Baad ke gates'),
                cells: list
                  .filter((g) => !early(g))
                  .map((g) =>
                    cell(
                      knows[g] ? `${knows[g]}` : '–',
                      knows[g] === version ? 'good' : knows[g] ? 'bad' : 'idle',
                    ),
                  ),
              },
            ],
            w(
              `What each 100 fans last read. The right one is time ${version}.`,
              `Har 100 fans ne aakhri kya padha. Sahi hai time ${version}.`,
            ),
          ),
        ],
      })
      if (doneAt >= 0 && t >= (twist ? 7 : 5)) break
    }
    for (const [t, f] of frames.entries())
      f.boards.push(
        chart(
          w('Fans who know the right time', 'Sahi time jaanne wale fans'),
          t,
          [{ name: w('Fans', 'Fans'), points }],
          { name: w('Everyone', 'Sab'), value: 2400 },
        ),
      )
    const end = frames.length - 1
    return {
      frames,
      checks: [
        {
          label: w('The SMS partner never blocks you', 'SMS partner ne kabhi block nahi kiya'),
          ok: rate <= 400,
          at: 0,
        },
        {
          label: w(
            `Everyone knows the right time by tick ${limit}`,
            `Tick ${limit} tak sabko sahi time pata`,
          ),
          ok: doneAt >= 0 && doneAt <= limit && missed === 0,
          got: missed
            ? w(`${missed} fans left out`, `${missed} fans chhoot gaye`)
            : doneAt < 0
              ? w('never', 'kabhi nahi')
              : w(`tick ${doneAt}`, `tick ${doneAt}`),
          at: missed ? Math.min(7, end) : Math.min(end, limit),
        },
        {
          label: w('Early fans know by tick 5', 'Pehle gate wale fans ko tick 5 tak pata'),
          ok: earlyAt >= 0 && earlyAt <= 5,
          got: earlyAt < 0 ? w('never', 'kabhi nahi') : w(`tick ${earlyAt}`, `tick ${earlyAt}`),
          at: Math.min(5, end),
        },
        ...(twist
          ? [
              {
                label: w(
                  'Nobody gets the same message twice',
                  'Kisi ko wahi message do baar nahi mila',
                ),
                ok: twice === 0,
                got: `${twice}`,
                at: Math.min(7, end),
              },
            ]
          : []),
      ],
    }
  },
  solution: [
    { rate: 400, text: 'latest', first: 'soon', save: 'after' },
    { rate: 400, text: 'latest', first: 'soon', save: 'id' },
  ],
  hints: [
    w(
      'Two messages for 2,400 fans are 4,800. At 400 per tick that takes 12 ticks. Which messages are not needed any more?',
      '2,400 fans ko do messages yaani 4,800. 400 per tick par 12 ticks. Kaunse messages ab zaroori nahi?',
    ),
    w(
      'If not everybody can be first, who suffers most from waiting?',
      'Sab pehle nahi ho sakte. Intezaar se sabse zyada nuksaan kiska hai?',
    ),
  ],
  twistHints: [
    w(
      'A crash falls between sending and saving. One order loses messages, the other repeats them. What makes a repeat harmless?',
      'Crash bhejne aur save karne ke beech aata hai. Ek tareeke mein message khota hai, doosre mein dohrata hai. Dohrana kaise nuksaan na kare?',
    ),
  ],
  why: {
    ask: w(
      'Why look up the newest time instead of sending what the event said?',
      'Event ka time bhejne ke bajaye sabse naya time kyun dekhein?',
    ),
    right: 0,
    options: [
      [
        w(
          'An event tells you something changed. By the time you act it may be old.',
          'Event batata hai ki kuch badla. Jab tak tum kaam karo, woh purana ho sakta hai.',
        ),
        w(
          'So late and repeated events do no harm, and outdated messages are never sent.',
          'Toh late ya dohraye events nuksaan nahi karte, aur purane messages jaate hi nahi.',
        ),
      ],
      [
        w('Events have no space for a time', 'Event mein time ke liye jagah nahi'),
        w('It was in there. It was just outdated.', 'Time tha. Bas purana tha.'),
      ],
      [
        w('Looking it up is faster', 'Dekhna zyada tez hai'),
        w(
          'It is one more read. It saves whole messages, though.',
          'Ek read zyada hai. Par poore messages bachata hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'With a hard limit on sending, the win is in not sending: skip what is outdated, start with whoever is hurt most by waiting, and give each message an id.',
    'Bhejne ki limit pakki ho toh jeet na bhejne mein hai: purana chhodo, jise intezaar se sabse zyada nuksaan ho use pehle batao, aur har message ko id do.',
  ),
})

/* 3 · Money back, once */
const refund = level({
  id: 'FIN-03',
  story: w(
    'Rain. Three matches are off and 900 orders must be refunded. At the last storm a script crashed halfway, was started again, and 212 fans were paid twice.',
    'Baarish. Teen match radd, 900 orders ka refund dena hai. Pichle toofan mein script aadhe mein crash hui, phir se chalayi gayi, aur 212 fans ko do baar paise gaye.',
  ),
  goal: w(
    'Pay back every order exactly once by tick 8. The bank takes 200 refunds per tick and slows to 80 above that. One answer in ten gets lost, and your script will crash at tick 3.',
    'Har order ka paisa theek ek baar, tick 8 tak wapas. Bank har tick 200 refunds leta hai, usse upar 80 par aa jaata hai. Das mein se ek jawab kho jaata hai, aur script tick 3 par crash hogi.',
  ),
  twist: w(
    'Next weekend, 900 orders again. 150 of them were paid in two parts: half by card, half from a wallet.',
    'Agle weekend phir 900 orders. Unme se 150 do hisson mein pay hue the: aadha card se, aadha wallet se.',
  ),
  controls: {
    rate: number(w('Refunds per tick', 'Har tick kitne refunds'), [50, 500, 50], 500),
    key: choice(
      w('How does the bank recognise a repeat?', 'Bank dohraya refund kaise pehchane?'),
      'none',
      [
        ['none', w('It does not', 'Nahi pehchanta')],
        ['try', w('A new number for every attempt', 'Har koshish par naya number')],
        ['order', w('One number per order', 'Har order ka ek number')],
        ['payment', w('One number per payment', 'Har payment ka ek number')],
      ],
    ),
    resume: choice(w('After the crash', 'Crash ke baad'), 'start', [
      ['start', w('Start from the first order', 'Pehle order se shuru karo')],
      ['save', w('Go on after the last saved one', 'Aakhri save ke aage se chalo')],
    ]),
    proof: choice(w('When do you say “done”?', '“Ho gaya” kab bologe?'), 'sent', [
      ['sent', w('When every refund was sent', 'Jab har refund bhej diya')],
      [
        'match',
        w('When your list matches the bank’s list', 'Jab tumhari list bank ki list se mile'),
      ],
    ]),
  },
  run({ rate, key, resume, proof }, twist) {
    const parts = twist ? 1050 : 900
    // With one number per order, the bank takes the second half of a split payment for a repeat.
    const reach = key === 'order' ? 900 : parts
    const speed = rate > 200 ? 80 : rate
    const safe = key === 'order' || key === 'payment'
    let at = 0
    let paid = 0
    let twice = 0
    let retry = 0
    let crashed = false
    let doneAt = -1
    const points: number[] = []
    const frames: Frame[] = []
    for (let t = 0; t <= 24 && doneAt < 0; t++) {
      if (t === 3 && !crashed) {
        crashed = true
        if (resume === 'start') at = 0
        points.push(Math.min(paid, reach))
        frames.push({
          say:
            resume === 'start'
              ? w(
                  'Tick 3: crash. The script begins again at order 1.',
                  'Tick 3: crash. Script order 1 se phir shuru.',
                )
              : w(
                  `Tick 3: crash. The script goes on at ${at + 1}.`,
                  `Tick 3: crash. Script ${at + 1} se aage chalti hai.`,
                ),
          boards: [],
        })
        continue
      }
      const again = Math.min(retry, speed)
      // A lost answer does not mean lost money. The refund went through and is sent again.
      if (!safe) twice += again
      const fresh = Math.min(speed - again, parts - at)
      const repeat = Math.max(0, Math.min(paid, at + fresh) - at)
      if (!safe) twice += repeat
      at += fresh
      paid = Math.max(paid, at)
      retry = retry - again + Math.round(fresh / 10)
      points.push(Math.min(paid, reach))
      if (at >= parts && retry === 0) doneAt = t
      frames.push({
        say:
          rate > 200
            ? w(
                `Tick ${t}: ${rate} at once is too much. The bank handles only 80.`,
                `Tick ${t}: ek saath ${rate} zyada hai. Bank sirf 80 le raha hai.`,
              )
            : w(
                `Tick ${t}: ${fresh} refunds, ${again} repeated because the answer was lost.`,
                `Tick ${t}: ${fresh} refunds, ${again} dohraye kyunki jawab kho gaya.`,
              ),
        boards: [],
      })
    }
    const missing = parts - reach
    let seenTwice = 0
    for (const [t, f] of frames.entries()) {
      seenTwice = Math.round((twice * (t + 1)) / frames.length)
      f.boards.push(
        table(
          ['', w('Your list', 'Tumhari list'), w('The bank’s list', 'Bank ki list')],
          [
            {
              cells: [
                w('Refunds', 'Refunds'),
                t === frames.length - 1 ? parts : (points[t] ?? 0),
                points[t] ?? 0,
              ],
              tone: t === frames.length - 1 && missing ? ('bad' as const) : ('idle' as const),
            },
            {
              cells: [
                w('Paid twice', 'Do baar gaye'),
                '?',
                t === frames.length - 1 ? twice : seenTwice,
              ],
              tone: twice ? ('bad' as const) : ('idle' as const),
            },
          ],
        ),
        chart(
          w('Refunds at the bank', 'Bank mein refunds'),
          t,
          [{ name: w('Paid back', 'Wapas gaye'), points }],
          { name: w('All', 'Saare'), value: parts },
        ),
      )
    }
    const end = frames.length - 1
    return {
      frames,
      checks: [
        {
          label: w('Nobody is paid twice', 'Kisi ko do baar paise nahi gaye'),
          ok: twice === 0,
          got: `${twice}`,
          at: twice ? Math.min(end, 1) : 0,
        },
        {
          label: w('Everybody gets all of their money', 'Sabko poore paise mile'),
          ok: missing === 0,
          got: missing
            ? w(`${missing} got half`, `${missing} ko aadhe mile`)
            : `${reach} / ${parts}`,
          at: end,
        },
        {
          label: w('Finished by tick 8', 'Tick 8 tak khatam'),
          ok: doneAt >= 0 && doneAt <= 8,
          got: `${doneAt}`,
          at: Math.min(end, 8),
        },
        {
          label: w('A mistake would be noticed', 'Galti hoti toh pata chalti'),
          ok: proof === 'match',
          at: end,
        },
      ],
    }
  },
  solution: [
    { rate: 200, key: 'order', resume: 'save', proof: 'match' },
    { rate: 200, key: 'payment', resume: 'save', proof: 'match' },
  ],
  hints: [
    w(
      'No answer does not mean no refund. You have to ask again without paying again.',
      'Jawab nahi aaya matlab refund nahi gaya, aisa nahi. Phir poochna hai, par phir paisa nahi bhejna.',
    ),
    w(
      'If each attempt has a new number, what does the bank see when you repeat?',
      'Har koshish ka naya number ho, toh dohrane par bank ko kya dikhta hai?',
    ),
  ],
  twistHints: [
    w(
      'Two payments, one number: the bank thinks the second is a repeat. What exactly is being refunded?',
      'Do payment, ek number: bank doosre ko dohraya samajhta hai. Asal mein refund kis cheez ka hai?',
    ),
  ],
  why: {
    ask: w(
      'Your list says 1,050 sent. Why compare it with the bank?',
      'Tumhari list kehti hai 1,050 bheje. Phir bank se kyun milayein?',
    ),
    right: 2,
    options: [
      [
        w('The bank’s list is prettier', 'Bank ki list sundar hai'),
        w('It may well be uglier.', 'Shayad zyada kharab dikhe.'),
      ],
      [
        w('To make the script faster', 'Script tez karne ke liye'),
        w('It adds a step.', 'Ek step badhta hai.'),
      ],
      [
        w(
          'Your list says what you tried, the bank’s says what happened',
          'Tumhari list batati hai kya koshish ki, bank ki list kya hua',
        ),
        w(
          'Only comparing the two shows missing and double refunds.',
          'Dono milane se hi chhoote aur double refunds dikhte hain.',
        ),
      ],
    ],
  },
  lesson: w(
    'Money moves safely when each payment has one lasting number, the script can stop anywhere and go on, and the end is proven against the other side’s books.',
    'Paisa tab safe chalta hai jab har payment ka ek pakka number ho, script kahin bhi ruk kar aage chal sake, aur aakhir mein doosri taraf ke hisaab se milaya jaaye.',
  ),
})

/* 4 · The second city */
const regions = level({
  id: 'FIN-04',
  story: w(
    'Stack City opens in a second country. Every request travels 180 ms to the old data centre and back, so a page with a few requests feels frozen.',
    'Stack City doosre desh mein khul rahi hai. Har request purane data centre tak ja kar 180 ms mein lautti hai, toh kuch requests wala page jam jaata hai.',
  ),
  goal: w(
    'Decide where each kind of data lives. Match pages and seat maps must open within 60 ms in both cities, no seat may be sold twice, and personal data must stay in the fan’s own country.',
    'Tay karo ki har tarah ka data kahan rahe. Match page aur seat map dono shehron mein 60 ms mein khule, koi seat do baar na bike, aur personal data fan ke apne desh mein rahe.',
  ),
  twist: w(
    'The cable between the cities is cut during a sale. Both cities should go on selling, and still no seat twice.',
    'Sale ke beech dono shehron ki cable kat jaati hai. Dono sheher bechte rahein, aur phir bhi koi seat do baar na bike.',
  ),
  controls: {
    place: assign(
      w('Where does it live?', 'Ye kahan rahe?'),
      [
        ['info', w('Match details and photos', 'Match details aur photos')],
        ['seats', w('Seats', 'Seats')],
        ['person', w('Names and phone numbers', 'Naam aur phone numbers')],
        ['views', w('“Fans looking right now” counter', '“Abhi dekh rahe fans” ka counter')],
      ],
      [
        ['home', w('In one city only', 'Sirf ek sheher mein')],
        [
          'copy',
          w('Written in one city, copied to the other', 'Ek sheher mein likho, doosre mein copy'),
        ],
        ['both', w('Written in both cities', 'Dono shehron mein likho')],
      ],
      'home',
    ),
    buy: choice(
      w('Who decides that a seat is free?', 'Seat khaali hai, ye kaun tay kare?'),
      'near',
      [
        ['near', w('The nearest city', 'Sabse paas wala sheher')],
        [
          'owner',
          w(
            'Always the city where seats are written',
            'Hamesha woh sheher jahan seats likhi jaati hain',
          ),
        ],
      ],
    ),
    cut: choice(
      w('When the cities cannot talk', 'Jab sheher baat na kar sakein'),
      'sell',
      [
        ['sell', w('Both sell from what they last saw', 'Dono aakhri jaankari se bechein')],
        ['stop', w('The second city stops selling', 'Doosra sheher bechna band kare')],
        [
          'split',
          w(
            'Each city sells only its own block of seats, agreed beforehand',
            'Har sheher sirf apna pehle se tay block beche',
          ),
        ],
      ],
      { only: 'twist' },
    ),
  },
  run({ place, buy, cut }, twist) {
    const far = (bin: string) => (bin === 'home' ? 190 : 10)
    const page = far(place.info)
    const map = far(place.seats)
    const view = place.views === 'both' ? 10 : 190
    const near = buy === 'near' || place.seats === 'both'
    const twice = twist ? cut === 'sell' || (cut !== 'split' && place.seats === 'both') : near
    const leaves = place.person !== 'home'
    const sells = !twist || cut !== 'stop'
    const names = {
      info: w('Match page', 'Match page'),
      seats: w('Seat map', 'Seat map'),
      views: w('Counter', 'Counter'),
    }
    const speed = lanes(
      (['info', 'seats', 'views'] as const).map((k) => {
        const ms = k === 'info' ? page : k === 'seats' ? map : view
        return {
          name: names[k],
          cells: [
            cell(w('City 1: 10 ms', 'Sheher 1: 10 ms'), 'good'),
            cell(w(`City 2: ${ms} ms`, `Sheher 2: ${ms} ms`), ms > 60 ? 'bad' : 'good'),
          ],
        }
      }),
      w('How long fans wait', 'Fans kitna rukte hain'),
    )
    const world = (cable: boolean, one: Tone, two: Tone, seat: string) =>
      graph(
        [
          node('f1', 8, 30, w('Fans 1', 'Fans 1'), { size: 1 }),
          node('c1', 32, 50, w('City 1', 'Sheher 1'), { value: seat, tone: one, size: 3 }),
          node('c2', 68, 50, w('City 2', 'Sheher 2'), { value: seat, tone: two, size: 3 }),
          node('f2', 92, 30, w('Fans 2', 'Fans 2'), { size: 1 }),
        ],
        [
          edge('f1', 'c1', { flow: true }),
          edge('f2', 'c2', { flow: true }),
          edge('c1', 'c2', {
            flow: cable,
            dashed: !cable,
            tone: cable ? 'idle' : 'bad',
            label: cable ? '180 ms' : w('cut', 'kati hui'),
          }),
        ],
      )
    const frames: Frame[] = [
      {
        say: w(
          'A normal day. Pages open, nobody buys yet.',
          'Aam din. Pages khulte hain, abhi koi nahi kharidta.',
        ),
        boards: [world(true, 'idle', leaves ? 'bad' : 'idle', ''), speed],
      },
      {
        say: twist
          ? w(
              'The cable is cut. A fan in each city taps seat 12.',
              'Cable kat gayi. Dono shehron mein ek-ek fan seat 12 dabata hai.',
            )
          : w(
              'A fan in each city taps seat 12 at the same moment.',
              'Dono shehron mein ek-ek fan ek hi pal seat 12 dabata hai.',
            ),
        boards: [world(!twist, 'info', 'info', '12?')],
      },
      {
        say: twice
          ? w(
              'Both cities say yes. Seat 12 has two owners.',
              'Dono shehron ne haan bola. Seat 12 ke do maalik.',
            )
          : twist
            ? cut === 'split'
              ? w(
                  'Seat 12 is in city 1’s block. City 2 offers seat 412 from its own.',
                  'Seat 12 sheher 1 ke block mein hai. Sheher 2 apni seat 412 deta hai.',
                )
              : w(
                  'City 1 sells seat 12. City 2 sells nothing until the cable is back.',
                  'Sheher 1 seat 12 bechta hai. Sheher 2 cable lautne tak kuch nahi bechta.',
                )
            : w(
                'One city decides. The first fan gets seat 12, the other sees “just taken”.',
                'Ek hi sheher tay karta hai. Pehle fan ko seat 12, doosre ko “abhi gayi”.',
              ),
        boards: [
          world(
            !twist,
            twice ? 'bad' : 'good',
            twice ? 'bad' : sells ? 'good' : 'warn',
            twice ? '12 × 2' : '',
          ),
          speed,
        ],
      },
    ]
    return {
      frames,
      checks: [
        {
          label: w(
            'Pages and seat maps open within 60 ms',
            'Page aur seat map 60 ms mein khulte hain',
          ),
          ok: page <= 60 && map <= 60,
          got: `${Math.max(page, map)} ms`,
          at: 0,
        },
        {
          label: w('The counter slows nobody down', 'Counter kisi ko slow nahi karta'),
          ok: view <= 60,
          got: `${view} ms`,
          at: 0,
        },
        {
          label: w('Personal data stays in its country', 'Personal data apne desh mein rehta hai'),
          ok: !leaves,
          at: 0,
        },
        { label: w('No seat is sold twice', 'Koi seat do baar nahi biki'), ok: !twice, at: 2 },
        ...(twist
          ? [
              {
                label: w('Both cities go on selling', 'Dono sheher bechte rehte hain'),
                ok: sells,
                at: 2,
              },
            ]
          : []),
      ],
    }
  },
  solution: [
    { place: { info: 'copy', seats: 'copy', person: 'home', views: 'both' }, buy: 'owner' },
    {
      place: { info: 'copy', seats: 'copy', person: 'home', views: 'both' },
      buy: 'owner',
      cut: 'split',
    },
  ],
  hints: [
    w(
      'Ask for each kind of data: what goes wrong if someone sees it two seconds late?',
      'Har data ke liye poocho: kisi ko do second purana dikhe toh kya bigdega?',
    ),
    w(
      'A slightly old seat map is fine to look at. Deciding from it is not.',
      'Thoda purana seat map dekhne ke liye theek hai. Usse faisla karna nahi.',
    ),
  ],
  twistHints: [
    w(
      'While the cable is cut nobody can ask anyone. What could have been agreed before?',
      'Cable kati ho toh koi kisi se pooch nahi sakta. Pehle se kya tay ho sakta tha?',
    ),
  ],
  why: {
    ask: w(
      'A counter may be written in both cities. A seat may not. Why?',
      'Counter dono shehron mein likh sakte ho. Seat nahi. Kyun?',
    ),
    right: 1,
    options: [
      [
        w('Counters are smaller', 'Counter chhota hota hai'),
        w('Size does not matter here.', 'Yahan size se farak nahi padta.'),
      ],
      [
        w(
          'Two counts can be added up later, two owners cannot',
          'Do ginti baad mein jud sakti hain, do maalik nahi',
        ),
        w(
          'Data that can be merged may be written anywhere. A decision needs one place.',
          'Jo data jud sakta hai woh kahin bhi likho. Faisla ek jagah hona chahiye.',
        ),
      ],
      [
        w('Seats change more often', 'Seats zyada badalti hain'),
        w('The counter changes far more often.', 'Counter usse kahin zyada badalta hai.'),
      ],
    ],
  },
  lesson: w(
    'Decide for each kind of data, not once for the whole system. Copy what may be late, merge what can be added up, and give every hard decision one owner.',
    'Har data ke liye alag tay karo, poore system ke liye ek baar nahi. Jo late chal sakta hai use copy karo, jo jud sakta hai use jodo, aur har pakke faisle ka ek maalik rakho.',
  ),
})

export default [sale, train, refund, regions]
