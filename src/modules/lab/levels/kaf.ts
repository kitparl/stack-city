import { type Board, cell, chart, edge, graph, lanes, node, type Tone } from '../boards'
import { choice, type Frame, level, number, toggle, w } from '../model'

const first = (list: number[], test: (n: number) => boolean) => Math.max(0, list.findIndex(test))
const spread = (key: string, parts: number) => {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return ((h ^ (h >>> 15)) >>> 0) % parts
}

/* 1 · Paid before created */
const keys = level({
  id: 'KAF-01',
  story: w(
    'Every booking makes three events: created, paid, sent. They go onto a topic with several partitions. Sometimes “sent” is handled before “paid”, and a fan gets a ticket for free.',
    'Har booking teen events banati hai: created, paid, sent. Woh kai partitions wale topic par jaate hain. Kabhi “sent” pehle handle ho jaata hai aur “paid” baad mein, aur fan ko muft ticket mil jaati hai.',
  ),
  goal: w(
    'Handle each ticket’s events in order, even when one reader starts late. Share the work: no reader should handle more than 9 events.',
    'Har ticket ke events order mein hon, chahe ek reader late shuru ho. Kaam baanto: koi reader 9 se zyada events na sambhale.',
  ),
  twist: w(
    'Fans now buy tickets in groups. One payment covers a whole order, and no ticket in that order may be sent before it.',
    'Ab fans group mein tickets lete hain. Ek payment poore order ka hota hai, aur usse pehle us order ki koi ticket nahi jaani chahiye.',
  ),
  controls: {
    key: choice(
      w('Which partition does an event go to?', 'Event kis partition mein jaaye?'),
      'none',
      [
        ['none', w('The next one in turn', 'Baari-baari se'), w('No key.', 'Koi key nahi.')],
        [
          'type',
          w('By event type', 'Event ke type se'),
          w('All “paid” events together.', 'Saare “paid” ek saath.'),
        ],
        [
          'ticket',
          w('By ticket number', 'Ticket number se'),
          w('All events of one ticket together.', 'Ek ticket ke saare events ek saath.'),
        ],
        [
          'order',
          w('By order number', 'Order number se'),
          w('All tickets of one order together.', 'Ek order ki saari tickets ek saath.'),
        ],
      ],
    ),
    parts: number(w('Partitions', 'Partitions'), [1, 6, 1], 3),
  },
  run({ key, parts }, twist) {
    type Event = { order: string; ticket: string; type: 'created' | 'paid' | 'sent' }
    const orders: [string, string[]][] = twist
      ? [
          ['O1', ['T1', 'T2']],
          ['O2', ['T3']],
          ['O3', ['T4', 'T5']],
          ['O4', ['T6']],
        ]
      : [
          ['O1', ['T1']],
          ['O2', ['T2']],
          ['O3', ['T3']],
          ['O4', ['T4']],
          ['O5', ['T5']],
          ['O6', ['T6']],
          ['O7', ['T7']],
        ]
    const events: Event[] = [
      ...orders.flatMap(([order, t]) =>
        t.map((ticket) => ({ order, ticket, type: 'created' as const })),
      ),
      ...orders.map(([order, t]) => ({ order, ticket: t[0] ?? '', type: 'paid' as const })),
      ...orders.flatMap(([order, t]) =>
        t.map((ticket) => ({ order, ticket, type: 'sent' as const })),
      ),
    ]
    const tracks: Event[][] = Array.from({ length: parts }, () => [])
    for (const [i, e] of events.entries())
      tracks[
        key === 'none'
          ? i % parts
          : spread(key === 'type' ? e.type : key === 'ticket' ? e.ticket : e.order, parts)
      ]?.push(e)
    const spot = new Map<Event, readonly [number, number]>()
    for (const [p, t] of tracks.entries()) for (const [i, e] of t.entries()) spot.set(e, [p, i])
    const needs = (e: Event) =>
      events.filter((x) =>
        e.type === 'sent'
          ? x.type === 'paid' && x.order === e.order
          : e.type === 'paid' && x.type === 'created' && x.ticket === e.ticket,
      )
    // Two events in different partitions have no order. The replay shows the night that proves it:
    // the reader with the earlier event starts late.
    const risk = events.flatMap((e) =>
      needs(e).flatMap((x) => {
        const [p = 0, i = 0] = spot.get(x) ?? []
        const [q = 0, j = 0] = spot.get(e) ?? []
        return p === q ? [] : [{ e, x, late: p, by: Math.max(1, j - i + 1), at: j + 1 }]
      }),
    )[0]
    const late = risk?.late ?? 0
    const by = risk?.by ?? 2
    const doneAt = (p: number, i: number) => i + 1 + (p === late ? by : 0)
    const finish = Math.max(...tracks.map((t, p) => (t.length ? doneAt(p, t.length - 1) : 0)))
    const longest = Math.max(...tracks.map((t) => t.length))
    const show = (t: number): Board[] => [
      lanes(
        tracks.map((track, p) => ({
          name: `Partition ${p}`,
          cells: track.map((e, i) => {
            const handled = doneAt(p, i) <= t
            const tone: Tone = !handled ? 'idle' : e === risk?.e ? 'bad' : 'good'
            return cell(`${twist ? `${e.order} ` : ''}${e.ticket} ${e.type}`, tone)
          }),
          ...(p === late && {
            note: w(
              `reader starts ${by} tick${by === 1 ? '' : 's'} late`,
              `reader ${by} tick late shuru hua`,
            ),
          }),
        })),
      ),
    ]
    const frames: Frame[] = Array.from({ length: finish + 1 }, (_, t) => ({
      say:
        risk && risk.at === t
          ? w(
              `Tick ${t}: ${risk.e.ticket} is ${risk.e.type}, but ${risk.x.ticket} is not ${risk.x.type} yet.`,
              `Tick ${t}: ${risk.e.ticket} “${risk.e.type}” ho gaya, par ${risk.x.ticket} abhi “${risk.x.type}” nahi hua.`,
            )
          : w(`Tick ${t}.`, `Tick ${t}.`),
      boards: show(t),
    }))
    return {
      frames,
      checks: [
        {
          label: twist
            ? w(
                'No ticket is sent before its order is paid',
                'Order paid hone se pehle koi ticket nahi jaati',
              )
            : w('Each ticket is created, paid, then sent', 'Har ticket created, paid, phir sent'),
          ok: !risk,
          at: risk?.at ?? 0,
        },
        {
          label: w(
            'No reader handles more than 9 events',
            'Koi reader 9 se zyada events nahi sambhalta',
          ),
          ok: longest <= 9,
          got: `${longest}`,
          at: finish,
        },
      ],
    }
  },
  solution: [
    { key: 'ticket', parts: 4 },
    { key: 'order', parts: 4 },
  ],
  hints: [
    w(
      'Order is kept inside a partition and nowhere else.',
      'Order sirf partition ke andar rehta hai, aur kahin nahi.',
    ),
    w(
      'One partition would keep everything in order, but then one reader does all the work.',
      'Ek partition mein sab order mein rahega, par phir saara kaam ek reader karega.',
    ),
  ],
  twistHints: [
    w(
      'The rule is about the whole order now. Which key keeps an order in one place?',
      'Rule ab poore order ka hai. Kaunsi key order ko ek jagah rakhti hai?',
    ),
  ],
  why: {
    ask: w(
      'What does Kafka promise about order?',
      'Order ke baare mein Kafka kya vaada karta hai?',
    ),
    right: 0,
    options: [
      [
        w('Order inside one partition', 'Ek partition ke andar order'),
        w(
          'So the key you choose decides which events stay in order together.',
          'Isliye tumhari key tay karti hai kaunse events saath mein order mein rahenge.',
        ),
      ],
      [
        w('Order across the whole topic', 'Poore topic mein order'),
        w(
          'Partitions are read side by side and drift apart, as you saw.',
          'Partitions saath-saath padhe jaate hain aur aage-peeche hote hain, jaisa dekha.',
        ),
      ],
      [
        w('Order by timestamp', 'Timestamp se order'),
        w(
          'Timestamps are stored, but readers follow the position in the partition.',
          'Timestamp save hota hai, par readers partition ki position se chalte hain.',
        ),
      ],
    ],
  },
  lesson: w(
    'Choose the key from the rule you must protect. The smallest group that needs order is the right key: too small breaks the rule, too big wastes readers.',
    'Key us rule se chuno jise bachana hai. Sabse chhota group jise order chahiye, wahi sahi key hai: zyada chhoti toh rule tootega, zyada badi toh readers khaali baithenge.',
  ),
})

/* 2 · One match, one partition, one tired reader */
const hot = level({
  id: 'KAF-02',
  story: w(
    'Events are keyed by match. Tonight 70% of them are about the final, so one partition overflows while the others nap.',
    'Events ki key match hai. Aaj 70% events final ke hain, toh ek partition bhar raha hai aur baaki so rahe hain.',
  ),
  goal: w(
    'End with 30 or fewer events waiting. Events of one seat must stay in order. There are 6 partitions, 60 events per tick, and a reader handles 15.',
    'Aakhir mein 30 ya kam events bachein. Ek seat ke events order mein rahein. 6 partitions hain, har tick 60 events, aur ek reader 15 sambhalta hai.',
  ),
  twist: w(
    'Semi-final and final fall on one night: 80 events per tick. Someone suggests simply starting 8 readers.',
    'Semi-final aur final ek hi raat: har tick 80 events. Kisi ne kaha bas 8 readers chala do.',
  ),
  controls: {
    key: choice(w('Partition key', 'Partition key'), 'match', [
      [
        'match',
        w('Match', 'Match'),
        w('All events of the final together.', 'Final ke saare events ek saath.'),
      ],
      [
        'block',
        w('Match and seat block', 'Match aur seat block'),
        w(
          'Splits a match, keeps each seat together.',
          'Match ko baant-ta hai, har seat saath rehti hai.',
        ),
      ],
      ['none', w('No key', 'Koi key nahi'), w('Perfectly even.', 'Bilkul barabar.')],
    ]),
    blocks: number(w('Seat blocks per match', 'Har match ke seat blocks'), [2, 24, 1], 2, {
      help: w('Only used with the block key.', 'Sirf block key ke saath kaam aata hai.'),
    }),
    readers: number(w('Readers', 'Readers'), [1, 8, 1], 4),
  },
  run({ key, blocks, readers }, twist) {
    const total = twist ? 80 : 60
    const matches: [string, number][] = [
      ['final', total * 0.7],
      ...['m2', 'm3', 'm4', 'm5', 'm6'].map((m): [string, number] => [m, (total * 0.3) / 5]),
    ]
    const rate = [0, 0, 0, 0, 0, 0]
    for (const [m, n] of matches) {
      if (key === 'none') for (const p of rate.keys()) rate[p] = (rate[p] ?? 0) + n / 6
      else if (key === 'match') {
        const p = matches.findIndex((x) => x[0] === m)
        rate[p] = (rate[p] ?? 0) + n
      } else
        for (let b = 0; b < blocks; b++) {
          const p = (matches.findIndex((x) => x[0] === m) + b) % 6
          rate[p] = (rate[p] ?? 0) + n / blocks
        }
    }
    // A partition has at most one reader, so readers beyond 6 stay idle.
    const owner = rate.map((_, p) => p % Math.min(readers, 6))
    const wait = [0, 0, 0, 0, 0, 0]
    const worst: number[] = []
    const sum: number[] = []
    const steps = Array.from({ length: 20 }, () => {
      for (const p of wait.keys()) wait[p] = (wait[p] ?? 0) + (rate[p] ?? 0)
      for (let r = 0; r < Math.min(readers, 6); r++) {
        let hands = 15
        const mine = [...wait.keys()]
          .filter((p) => owner[p] === r)
          .sort((a, b) => (wait[b] ?? 0) - (wait[a] ?? 0))
        for (const p of mine) {
          const take = Math.min(hands, wait[p] ?? 0)
          wait[p] = (wait[p] ?? 0) - take
          hands -= take
        }
      }
      worst.push(Math.round(Math.max(...wait)))
      sum.push(Math.round(wait.reduce((a, b) => a + b, 0)))
      return [...wait]
    })
    const idle = Math.max(0, readers - 6)
    const frames: Frame[] = steps.map((s, t) => ({
      say: w(
        `Tick ${t + 1}: ${sum[t]} events wait.${idle ? ` ${idle} readers have nothing to read.` : ''}`,
        `Tick ${t + 1}: ${sum[t]} events wait mein.${idle ? ` ${idle} readers khaali baithe hain.` : ''}`,
      ),
      boards: [
        lanes(
          s.map((n, p) => ({
            name: `Partition ${p}`,
            cells: Array.from({ length: Math.min(12, Math.ceil(n / 20)) }, () =>
              cell('▮', n > 60 ? 'bad' : n > 15 ? 'warn' : 'good'),
            ),
            note: w(
              `${Math.round(n)} waiting · reader ${(owner[p] ?? 0) + 1}`,
              `${Math.round(n)} wait mein · reader ${(owner[p] ?? 0) + 1}`,
            ),
          })),
          w('One block is 20 waiting events', 'Ek block = 20 waiting events'),
        ),
        chart(
          w('Events waiting', 'Wait karte events'),
          t,
          [
            { name: w('All partitions', 'Sab partitions'), points: sum },
            { name: w('Fullest partition', 'Sabse bhara'), points: worst },
          ],
          { name: w('Limit', 'Seema'), value: 30 },
        ),
      ],
    }))
    const end = sum.at(-1) ?? 0
    return {
      frames,
      checks: [
        {
          label: w('30 or fewer events wait at the end', 'Aakhir mein 30 ya kam events'),
          ok: end <= 30,
          got: `${end}`,
          at: first(sum, (n) => n > 30),
        },
        {
          label: w('One seat’s events stay in order', 'Ek seat ke events order mein'),
          ok: key !== 'none',
          at: 0,
        },
        {
          label: w('Every reader has work', 'Har reader ke paas kaam hai'),
          ok: idle === 0,
          got: w(`${idle} idle`, `${idle} khaali`),
          at: 0,
        },
      ],
    }
  },
  solution: [
    { key: 'block', blocks: 5, readers: 5 },
    { key: 'block', blocks: 12, readers: 6 },
  ],
  hints: [
    w(
      'Adding readers does not help a partition that already has one.',
      'Jis partition ka reader hai, usme aur reader jodne se faayda nahi.',
    ),
    w(
      'What is the smallest thing that must stay in order? It is not the whole match.',
      'Sabse chhoti cheez kya hai jise order chahiye? Poora match nahi.',
    ),
  ],
  twistHints: [
    w(
      'Six readers at 15 make 90. You need the 80 spread almost evenly.',
      'Chhe readers × 15 = 90. 80 ko lagbhag barabar baantna hoga.',
    ),
  ],
  why: {
    ask: w('Why did 8 readers not beat 6?', '8 readers 6 se behtar kyun nahi hue?'),
    right: 1,
    options: [
      [
        w('Kafka allows 6 readers only', 'Kafka sirf 6 readers deta hai'),
        w(
          'A group can have more. They just get no partition.',
          'Group mein zyada ho sakte hain. Unhe bas partition nahi milta.',
        ),
      ],
      [
        w(
          'A partition goes to one reader in a group',
          'Ek partition group ke ek hi reader ko milta hai',
        ),
        w(
          'With 6 partitions, readers 7 and 8 wait for someone to leave.',
          '6 partitions hain, toh 7va aur 8va reader kisi ke jaane ka wait karte hain.',
        ),
      ],
      [
        w('More readers slow each other down', 'Zyada readers ek doosre ko slow karte hain'),
        w('The extra ones do nothing at all here.', 'Yahan extra wale kuch karte hi nahi.'),
      ],
    ],
  },
  lesson: w(
    'Partitions set the most readers you can use, and the key sets how even the work is. Adding partitions later changes where keys land, so plan some room.',
    'Partitions tay karte hain ki zyada se zyada kitne readers kaam karenge, aur key tay karti hai kaam kitna barabar bantega. Baad mein partitions badhane par keys ki jagah badal jaati hai, isliye thodi jagah pehle se rakho.',
  ),
})

/* 3 · Deploy night */
const rebalance = level({
  id: 'KAF-03',
  story: w(
    'Each deploy restarts the readers one by one. Every restart makes the whole group stop and share the partitions again. Tickets are late on every release night.',
    'Har deploy readers ko ek-ek karke restart karta hai. Har restart par poora group rukta hai aur partitions phir se baant-ta hai. Release ki raat tickets hamesha late.',
  ),
  goal: w(
    'Keep the backlog at 120 or less through a deploy that starts at tick 6, and clear it by the end. 30 events arrive per tick, a reader handles 12.',
    'Tick 6 se shuru deploy ke dauraan backlog 120 se zyada na ho, aur aakhir tak saaf ho jaaye. Har tick 30 events aate hain, ek reader 12 karta hai.',
  ),
  twist: w(
    'After the deploy, at tick 20, one reader dies for good. Its partitions have to move to someone else soon.',
    'Deploy ke baad tick 20 par ek reader hamesha ke liye gaya. Uske partitions jaldi kisi aur ko milne chahiye.',
  ),
  controls: {
    readers: number(w('Readers', 'Readers'), [2, 6, 1], 3),
    share: choice(w('When the group changes', 'Group badalne par'), 'eager', [
      [
        'eager',
        w('Everyone stops and shares again', 'Sab ruk kar phir baantein'),
        w('Stop-the-world, 3 ticks.', 'Sabka kaam 3 tick band.'),
      ],
      [
        'sticky',
        w('Only moved partitions stop', 'Sirf hatne wale partitions rukein'),
        w('Cooperative rebalancing.', 'Cooperative rebalancing.'),
      ],
    ]),
    fixed: toggle(
      w('Keep a reader’s place while it restarts', 'Restart ke dauraan reader ki jagah rakho'),
      {
        help: w(
          'Static membership: nothing moves if it is back before the timeout.',
          'Static membership: timeout se pehle laut aaye toh kuch nahi hilta.',
        ),
      },
    ),
    timeout: number(
      w('Call a silent reader gone after', 'Chup reader ko itne tick baad gaya maano'),
      [1, 16, 1],
      10,
      { unit: 'ticks' },
    ),
  },
  run({ readers, share, fixed, timeout }, twist) {
    const wait: number[] = []
    const work: number[] = []
    let backlog = 0
    let pause = 0
    const frames: Frame[] = []
    const steps = Array.from({ length: 40 }, (_, t) => {
      const turn = Math.floor((t - 6) / 3)
      const inside = t >= 6 && turn < readers
      const down = inside && (t - 6) % 3 < 2
      const dead = twist && t >= 20
      // Without a kept place, leaving and returning are both group changes.
      if (inside && (t - 6) % 3 === 0 && !fixed) pause = Math.max(pause, 3)
      if (inside && fixed && timeout < 2 && (t - 6) % 3 === 1) pause = Math.max(pause, 3)
      if (twist && t === 20 + timeout) pause = Math.max(pause, 3)
      // Until the group notices, the dead reader's share of partitions stands still.
      const unnoticed = dead && t < 20 + timeout
      const alive = readers - (down ? 1 : 0) - (dead ? 1 : 0)
      const active = pause > 0 ? (share === 'eager' ? 0 : Math.max(0, alive - 1)) : alive
      if (pause > 0) pause--
      const reach = unnoticed ? 30 * (1 - 1 / readers) : 30
      backlog += 30
      const done = Math.min(
        active * 12,
        unnoticed ? Math.max(0, Math.min(backlog, reach)) : backlog,
      )
      backlog -= done
      wait.push(Math.round(backlog))
      work.push(Math.round(done))
      return { down: down ? turn : -1, dead, active, unnoticed }
    })
    for (const [t, s] of steps.entries())
      frames.push({
        say:
          s.active === 0
            ? w(
                `Tick ${t}: the whole group stops to share partitions.`,
                `Tick ${t}: partitions baantne ke liye poora group ruka.`,
              )
            : s.unnoticed
              ? w(
                  `Tick ${t}: a reader is dead and nobody knows yet.`,
                  `Tick ${t}: ek reader mar chuka hai, kisi ko pata nahi.`,
                )
              : s.down >= 0
                ? w(
                    `Tick ${t}: reader ${s.down + 1} restarts. ${wait[t]} events wait.`,
                    `Tick ${t}: reader ${s.down + 1} restart ho raha hai. ${wait[t]} events wait mein.`,
                  )
                : w(
                    `Tick ${t}: ${wait[t]} events wait.`,
                    `Tick ${t}: ${wait[t]} events wait mein.`,
                  ),
        boards: [
          graph(
            [
              node('topic', 14, 50, 'Topic', {
                size: 3,
                value: w(`${wait[t]} waiting`, `${wait[t]} wait mein`),
                tone: (wait[t] ?? 0) > 120 ? 'bad' : 'info',
              }),
              ...Array.from({ length: readers }, (_, i) =>
                node(
                  `r${i}`,
                  i % 2 ? 84 : 54,
                  14 + (i * 74) / Math.max(1, readers - 1),
                  `Reader ${i + 1}`,
                  {
                    size: 1,
                    tone:
                      s.down === i || (s.dead && i === readers - 1)
                        ? 'off'
                        : s.active === 0
                          ? 'warn'
                          : 'good',
                    value:
                      s.dead && i === readers - 1
                        ? w('gone', 'gaya')
                        : s.down === i
                          ? w('restarting', 'restart')
                          : s.active === 0
                            ? w('stopped', 'ruka')
                            : w('reading', 'padh raha'),
                  },
                ),
              ),
            ],
            Array.from({ length: readers }, (_, i) =>
              edge('topic', `r${i}`, {
                flow: s.active > 0 && s.down !== i && !(s.dead && i === readers - 1),
              }),
            ),
          ),
          chart(
            w('Backlog', 'Backlog'),
            t,
            [
              { name: w('Events waiting', 'Wait karte events'), points: wait },
              { name: w('Handled', 'Ho gaye'), points: work },
            ],
            { name: w('Limit', 'Seema'), value: 120 },
          ),
        ],
      })
    const peak = Math.max(...wait)
    const end = wait.at(-1) ?? 0
    return {
      frames,
      checks: [
        {
          label: w('Backlog never above 120', 'Backlog kabhi 120 se upar nahi'),
          ok: peak <= 120,
          got: `${peak}`,
          at: first(wait, (n) => n > 120),
        },
        {
          label: w('Backlog is clear at the end', 'Aakhir mein backlog saaf'),
          ok: end <= 30,
          got: `${end}`,
          at: 39,
        },
        {
          label: w('At most 5 readers', 'Zyada se zyada 5 readers'),
          ok: readers <= 5,
          got: `${readers}`,
          at: 0,
        },
      ],
    }
  },
  solution: [
    { readers: 4, share: 'sticky', fixed: true, timeout: 10 },
    { readers: 5, share: 'sticky', fixed: true, timeout: 3 },
  ],
  hints: [
    w(
      'Watch for ticks where all readers stop, even the healthy ones.',
      'Woh ticks dekho jab saare readers rukte hain, theek wale bhi.',
    ),
    w(
      'A restart takes 2 ticks. If the group waits that long, nothing needs to move.',
      'Restart 2 tick leta hai. Group itna ruk jaaye toh kuch hilane ki zaroorat nahi.',
    ),
  ],
  twistHints: [
    w(
      'A long timeout forgives restarts and hides deaths. How long does a restart really need?',
      'Lamba timeout restart maaf karta hai aur maut chhupata hai. Restart ko sach mein kitna chahiye?',
    ),
  ],
  why: {
    ask: w('What is the price of a long timeout?', 'Lambe timeout ki keemat kya hai?'),
    right: 2,
    options: [
      [
        w('Restarts take longer', 'Restart zyada samay lete hain'),
        w('A restart takes the same 2 ticks.', 'Restart wahi 2 tick leta hai.'),
      ],
      [
        w('Events get lost', 'Events kho jaate hain'),
        w(
          'They wait safely in the partition. They are late, not lost.',
          'Woh partition mein safe hain. Late hain, khoye nahi.',
        ),
      ],
      [
        w('A dead reader is noticed late', 'Mara hua reader der se pata chalta hai'),
        w(
          'Its partitions stand still until the timeout ends.',
          'Timeout khatam hone tak uske partitions ruke rehte hain.',
        ),
      ],
    ],
  },
  lesson: w(
    'Make planned restarts boring: move as little as possible and set the timeout just above a normal restart. Keep spare readers, because catching up needs more speed than keeping up.',
    'Planned restart ko mamooli banao: kam se kam cheezein hilao aur timeout ek normal restart se thoda upar rakho. Extra readers rakho, kyunki barabar aane ke liye barabar chalne se zyada speed chahiye.',
  ),
})

/* 4 · Crash at the worst moment */
const fulfil = level({
  id: 'KAF-04',
  story: w(
    'The ticket sender reads an event, sends the ticket and notes its place in the topic. It crashes at event 3. After the restart, one fan has no ticket.',
    'Ticket sender event padhta hai, ticket bhejta hai aur topic mein apni jagah likhta hai. Event 3 par crash hua. Restart ke baad ek fan ke paas ticket nahi hai.',
  ),
  goal: w(
    'All 6 fans get their ticket, and nobody gets two.',
    'Saare 6 fans ko ticket mile, aur kisi ko do na milein.',
  ),
  twist: w(
    'This time it crashes after sending ticket 3 but before noting it. Later, support replays the topic from event 2 to fix another bug.',
    'Is baar ticket 3 bhejne ke baad par likhne se pehle crash hota hai. Baad mein support ek aur bug ke liye topic ko event 2 se dobara chalata hai.',
  ),
  controls: {
    commit: choice(w('When do you note your place?', 'Apni jagah kab likhoge?'), 'before', [
      [
        'before',
        w('Before sending the ticket', 'Ticket bhejne se pehle'),
        w('Commit, then work.', 'Pehle commit, phir kaam.'),
      ],
      [
        'after',
        w('After sending the ticket', 'Ticket bhejne ke baad'),
        w('Work, then commit.', 'Pehle kaam, phir commit.'),
      ],
    ]),
    memory: choice(
      w('How do you spot an event you already did?', 'Ho chuka event kaise pehchanoge?'),
      'none',
      [
        [
          'none',
          w('You do not', 'Nahi pehchante'),
          w('Send whatever you read.', 'Jo padho, bhej do.'),
        ],
        [
          'ram',
          w('A list in memory', 'Memory mein list'),
          w('Fast. Empty after a restart.', 'Fast. Restart ke baad khaali.'),
        ],
        [
          'saved',
          w('A saved record per ticket', 'Har ticket ka saved record'),
          w('Stored together with the ticket itself.', 'Ticket ke saath hi save hota hai.'),
        ],
      ],
    ),
  },
  run({ commit, memory }, twist) {
    const sent = [0, 0, 0, 0, 0, 0]
    let place = 0
    let ram = new Set<number>()
    const saved = new Set<number>()
    let crashed = false
    let twice = -1
    const frames: Frame[] = []
    const show = (at: number, say: Frame['say']) =>
      frames.push({
        say,
        boards: [
          lanes([
            {
              name: 'Topic',
              cells: sent.map((_, i) =>
                cell(`#${i + 1}`, i === at ? 'info' : i < place ? 'good' : 'idle'),
              ),
              note: w(`noted place: ${place}`, `likhi jagah: ${place}`),
            },
            {
              name: w('Tickets sent', 'Bheji tickets'),
              cells: sent.map((n, i) =>
                cell(`#${i + 1} × ${n}`, n === 1 ? 'good' : n > 1 ? 'bad' : 'idle'),
              ),
            },
            {
              name: w('Remembered', 'Yaad hai'),
              cells: [...(memory === 'ram' ? ram : saved)].map((i) => cell(`#${i + 1}`)),
            },
          ]),
        ],
      })
    show(-1, w('Six tickets to send.', 'Chhe tickets bhejni hain.'))
    const crash = () => {
      crashed = true
      ram = new Set()
      show(
        -1,
        w(
          `Crash! After the restart it goes on from its noted place, ${place}.`,
          `Crash! Restart ke baad likhi jagah ${place} se aage badhta hai.`,
        ),
      )
    }
    const read = () => {
      while (place < 6) {
        const i = place
        const boom = !crashed && i === 2
        if (commit === 'before') place = i + 1
        if (boom && !twist) {
          crash()
          continue
        }
        const known = memory === 'ram' ? ram.has(i) : memory === 'saved' && saved.has(i)
        if (!known) {
          sent[i] = (sent[i] ?? 0) + 1
          if (memory === 'ram') ram.add(i)
          if (memory === 'saved') saved.add(i)
          if ((sent[i] ?? 0) > 1 && twice < 0) twice = frames.length
        }
        show(
          i,
          known
            ? w(
                `Ticket ${i + 1} was already sent. Skip it.`,
                `Ticket ${i + 1} pehle hi ja chuki. Chhodo.`,
              )
            : w(
                `Ticket ${i + 1} is sent${(sent[i] ?? 0) > 1 ? ' again' : ''}.`,
                `Ticket ${i + 1} ${(sent[i] ?? 0) > 1 ? 'phir se ' : ''}bheji.`,
              ),
        )
        if (boom && twist) {
          crash()
          continue
        }
        place = Math.max(place, i + 1)
      }
    }
    read()
    if (twist) {
      place = 1
      show(
        -1,
        w('Support moves the place back to event 2.', 'Support ne jagah wapas event 2 par kar di.'),
      )
      read()
    }
    const none = sent.indexOf(0)
    return {
      frames,
      checks: [
        {
          label: w('Every fan has a ticket', 'Har fan ke paas ticket hai'),
          ok: none < 0,
          ...(none >= 0 && { got: w(`Fan ${none + 1} has none`, `Fan ${none + 1} ke paas nahi`) }),
          at: frames.length - 1,
        },
        {
          label: w('Nobody gets two', 'Kisi ko do nahi mili'),
          ok: twice < 0,
          got: `${Math.max(...sent)}×`,
          at: Math.max(0, twice),
        },
      ],
    }
  },
  solution: [
    { commit: 'after', memory: 'none' },
    { commit: 'after', memory: 'saved' },
  ],
  hints: [
    w(
      'The noted place says “done up to here”. When is that true?',
      'Likhi hui jagah kehti hai “yahan tak ho gaya”. Ye kab sach hai?',
    ),
  ],
  twistHints: [
    w(
      'The crash wipes the memory, and the replay repeats old events. What survives both?',
      'Crash memory mita deta hai, aur replay purane events dohraata hai. Dono ke baad kya bachta hai?',
    ),
  ],
  why: {
    ask: w(
      'Commit after the work means an event can be read twice. Why is that the better risk?',
      'Kaam ke baad commit karne se event do baar padha ja sakta hai. Phir bhi ye behtar kyun?',
    ),
    right: 1,
    options: [
      [
        w('It never really happens', 'Aisa sach mein hota nahi'),
        w('It happened in this very replay.', 'Isi replay mein hua.'),
      ],
      [
        w(
          'A repeat can be recognised. A lost event cannot.',
          'Repeat pehchana ja sakta hai. Khoya event nahi.',
        ),
        w(
          'With a saved record the second copy does nothing. A skipped ticket leaves no trace.',
          'Saved record ho toh doosri copy kuch nahi karti. Chhooti ticket ka nishaan bhi nahi rehta.',
        ),
      ],
      [w('It is faster', 'Ye fast hai'), w('Speed is about the same.', 'Speed lagbhag wahi hai.')],
    ],
  },
  lesson: w(
    'Commit after the work and make the work safe to repeat. Kafka can make its own reads and writes exactly-once, but an email or a ticket outside Kafka still needs your own record.',
    'Kaam ke baad commit karo, aur kaam aisa banao jo dohraya ja sake. Kafka apne andar exactly-once de sakta hai, par Kafka ke bahar ki ticket ya email ke liye apna record chahiye.',
  ),
})

export default [keys, hot, rebalance, fulfil]
