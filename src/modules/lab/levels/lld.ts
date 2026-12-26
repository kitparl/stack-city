import { cell, edge, graph, lanes, node, table, type Tone } from '../boards'
import { assign, type Check, choice, type Frame, level, order, toggle, w } from '../model'

/* 1 · Prices that keep changing */
type Rule = 'student' | 'coupon' | 'fee' | 'surge'
const apply: Record<Rule, (price: number) => number> = {
  student: (p) => p * 0.8,
  coupon: (p) => p - 100,
  fee: (p) => p + 30,
  surge: (p) => p * 1.25,
}
const ruleNames = {
  student: w('Student: 20% off', 'Student: 20% kam'),
  coupon: w('Coupon: ₹100 off', 'Coupon: ₹100 kam'),
  fee: w('Service fee: ₹30', 'Service fee: ₹30'),
  surge: w('Festival surge: +25%', 'Festival surge: +25%'),
}
const pricing = level({
  id: 'LLD-01',
  story: w(
    'Checkout works out every ticket price in one long if-else. Each new offer means opening that file again, and last week an edit broke student prices.',
    'Checkout har ticket ka price ek lambe if-else mein nikaalta hai. Har naye offer par wahi file kholni padti hai. Pichle hafte ek edit se student price toot gaya.',
  ),
  goal: w(
    'Percent discounts come first, then the coupon. The service fee is never discounted. The next rule should not need edits to old code.',
    'Pehle percent discount, phir coupon. Service fee par koi discount nahi. Naya rule aaye toh purana code na chhedna pade.',
  ),
  twist: w(
    'Festival week adds a surge of 25%. It raises the base price, so it must run before any discount. Your old prices must not move.',
    'Festival week mein 25% surge laga hai. Ye base price badhata hai, isliye har discount se pehle chalega. Purane prices nahi badalne chahiye.',
  ),
  controls: {
    shape: choice(w('How are the rules written?', 'Rules kaise likhe hain?'), 'ifs', [
      [
        'ifs',
        w('One if-else in Checkout', 'Checkout mein ek if-else'),
        w('Every rule lives in the same file.', 'Har rule ek hi file mein.'),
      ],
      [
        'subclasses',
        w('A subclass per combination', 'Har combination ki subclass'),
        w(
          'StudentCouponTicket, StudentTicket, CouponTicket…',
          'StudentCouponTicket, StudentTicket, CouponTicket…',
        ),
      ],
      [
        'strategies',
        w('A list of small rules', 'Chhote rules ki list'),
        w(
          'Each rule takes a price and returns a price.',
          'Har rule price leta hai aur price lautata hai.',
        ),
      ],
    ]),
    steps: order(w('Order the rules run in', 'Rules kis order mein chalein'), [
      ['fee', ruleNames.fee],
      ['coupon', ruleNames.coupon],
      ['student', ruleNames.student],
      ['surge', ruleNames.surge, undefined, 'twist'],
    ]),
  },
  run({ shape, steps }, twist) {
    const count = twist ? 4 : 3
    const people: { who: string; rules: Rule[]; want: number }[] = twist
      ? [
          { who: 'Asha', rules: ['student', 'coupon', 'fee', 'surge'], want: 930 },
          { who: 'Kabir', rules: ['coupon', 'fee', 'surge'], want: 1180 },
          { who: 'Meera', rules: ['student', 'coupon', 'fee'], want: 730 },
        ]
      : [
          { who: 'Asha', rules: ['student', 'coupon', 'fee'], want: 730 },
          { who: 'Kabir', rules: ['coupon', 'fee'], want: 930 },
          { who: 'Meera', rules: ['student', 'fee'], want: 830 },
        ]
    const bills = people.map((p) => {
      let price = 1000
      const trail = steps
        .filter((s) => p.rules.includes(s))
        .map((s) => {
          price = Math.round(apply[s](price))
          return { rule: s, price }
        })
      return { ...p, trail, price }
    })
    // Files opened to add the next rule, and classes that exist after it.
    const edits = { ifs: 1, subclasses: 0, strategies: 0 }[shape]
    const classes = { ifs: 1, subclasses: 2 ** (count + 1), strategies: count + 2 }[shape]
    const board = (upTo: number) => [
      lanes(
        bills.map((b) => ({
          name: b.who,
          cells: [
            cell('₹1000', 'info'),
            ...b.trail
              .slice(0, upTo)
              .map((s) =>
                cell(
                  w(
                    `${ruleNames[s.rule].en} → ₹${s.price}`,
                    `${ruleNames[s.rule]['hi-Latn']} → ₹${s.price}`,
                  ),
                ),
              ),
            ...(upTo >= 4
              ? [cell(`₹${b.price}`, b.price === b.want ? ('good' as Tone) : 'bad')]
              : []),
          ],
          note: w(`Should pay ₹${b.want}`, `₹${b.want} lagna chahiye`),
        })),
        w('Three fans at checkout', 'Checkout par teen fans'),
      ),
    ]
    const frames: Frame[] = [
      {
        say: w('Every ticket starts at ₹1000.', 'Har ticket ₹1000 se shuru hoti hai.'),
        boards: board(0),
      },
      ...steps.map((s, i) => ({
        say: w(`Step ${i + 1}: ${ruleNames[s].en}.`, `Step ${i + 1}: ${ruleNames[s]['hi-Latn']}.`),
        boards: board(i + 1),
      })),
      {
        say: w(
          `Adding one more rule would open ${edits} old file${edits === 1 ? '' : 's'} and leave ${classes} classes to look after.`,
          `Ek aur rule jodne par ${edits} purani file kholni padegi aur ${classes} classes sambhalni hongi.`,
        ),
        boards: board(9),
      },
    ]
    const wrong = bills.find((b) => b.price !== b.want)
    return {
      frames,
      checks: [
        {
          label: w('Every fan pays the right price', 'Har fan sahi price deta hai'),
          ok: !wrong,
          ...(wrong && {
            got: w(
              `${wrong.who} pays ₹${wrong.price}, not ₹${wrong.want}`,
              `${wrong.who} ₹${wrong.price} de raha hai, ₹${wrong.want} nahi`,
            ),
          }),
          at: frames.length - 1,
        },
        {
          label: w(
            'The next rule needs no edits to old code',
            'Naye rule ke liye purana code na badle',
          ),
          ok: edits === 0,
          got: w(`${edits} old files opened`, `${edits} purani files khulin`),
          at: frames.length - 1,
        },
        {
          label: w('At most 6 classes to look after', 'Zyada se zyada 6 classes'),
          ok: classes <= 6,
          got: `${classes}`,
          at: frames.length - 1,
        },
      ],
    }
  },
  solution: [
    { shape: 'strategies', steps: ['student', 'coupon', 'fee'] },
    { shape: 'strategies', steps: ['surge', 'student', 'coupon', 'fee'] },
  ],
  hints: [
    w(
      'Follow Asha step by step. When does the ₹30 fee get smaller?',
      'Asha ko step by step dekho. ₹30 ki fee kab kam ho jaati hai?',
    ),
    w(
      'Subclasses need one class for every mix. Three yes-or-no rules already make eight.',
      'Subclass mein har mix ki alag class banti hai. Teen haan-ya-na rules se hi aath ban jaati hain.',
    ),
  ],
  twistHints: [
    w(
      'The surge changes the price that the discounts work on. It is new, so it waits at the end of your list.',
      'Discount jis price par lagta hai, surge use badalta hai. Naya hai, isliye tumhari list ke aakhir mein khada hai.',
    ),
  ],
  why: {
    ask: w(
      'Why did the festival rule not break old prices?',
      'Festival rule se purane prices kyun nahi toote?',
    ),
    right: 1,
    options: [
      [
        w('Small classes run faster', 'Chhoti classes fast chalti hain'),
        w(
          'Speed did not change. What changed is how much code you had to open.',
          'Speed wahi hai. Farak ye hai ki kitna code kholna pada.',
        ),
      ],
      [
        w('Each rule only knows price in, price out', 'Har rule sirf price leta aur lautata hai'),
        w(
          'Checkout runs a list. A new rule joins the list and no old rule has to know.',
          'Checkout ek list chalata hai. Naya rule list mein judta hai, purane rules ko pata bhi nahi chalta.',
        ),
      ],
      [
        w('The order of rules does not matter', 'Rules ka order matter nahi karta'),
        w(
          'It does. Fee before discount gave the wrong bill.',
          'Karta hai. Discount se pehle fee lagayi toh bill galat aaya.',
        ),
      ],
    ],
  },
  lesson: w(
    'This is the Strategy pattern: put the part that changes behind one small interface. It pays off when variants really keep coming. The order is still a business rule, so test it.',
    'Ye Strategy pattern hai: jo hissa badalta rehta hai use ek chhote interface ke peeche rakho. Faayda tab hai jab variants sach mein aate rahein. Order ab bhi business rule hai, uska test likho.',
  ),
})

/* 2 · One booking, three listeners */
const notices = level({
  id: 'LLD-02',
  story: w(
    'After a booking, Checkout itself sends the SMS, adds loyalty points and updates the dashboard. The fan waits for all three.',
    'Booking ke baad Checkout khud SMS bhejta hai, loyalty points jodta hai aur dashboard update karta hai. Fan teenon ka wait karta hai.',
  ),
  goal: w(
    'The fan gets an answer within 200 ms. All three jobs still happen exactly once.',
    'Fan ko 200 ms mein jawab mile. Teenon kaam phir bhi ek-ek baar hon.',
  ),
  twist: w(
    'The SMS provider is down for two tries, and the queue delivers one loyalty event twice. Bookings must not suffer, and points must be added once.',
    'SMS provider do tries tak band hai, aur queue ne loyalty event do baar de diya. Booking par asar nahi padna chahiye, aur points ek hi baar judne chahiye.',
  ),
  controls: {
    wiring: choice(
      w('When a booking is saved, Checkout…', 'Booking save hone par Checkout…'),
      'direct',
      [
        [
          'direct',
          w('calls all three services', 'teenon services ko call kare'),
          w('It must know each one by name.', 'Har ek ka naam pata hona chahiye.'),
        ],
        [
          'inline',
          w('fires an event and waits', 'event bheje aur ruke'),
          w('Listeners run before the reply goes out.', 'Listeners reply se pehle chalte hain.'),
        ],
        [
          'queued',
          w('stores an event and replies', 'event save kare aur reply de'),
          w('Listeners read it from a queue later.', 'Listeners baad mein queue se padhte hain.'),
        ],
      ],
    ),
    retry: toggle(w('Retry a failed listener', 'Fail hue listener ko dobara chalao')),
    dedupe: toggle(w('Remember handled event IDs', 'Ho chuke event ki ID yaad rakho'), {
      help: w(
        'A listener skips an event it has already done.',
        'Jo event ho chuka hai, listener use chhod deta hai.',
      ),
    }),
  },
  run({ wiring, retry, dedupe }, twist) {
    const jobs = [
      { id: 'sms', name: 'SMS', ms: 120, fails: twist ? 2 : 0, copies: 1 },
      {
        id: 'points',
        name: w('Loyalty points', 'Loyalty points'),
        ms: 80,
        fails: 0,
        copies: twist && wiring === 'queued' ? 2 : 1,
      },
      { id: 'board', name: w('Dashboard', 'Dashboard'), ms: 60, fails: 0, copies: 1 },
    ]
    const results = jobs.map((job) => {
      const tries = job.fails === 0 ? 1 : retry ? job.fails + 1 : 1
      const works = tries > job.fails
      return { ...job, tries, times: works ? (dedupe ? 1 : job.copies) : 0 }
    })
    const failed = results.some((r) => r.times === 0)
    // Without a queue the reply waits for every try, and an error reaches the fan.
    const wait =
      40 + (wiring === 'queued' ? 0 : results.reduce((sum, r) => sum + r.ms * r.tries, 0))
    const accepted = wiring === 'queued' || !failed
    const board = (step: number) => [
      graph(
        [
          node('fan', 12, 50, 'Asha', {
            size: 1,
            ...(step > 0 && {
              value: accepted
                ? w(`reply in ${wait} ms`, `${wait} ms mein reply`)
                : w('sees an error', 'error dikha'),
            }),
            tone: step > 0 ? (accepted && wait <= 200 ? 'good' : 'bad') : 'idle',
          }),
          node('checkout', 38, 50, 'Checkout', {
            size: 3,
            value: w('booking saved', 'booking saved'),
            tone: 'info',
          }),
          ...results.map((r, i) =>
            node(r.id, 84, 18 + i * 32, r.name, {
              ...(step > i + 1 && {
                value: w(
                  `done ${r.times}× in ${r.tries} tr${r.tries === 1 ? 'y' : 'ies'}`,
                  `${r.tries} try mein ${r.times}× hua`,
                ),
                tone: r.times === 1 ? ('good' as const) : ('bad' as const),
              }),
            }),
          ),
          ...(wiring === 'queued' ? [node('queue', 61, 50, 'Queue', { size: 1 })] : []),
        ],
        [
          edge('fan', 'checkout', { flow: true }),
          ...(wiring === 'queued' ? [edge('checkout', 'queue', { flow: true })] : []),
          ...results.map((r, i) =>
            edge(wiring === 'queued' ? 'queue' : 'checkout', r.id, {
              flow: step === i + 2,
              dashed: wiring === 'queued',
            }),
          ),
        ],
      ),
    ]
    const frames: Frame[] = [
      {
        say: w('Asha’s booking is saved in 40 ms.', 'Asha ki booking 40 ms mein save hui.'),
        boards: board(0),
      },
      {
        say: accepted
          ? w(`Asha hears back after ${wait} ms.`, `Asha ko ${wait} ms baad jawab mila.`)
          : w(
              'A failed SMS turned into a failed booking for Asha.',
              'SMS fail hua aur Asha ko booking fail dikhi.',
            ),
        boards: board(1),
      },
      ...results.map((r, i) => ({
        say: w(
          `${typeof r.name === 'string' ? r.name : r.name.en}: ${r.times === 1 ? 'done once' : r.times === 0 ? 'never happened' : 'happened twice'}.`,
          `${typeof r.name === 'string' ? r.name : r.name['hi-Latn']}: ${r.times === 1 ? 'ek baar hua' : r.times === 0 ? 'hua hi nahi' : 'do baar hua'}.`,
        ),
        boards: board(i + 2),
      })),
    ]
    const off = results.findIndex((r) => r.times !== 1)
    return {
      frames,
      checks: [
        { label: w('The booking succeeds', 'Booking ho jaati hai'), ok: accepted, at: 1 },
        {
          label: w('Reply within 200 ms', '200 ms mein reply'),
          ok: wait <= 200,
          got: `${wait} ms`,
          at: 1,
        },
        {
          label: w('Each job happens exactly once', 'Har kaam theek ek baar hota hai'),
          ok: off < 0,
          got: results
            .map((r) => `${typeof r.name === 'string' ? r.name : r.name.en} ${r.times}×`)
            .join(' · '),
          at: off + 2,
        },
      ],
    }
  },
  solution: [
    { wiring: 'queued', retry: false, dedupe: false },
    { wiring: 'queued', retry: true, dedupe: true },
  ],
  hints: [
    w(
      'Add up the waiting: 40 + 120 + 80 + 60. Which of these must Asha wait for?',
      'Wait jodo: 40 + 120 + 80 + 60. Inme se Asha ko kiska wait karna zaroori hai?',
    ),
    w(
      'An event that is fired inside the request still holds the request.',
      'Request ke andar chalaya gaya event bhi request ko rok kar rakhta hai.',
    ),
  ],
  twistHints: [
    w(
      'A retry fixes the SMS. It cannot fix an event that arrives twice.',
      'Retry se SMS theek hoga. Jo event do baar aaya, woh retry se theek nahi hoga.',
    ),
  ],
  why: {
    ask: w(
      'Points were added once even though the event came twice. Why?',
      'Event do baar aaya, phir bhi points ek baar jude. Kyun?',
    ),
    right: 2,
    options: [
      [
        w('The queue removed the copy', 'Queue ne copy hata di'),
        w(
          'Most queues promise at least once, so copies are normal.',
          'Zyadatar queues “kam se kam ek baar” ka vaada karti hain. Copy aana normal hai.',
        ),
      ],
      [
        w('Checkout sent it only once', 'Checkout ne ek hi baar bheja'),
        w(
          'True, but delivery can still repeat it.',
          'Sahi hai, par delivery mein phir bhi repeat ho sakta hai.',
        ),
      ],
      [
        w('The listener recognised the event ID', 'Listener ne event ID pehchaan li'),
        w(
          'It had already recorded that ID, so the second copy changed nothing.',
          'Woh ID pehle se likhi thi, isliye doosri copy ne kuch nahi badla.',
        ),
      ],
    ],
  },
  lesson: w(
    'This is the Observer idea: the booking announces what happened and does not know who listens. Moving it to a queue frees the fan, and then listeners must cope with repeats and delays.',
    'Ye Observer ka idea hai: booking bas batati hai ki kya hua, kaun sun raha hai ye use nahi pata. Queue se fan free ho jaata hai, par phir listeners ko repeat aur deri sambhalni padti hai.',
  ),
})

/* 3 · A refund that cannot be paid twice */
type RefundState = 'requested' | 'approved' | 'paid' | 'rejected' | 'cancelled'
const stateNames: Record<RefundState, ReturnType<typeof w>> = {
  requested: w('Requested', 'Requested'),
  approved: w('Approved', 'Approved'),
  paid: w('Paid', 'Paid'),
  rejected: w('Rejected', 'Rejected'),
  cancelled: w('Cancelled', 'Cancelled'),
}
const spots: Record<RefundState, [number, number]> = {
  requested: [14, 50],
  approved: [44, 50],
  paid: [82, 20],
  rejected: [82, 80],
  cancelled: [48, 88],
}
const refund = level({
  id: 'LLD-03',
  story: w(
    'A fan pressed Refund twice and got the money twice. The code is a pile of flags: isApproved, isPaid, isRejected. Nobody knows which mix is allowed.',
    'Ek fan ne Refund do baar dabaya aur paisa do baar mila. Code mein flags ka dher hai: isApproved, isPaid, isRejected. Kaunsa mix sahi hai, kisi ko nahi pata.',
  ),
  goal: w(
    'Say where each event leads. Money goes out once, only after approval, and a rejected refund never pays.',
    'Batao har event kahan le jaata hai. Paisa ek hi baar jaaye, sirf approval ke baad, aur rejected refund kabhi pay na ho.',
  ),
  twist: w(
    'Fans can now cancel a refund. Two new timings appear: cancel before the money goes, and cancel just after.',
    'Ab fan refund cancel bhi kar sakta hai. Do nayi timings hain: paisa jaane se pehle cancel, aur jaane ke turant baad cancel.',
  ),
  controls: {
    moves: assign(
      w('Where does each event lead?', 'Har event kahan le jaata hai?'),
      [
        ['approve-requested', w('Approve, while Requested', 'Approve, jab Requested ho')],
        ['pay-requested', w('Pay, while Requested', 'Pay, jab Requested ho')],
        ['pay-approved', w('Pay, while Approved', 'Pay, jab Approved ho')],
        ['pay-paid', w('Pay, while already Paid', 'Pay, jab Paid ho chuka ho')],
        ['reject-approved', w('Reject, while Approved', 'Reject, jab Approved ho')],
        [
          'cancel-approved',
          w('Cancel, while Approved', 'Cancel, jab Approved ho'),
          undefined,
          'twist',
        ],
        ['cancel-paid', w('Cancel, while Paid', 'Cancel, jab Paid ho'), undefined, 'twist'],
        ['pay-cancelled', w('Pay, while Cancelled', 'Pay, jab Cancelled ho'), undefined, 'twist'],
      ],
      [
        ['paid', w('Paid (money goes out)', 'Paid (paisa jaata hai)')],
        ['approved', stateNames.approved],
        ['rejected', stateNames.rejected],
        ['cancelled', stateNames.cancelled, undefined, 'twist'],
        ['no', w('Not allowed', 'Allowed nahi')],
      ],
      'paid',
    ),
  },
  run({ moves }, twist) {
    const tapes = [
      {
        name: w('Normal refund, Pay pressed twice', 'Normal refund, Pay do baar daba'),
        events: ['approve', 'pay', 'pay'],
        end: 'paid',
        money: 1,
      },
      {
        name: w('Pay arrives before approval', 'Approval se pehle Pay aa gaya'),
        events: ['pay', 'approve'],
        end: 'approved',
        money: 0,
      },
      {
        name: w('Rejected after a second look', 'Doosri jaanch mein reject'),
        events: ['approve', 'reject', 'pay'],
        end: 'rejected',
        money: 0,
      },
      ...(twist
        ? [
            {
              name: w('Cancelled, then a late Pay', 'Cancel hua, phir late Pay aaya'),
              events: ['approve', 'cancel', 'pay'],
              end: 'cancelled',
              money: 0,
            },
            {
              name: w('Paid, then a late Cancel', 'Pay hua, phir late Cancel aaya'),
              events: ['approve', 'pay', 'cancel'],
              end: 'paid',
              money: 1,
            },
          ]
        : []),
    ]
    const frames: Frame[] = []
    const checks: Check[] = []
    for (const tape of tapes) {
      let state: RefundState = 'requested'
      let money = 0
      const start = frames.length
      const show = (say: ReturnType<typeof w>, from?: RefundState) =>
        frames.push({
          say,
          boards: [
            graph(
              (Object.keys(spots) as RefundState[])
                .filter((s) => twist || s !== 'cancelled')
                .map((s) =>
                  node(s, spots[s][0], spots[s][1], stateNames[s], {
                    size: s === 'paid' ? 3 : 2,
                    tone: s === state ? (money > tape.money ? 'bad' : 'info') : 'off',
                    ...(s === 'paid' &&
                      money > 0 && { value: w(`money sent ${money}×`, `paisa ${money}× gaya`) }),
                  }),
                ),
              from && from !== state ? [edge(from, state, { flow: true, tone: 'info' })] : [],
              tape.name,
            ),
          ],
        })
      show(w('The refund is Requested.', 'Refund Requested hai.'))
      for (const event of tape.events) {
        const from: RefundState = state
        // An event with no rule for the current state is refused, as a closed table should do.
        const to = (moves as Record<string, string>)[`${event}-${state}`] ?? 'no'
        const said = event.charAt(0).toUpperCase() + event.slice(1)
        if (to !== 'no') {
          state = to as RefundState
          if (to === 'paid') money++
        }
        show(
          to === 'no'
            ? w(
                `${said} is refused. Still ${stateNames[state].en}.`,
                `${said} mana hua. Ab bhi ${stateNames[state].en}.`,
              )
            : w(
                `${said} moves it to ${stateNames[state].en}.`,
                `${said} se ${stateNames[state].en} ho gaya.`,
              ),
          from,
        )
      }
      checks.push({
        label: tape.name,
        ok: state === tape.end && money === tape.money,
        got: w(
          `Ends ${stateNames[state].en}, money sent ${money}×`,
          `Aakhir mein ${stateNames[state].en}, paisa ${money}× gaya`,
        ),
        at: start + tape.events.length,
      })
    }
    return { frames, checks }
  },
  solution: [
    {
      moves: {
        'approve-requested': 'approved',
        'pay-requested': 'no',
        'pay-approved': 'paid',
        'pay-paid': 'no',
        'reject-approved': 'rejected',
      },
    },
    {
      moves: {
        'approve-requested': 'approved',
        'pay-requested': 'no',
        'pay-approved': 'paid',
        'pay-paid': 'no',
        'reject-approved': 'rejected',
        'cancel-approved': 'cancelled',
        'cancel-paid': 'no',
        'pay-cancelled': 'no',
      },
    },
  ],
  hints: [
    w(
      'Play the first tape. What should a second Pay do when the money is already gone?',
      'Pehli tape chalao. Paisa ja chuka hai, toh doosra Pay kya kare?',
    ),
    w(
      'Only one event may lead to Paid. Every other Pay is refused.',
      'Sirf ek event Paid tak le jaaye. Baaki har Pay mana ho.',
    ),
  ],
  twistHints: [
    w(
      'Money that has left cannot be cancelled. That needs a new charge, not a state change.',
      'Jo paisa ja chuka, woh cancel nahi hota. Uske liye naya charge chahiye, state badalna nahi.',
    ),
  ],
  why: {
    ask: w('What stopped the double payment?', 'Do baar payment kisne roka?'),
    right: 0,
    options: [
      [
        w('Paid has no Pay move', 'Paid state mein Pay ka raasta hi nahi'),
        w(
          'The current state decides what is legal, so the second Pay has nowhere to go.',
          'Abhi ki state tay karti hai kya allowed hai. Doosre Pay ke paas jaane ki jagah nahi.',
        ),
      ],
      [
        w('The button was disabled', 'Button band kar diya'),
        w(
          'That helps the fan, but a retry or a second tab still reaches the server.',
          'Fan ke liye theek hai, par retry ya doosra tab phir bhi server tak pahunchta hai.',
        ),
      ],
      [
        w('We added an isPaid flag', 'isPaid flag joda'),
        w(
          'Flags allow impossible mixes, like paid and rejected together.',
          'Flags se namumkin mix bante hain, jaise paid aur rejected dono saath.',
        ),
      ],
    ],
  },
  lesson: w(
    'Name the states, list the legal moves and refuse the rest. In a real system the move and the payment record must be saved together, so two servers cannot both pass the check.',
    'States ke naam rakho, sahi moves likho, baaki mana karo. Asli system mein move aur payment record ek saath save hone chahiye, warna do servers dono check paar kar lenge.',
  ),
})

/* 4 · Fewer layers */
type Part = 'manager' | 'rules' | 'factory' | 'sender' | 'mapper'
const refactor = level({
  id: 'LLD-04',
  story: w(
    'Sending one ticket passes through six classes. New joiners take a week to find where the price is set. Some layers earn their place and some only pass the call along.',
    'Ek ticket bhejne mein chhe classes aati hain. Naye log ko price kahan set hota hai, ye dhoondne mein hafta lagta hai. Kuch layers kaam ki hain, kuch bas call aage badhaati hain.',
  ),
  goal: w(
    'Fold away the layers that add nothing. Keep all behaviour tests green and reach the work in fewer steps.',
    'Jo layers kuch nahi jodti unhe hatao. Saare behaviour tests green rahein aur kaam tak kam steps mein pahuncho.',
  ),
  twist: w(
    'A second SMS vendor joins next month, and both must run side by side. Adding a vendor should touch one place.',
    'Agle mahine doosra SMS vendor aa raha hai, aur dono saath chalenge. Naya vendor jodne par ek hi jagah chhedni pade.',
  ),
  controls: {
    parts: assign(
      w('What happens to each layer?', 'Har layer ka kya karein?'),
      [
        [
          'manager',
          'TicketManager',
          w(
            'Calls TicketService with the same arguments.',
            'Wahi arguments leke TicketService ko call karta hai.',
          ),
        ],
        [
          'rules',
          'PriceRule',
          w('An interface with three rules behind it.', 'Interface, jiske peeche teen rules hain.'),
        ],
        [
          'factory',
          'SenderFactoryProvider',
          w(
            'Builds the factory that builds the one sender.',
            'Us factory ko banata hai jo ek sender banati hai.',
          ),
        ],
        [
          'sender',
          'SmsSender',
          w('An interface with one vendor behind it.', 'Interface, jiske peeche ek hi vendor hai.'),
        ],
        [
          'mapper',
          'TicketMapper',
          w(
            'Turns database rows into tickets and fixes old seat codes.',
            'Database rows ko ticket banata hai aur purane seat codes theek karta hai.',
          ),
        ],
      ],
      [
        ['keep', w('Keep it', 'Rakho')],
        ['fold', w('Fold it into its caller', 'Caller mein mila do')],
      ],
      'keep',
    ),
  },
  run({ parts }, twist) {
    const names: Record<Part, string> = {
      manager: 'TicketManager',
      rules: 'PriceRule',
      factory: 'SenderFactoryProvider',
      sender: 'SmsSender',
      mapper: 'TicketMapper',
    }
    const all: Part[] = ['manager', 'mapper', 'rules', 'factory', 'sender']
    const kept = all.filter((p) => parts[p] === 'keep')
    const steps = kept.length + 1
    // Folding an interface with several users copies its choice into each of them.
    const copies = parts.rules === 'fold' ? 3 : 1
    const vendorPlaces = parts.sender === 'keep' ? 1 : 3
    const lost = parts.mapper === 'fold'
    const chain = ['TicketService', ...kept.map((p) => names[p])]
    const boards = [
      lanes([
        {
          name: w('One ticket travels through', 'Ek ticket ka raasta'),
          cells: chain.map((c) => cell(c, c === 'TicketService' ? 'info' : 'idle')),
          note: w(`${steps} steps`, `${steps} steps`),
        },
      ]),
      table(
        [
          w('Layer', 'Layer'),
          w('Uses behind it', 'Peeche kitne use'),
          w('Own logic', 'Apna logic'),
          w('Now', 'Ab'),
        ],
        all.map((p) => ({
          cells: [
            names[p],
            p === 'rules' ? 3 : p === 'sender' && twist ? 2 : 1,
            p === 'mapper' ? w('yes', 'haan') : w('no', 'nahi'),
            parts[p] === 'keep' ? w('kept', 'rakha') : w('folded', 'milaya'),
          ],
          tone: parts[p] === 'keep' ? ('info' as const) : ('off' as const),
        })),
      ),
    ]
    const frames: Frame[] = [
      { say: w(`The call now takes ${steps} steps.`, `Call ab ${steps} steps leti hai.`), boards },
      {
        say: lost
          ? w(
              'Old seat codes come out wrong. That layer had real work in it.',
              'Purane seat codes galat aa rahe hain. Us layer mein asli kaam tha.',
            )
          : copies > 1
            ? w(
                'The same price choice now sits in 3 callers.',
                'Price ka wahi choice ab 3 callers mein hai.',
              )
            : w('Behaviour tests stay green.', 'Behaviour tests green hain.'),
        boards,
      },
      {
        say: twist
          ? w(
              `The second vendor changes ${vendorPlaces} place${vendorPlaces === 1 ? '' : 's'}.`,
              `Doosre vendor ke liye ${vendorPlaces} jagah badli.`,
            )
          : w('There is one SMS vendor today.', 'Aaj ek hi SMS vendor hai.'),
        boards,
      },
    ]
    return {
      frames,
      checks: [
        { label: w('All behaviour tests pass', 'Saare behaviour tests pass'), ok: !lost, at: 1 },
        {
          label: w('Each decision lives in one place', 'Har faisla ek hi jagah hai'),
          ok: copies === 1,
          got: w(`${copies} place${copies === 1 ? '' : 's'}`, `${copies} jagah`),
          at: 1,
        },
        {
          label: w(
            `At most ${twist ? 4 : 3} steps to the work`,
            `Kaam tak zyada se zyada ${twist ? 4 : 3} steps`,
          ),
          ok: steps <= (twist ? 4 : 3),
          got: `${steps}`,
          at: 0,
        },
        ...(twist
          ? [
              {
                label: w('A new vendor touches one place', 'Naya vendor ek hi jagah chhede'),
                ok: vendorPlaces === 1,
                got: `${vendorPlaces}`,
                at: 2,
              },
            ]
          : []),
      ],
    }
  },
  solution: [
    { parts: { manager: 'fold', rules: 'keep', factory: 'fold', sender: 'fold', mapper: 'keep' } },
    { parts: { manager: 'fold', rules: 'keep', factory: 'fold', sender: 'keep', mapper: 'keep' } },
  ],
  hints: [
    w(
      'Ask of each layer: if it vanished, what would break?',
      'Har layer se poocho: ye gayab ho jaaye toh kya tootega?',
    ),
    w(
      'An interface with one class behind it hides nothing yet. One with three does.',
      'Jis interface ke peeche ek hi class hai, woh abhi kuch nahi chhupata. Teen wala chhupata hai.',
    ),
  ],
  twistHints: [
    w(
      'Something you folded now has a second real use.',
      'Jo tumne mila diya tha, uska ab doosra asli use aa gaya hai.',
    ),
  ],
  why: {
    ask: w('Why keep SmsSender now, but not before?', 'SmsSender ab kyun rakha, pehle kyun nahi?'),
    right: 1,
    options: [
      [
        w('Interfaces are always better', 'Interface hamesha behtar hai'),
        w(
          'Then the earlier design would have been right with all six classes.',
          'Phir toh chhe classes wala pehla design hi sahi hota.',
        ),
      ],
      [
        w('There are now two real vendors', 'Ab sach mein do vendors hain'),
        w(
          'The choice between them has to live somewhere. One interface keeps it in one place.',
          'Dono mein se chunna kahin toh hoga. Ek interface use ek jagah rakhta hai.',
        ),
      ],
      [
        w('It makes calls faster', 'Calls fast ho jaati hain'),
        w(
          'It adds a step. The gain is in changing code, not in running it.',
          'Ek step badhta hai. Faayda code badalne mein hai, chalne mein nahi.',
        ),
      ],
    ],
  },
  lesson: w(
    'Refactoring keeps behaviour and changes shape. Add a layer when a second real use arrives, and remove it when it only passes calls along.',
    'Refactoring mein behaviour wahi rehta hai, shape badalti hai. Layer tab jodo jab doosra asli use aaye. Jo layer bas call aage badhaye, use hatao.',
  ),
})

export default [pricing, notices, refund, refactor]
