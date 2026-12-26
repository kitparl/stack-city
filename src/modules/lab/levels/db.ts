import { cell, lanes, table } from '../boards'
import { assign, choice, type Frame, level, number, toggle, w } from '../model'

/* 1 · When the index loses */
const plans = level({
  id: 'DB-01',
  story: w(
    'Someone added an index for every query. Inserts got slower, and one report became ten times slower than before the index existed.',
    'Kisi ne har query ke liye index laga diya. Inserts slow ho gaye, aur ek report index se pehle ke mukable das guna slow ho gayi.',
  ),
  goal: w(
    'The table has 1,000 pages of 50 rows. Keep all three queries under 2,100 page reads together, with at most 4 extra writes per insert.',
    'Table mein 1,000 pages hain, har ek mein 50 rows. Teenon queries milkar 2,100 page reads se kam mein hon, aur har insert par zyada se zyada 4 extra writes.',
  ),
  twist: w(
    'The match moved to a bigger city. The “city and day” query used to find 250 rows. Now it finds 6,000.',
    'Match badi city mein chala gaya. “City aur day” wali query pehle 250 rows laati thi. Ab 6,000 laati hai.',
  ),
  controls: {
    plan: assign(
      w('How should each query run?', 'Har query kaise chale?'),
      [
        ['one', w('Find one ticket by ID', 'ID se ek ticket'), w('1 row', '1 row')],
        [
          'status',
          w('Count confirmed tickets', 'Confirmed tickets gino'),
          w('30,000 rows', '30,000 rows'),
        ],
        [
          'day',
          w('Tickets for a city and day', 'Ek city aur din ki tickets'),
          w('250 rows, later 6,000', '250 rows, baad mein 6,000'),
        ],
      ],
      [
        ['index', w('Index, then open each row', 'Index, phir har row kholo')],
        ['scan', w('Read the whole table', 'Poori table padho')],
        ['cover', w('Index that holds the answer', 'Index jismein jawab hi ho')],
      ],
      'index',
    ),
  },
  run({ plan }, twist) {
    const rows = { one: 1, status: 30_000, day: twist ? 6_000 : 250 }
    const names = {
      one: w('One ticket by ID', 'ID se ek ticket'),
      status: w('Confirmed count', 'Confirmed ginti'),
      day: w('City and day', 'City aur din'),
    }
    // 3 pages to walk down the tree. Matching rows sit on different pages. A covering index holds 200 entries a page.
    const cost = (q: keyof typeof rows) =>
      ({ scan: 1_000, index: 3 + rows[q], cover: 3 + Math.ceil(rows[q] / 200) })[plan[q]]
    const write = { scan: 0, index: 2, cover: 3 }
    const qs = ['one', 'status', 'day'] as const
    const reads = qs.reduce((sum, q) => sum + cost(q), 0)
    const writes = qs.reduce((sum, q) => sum + write[plan[q]], 0)
    const n = (v: number) => v.toLocaleString('en-IN')
    const worst = [...qs].sort((a, b) => cost(b) - cost(a))[0] ?? 'one'
    const how = {
      scan: w('whole table', 'poori table'),
      index: w('index + rows', 'index + rows'),
      cover: w('covering index', 'covering index'),
    }
    const board = table(
      [
        w('Query', 'Query'),
        w('Rows found', 'Rows mili'),
        w('Plan', 'Plan'),
        w('Page reads', 'Page reads'),
        w('Extra writes', 'Extra writes'),
      ],
      qs.map((q) => ({
        cells: [names[q], n(rows[q]), how[plan[q]], n(cost(q)), write[plan[q]]],
        tone: cost(q) > 1_000 ? ('bad' as const) : ('good' as const),
      })),
    )
    const bar = lanes(
      qs.map((q) => ({
        name: names[q],
        cells: Array.from({ length: Math.min(24, Math.max(1, Math.ceil(cost(q) / 100))) }, () =>
          cell('▮', cost(q) > 1_000 ? 'bad' : 'info'),
        ),
        note: n(cost(q)),
      })),
      w('One block is 100 page reads', 'Ek block = 100 page reads'),
    )
    const frames: Frame[] = [
      { say: w('Three queries on one table.', 'Ek table par teen queries.'), boards: [board] },
      {
        say: w(
          `The most expensive one: ${names[worst].en}, ${n(cost(worst))} page reads.`,
          `Sabse mehngi: ${names[worst]['hi-Latn']}, ${n(cost(worst))} page reads.`,
        ),
        boards: [bar, board],
      },
      {
        say: w(
          `Every insert also updates the indexes: ${writes} extra writes.`,
          `Har insert indexes ko bhi update karta hai: ${writes} extra writes.`,
        ),
        boards: [bar, board],
      },
    ]
    return {
      frames,
      checks: [
        {
          label: w('Under 2,100 page reads in total', 'Kul 2,100 se kam page reads'),
          ok: reads < 2_100,
          got: n(reads),
          at: 1,
        },
        {
          label: w(
            'At most 4 extra writes per insert',
            'Har insert par zyada se zyada 4 extra writes',
          ),
          ok: writes <= 4,
          got: `${writes}`,
          at: 2,
        },
      ],
    }
  },
  solution: [
    { plan: { one: 'index', status: 'scan', day: 'index' } },
    { plan: { one: 'index', status: 'scan', day: 'scan' } },
  ],
  hints: [
    w(
      'An index gives you addresses. You still open one page for almost every row.',
      'Index sirf pata deta hai. Phir bhi lagbhag har row ke liye ek page kholna padta hai.',
    ),
    w(
      '30,000 single visits against 1,000 pages read in a row. Which is less?',
      '30,000 baar alag-alag jaana, ya 1,000 pages ek saath padhna. Kam kya hai?',
    ),
  ],
  twistHints: [
    w(
      'At how many matching rows does the index cost more than reading everything?',
      'Kitni rows milne par index, poori table padhne se mehnga ho jaata hai?',
    ),
  ],
  why: {
    ask: w(
      'The same index went from good to bad. What changed?',
      'Wahi index achhe se bura kaise hua?',
    ),
    right: 1,
    options: [
      [
        w('The table grew', 'Table badi ho gayi'),
        w('The table is still 1,000 pages.', 'Table ab bhi 1,000 pages ki hai.'),
      ],
      [
        w('The query matches far more rows', 'Query mein bahut zyada rows aane lagin'),
        w(
          'An index is worth it when it skips most of the table.',
          'Index tab kaam ka hai jab woh table ka zyadatar hissa chhod de.',
        ),
      ],
      [
        w('The index got old', 'Index purana ho gaya'),
        w('Indexes are updated with every write.', 'Index har write ke saath update hota hai.'),
      ],
    ],
  },
  lesson: w(
    'An index helps when few rows match. Databases estimate this and may ignore your index on purpose. Real costs also depend on caching and on how rows are laid out, so read the query plan.',
    'Index tab madad karta hai jab kam rows milti hain. Database ye andaaza lagata hai aur kabhi jaan-boojhkar index chhod deta hai. Asli kharcha cache aur rows ki jagah par bhi nirbhar hai, isliye query plan padho.',
  ),
})

/* 2 · Two writes, one winner */
const lost = level({
  id: 'DB-02',
  story: w(
    'A fan has ₹100 in the wallet. A ₹20 refund and a ₹50 purchase arrive together. Afterwards the wallet shows ₹50 or ₹120, never ₹70.',
    'Fan ke wallet mein ₹100 hain. ₹20 ka refund aur ₹50 ki khareed ek saath aate hain. Baad mein wallet ₹50 ya ₹120 dikhata hai, ₹70 kabhi nahi.',
  ),
  goal: w(
    'Both changes must count. The wallet ends at ₹70, and nobody gets an error.',
    'Dono badlav ginne chahiye. Wallet ₹70 par khatam ho, aur kisi ko error na mile.',
  ),
  twist: w(
    'New rule, new table: at least one medic must stay on duty. Asha and Kabir are both on duty, and both ask to leave at the same moment. Each request changes only its own row.',
    'Naya rule, nayi table: kam se kam ek medic duty par rahe. Asha aur Kabir dono duty par hain, aur dono ek hi pal mein jaane ko kehte hain. Har request sirf apni row badalti hai.',
  ),
  controls: {
    method: choice(w('How does each request write?', 'Har request kaise likhti hai?'), 'plain', [
      [
        'plain',
        w('Read, think, write back', 'Padho, socho, wapas likho'),
        'SELECT … then UPDATE … SET x = <my value>',
      ],
      [
        'atomic',
        w('Change it in one statement', 'Ek hi statement mein badlo'),
        'UPDATE … SET x = x + 20',
      ],
      [
        'version',
        w('Write only if the row is unchanged', 'Row na badli ho tabhi likho'),
        'UPDATE … WHERE version = 7',
      ],
      ['lock', w('Lock every row you read', 'Jo rows padho unhe lock karo'), 'SELECT … FOR UPDATE'],
      [
        'serial',
        w('Ask the database for full isolation', 'Database se poori isolation maango'),
        'ISOLATION LEVEL SERIALIZABLE',
        'twist',
      ],
    ]),
    retry: toggle(w('Try again if the write is refused', 'Write mana ho toh phir koshish karo')),
  },
  run({ method, retry }, twist) {
    const frames: Frame[] = []
    const log: [who: 'A' | 'B', text: ReturnType<typeof w>, bad?: boolean][] = []
    const names = twist
      ? { A: 'Asha', B: 'Kabir' }
      : { A: w('Refund +20', 'Refund +20'), B: w('Purchase −50', 'Khareed −50') }
    let state = twist ? 2 : 100
    let errors = 0
    let applied = 0
    const add = (who: 'A' | 'B', text: ReturnType<typeof w>, bad = false) => {
      log.push([who, text, bad])
      const lane = (x: 'A' | 'B') => ({
        name: names[x],
        cells: log.map(([y, line, b]) =>
          x === y ? cell(line, b ? 'bad' : 'info') : cell('·', 'off'),
        ),
      })
      frames.push({
        say: text,
        boards: [
          lanes([
            lane('A'),
            lane('B'),
            {
              name: twist ? w('On duty', 'Duty par') : 'Wallet',
              cells: [cell(twist ? `${state}` : `₹${state}`, 'good')],
            },
          ]),
        ],
      })
    }
    const unit = (n: number) => (twist ? `${n}` : `₹${n}`)
    const change = { A: twist ? -1 : 20, B: twist ? -1 : -50 }
    const allowed = (seen: number) => !twist || seen >= 2
    const refuse = (who: 'A' | 'B') =>
      add(who, w('Not allowed: nobody else is on duty.', 'Allowed nahi: duty par aur koi nahi.'))
    const commit = (who: 'A' | 'B') => {
      state += change[who]
      applied++
      add(who, w(`Writes. Now ${unit(state)}.`, `Likha. Ab ${unit(state)}.`), twist && state < 1)
    }
    frames.push({
      say: w('Both requests arrive at once.', 'Dono requests ek saath aati hain.'),
      boards: [
        lanes([
          { name: names.A, cells: [] },
          { name: names.B, cells: [] },
          { name: twist ? w('On duty', 'Duty par') : 'Wallet', cells: [cell(unit(state), 'good')] },
        ]),
      ],
    })
    if (method === 'lock') {
      add('A', w(`Locks and reads ${unit(state)}.`, `Lock kiya, padha ${unit(state)}.`))
      add('B', w('Wants the same rows. Waits.', 'Wahi rows chahiye. Ruka hai.'))
      commit('A')
      add('B', w(`Gets the lock and reads ${unit(state)}.`, `Lock mila, padha ${unit(state)}.`))
      if (allowed(state)) commit('B')
      else refuse('B')
    } else if (method === 'atomic' && !twist) {
      commit('A')
      commit('B')
    } else {
      const seen = state
      add('A', w(`Reads ${unit(seen)}.`, `Padha ${unit(seen)}.`))
      add('B', w(`Reads ${unit(seen)}.`, `Padha ${unit(seen)}.`))
      commit('A')
      if (method === 'plain' && !twist) {
        state = seen + change.B
        applied++
        add(
          'B',
          w(
            `Writes ${unit(state)} from its old copy. The refund is gone.`,
            `Purani copy se ${unit(state)} likha. Refund gayab.`,
          ),
          true,
        )
      } else if ((method === 'version' && !twist) || method === 'serial') {
        // In the medic case each request changes its own row, so a row version sees no conflict. Full isolation does.
        add(
          'B',
          w(
            'Refused: something it read has changed.',
            'Mana hua: jo padha tha woh badal chuka hai.',
          ),
          !retry,
        )
        if (retry) {
          add(
            'B',
            w(`Tries again and reads ${unit(state)}.`, `Phir koshish, padha ${unit(state)}.`),
          )
          if (allowed(state)) commit('B')
          else refuse('B')
        } else errors++
      } else commit('B')
    }
    return {
      frames,
      checks: twist
        ? [
            {
              label: w('At least one medic stays on duty', 'Kam se kam ek medic duty par hai'),
              ok: state >= 1,
              got: `${state}`,
              at: frames.length - 1,
            },
            {
              label: w('One of them can go home', 'Dono mein se ek ghar ja sakta hai'),
              ok: applied >= 1,
              at: frames.length - 1,
            },
            {
              label: w('Nobody sees a database error', 'Kisi ko database error nahi dikhta'),
              ok: errors === 0,
              at: frames.length - 1,
            },
          ]
        : [
            {
              label: w('The wallet ends at ₹70', 'Wallet ₹70 par khatam'),
              ok: state === 70,
              got: `₹${state}`,
              at: frames.length - 1,
            },
            {
              label: w('Nobody sees a database error', 'Kisi ko database error nahi dikhta'),
              ok: errors === 0,
              at: frames.length - 1,
            },
          ],
    }
  },
  solution: [
    { method: 'atomic', retry: false },
    { method: 'serial', retry: true },
  ],
  hints: [
    w(
      'Between the read and the write, the number you hold can become old.',
      'Padhne aur likhne ke beech, tumhare haath ka number purana ho sakta hai.',
    ),
    w(
      'Either let the database do the maths, or make sure nobody moved the row meanwhile.',
      'Ya toh hisaab database ko karne do, ya pakka karo ki beech mein row kisi ne nahi badli.',
    ),
  ],
  twistHints: [
    w(
      'They write different rows, so nothing collides. The rule lives in what they both read.',
      'Dono alag rows likhte hain, isliye takraav nahi dikhta. Rule us cheez mein hai jo dono ne padhi.',
    ),
  ],
  why: {
    ask: w(
      'A version check saved the wallet but not the medics. Why?',
      'Version check ne wallet bachaya, medics nahi. Kyun?',
    ),
    right: 2,
    options: [
      [
        w('Medics were too fast', 'Medics bahut tez the'),
        w('The timing was the same in both stories.', 'Dono kahaniyon mein timing ek jaisi thi.'),
      ],
      [
        w('Versions only work for money', 'Version sirf paise par chalta hai'),
        w(
          'They work on any row, one row at a time.',
          'Kisi bhi row par chalta hai, ek baar mein ek row.',
        ),
      ],
      [
        w('Each one changed a different row', 'Har ek ne alag row badli'),
        w(
          'No row changed twice. The rule spans both rows. This is called write skew.',
          'Koi row do baar nahi badli. Rule dono rows par hai. Ise write skew kehte hain.',
        ),
      ],
    ],
  },
  lesson: w(
    'Lost update: two writes to one row. Use one statement, a version or a lock. Write skew: a rule across rows. Lock what you read, or use serializable and be ready to retry.',
    'Lost update: ek row par do writes. Ek statement, version ya lock lo. Write skew: kai rows ka rule. Jo padha use lock karo, ya serializable lo aur retry ke liye taiyaar raho.',
  ),
})

/* 3 · Back to just before the mistake */
const restore = level({
  id: 'DB-03',
  story: w(
    'At log position 120 a wrong script took ₹50 from the match fund. It should hold ₹100. You have backups and the log of every change.',
    'Log position 120 par ek galat script ne match fund se ₹50 kaat liye. Usme ₹100 hone chahiye. Tumhare paas backups hain aur har badlav ka log.',
  ),
  goal: w(
    'Restore the fund to exactly ₹100, without the mistake, within 30 minutes.',
    'Fund ko theek ₹100 par wapas lao, bina galti ke, 30 minute ke andar.',
  ),
  twist: w(
    'The log file for positions 105 to 114 is missing. The +20 at 110 was in it. You cannot replay what you do not have.',
    'Position 105 se 114 ki log file gayab hai. 110 wala +20 usi mein tha. Jo hai hi nahi use replay nahi kar sakte.',
  ),
  controls: {
    backup: choice(w('Start from', 'Shuru karo'), 'wed', [
      [
        'mon',
        w('Monday’s backup', 'Monday ka backup'),
        w('Position 40, fund ₹50', 'Position 40, fund ₹50'),
      ],
      [
        'tue',
        w('Tuesday’s backup', 'Tuesday ka backup'),
        w('Position 100, fund ₹80', 'Position 100, fund ₹80'),
      ],
      [
        'wed',
        w('Wednesday’s backup', 'Wednesday ka backup'),
        w('Position 125, fund ₹50', 'Position 125, fund ₹50'),
      ],
    ]),
    until: number(w('Replay the log up to', 'Log yahan tak chalao'), [100, 140, 1], 140),
    report: choice(
      w('What do you tell the owner?', 'Owner ko kya bataoge?'),
      'done',
      [
        ['done', w('All restored', 'Sab wapas aa gaya')],
        [
          'gap',
          w('Restored up to a point, with a known gap', 'Ek point tak wapas, aage ka hissa gayab'),
          w('Say which positions are missing.', 'Batao kaunsi positions gayab hain.'),
        ],
      ],
      { only: 'twist' },
    ),
  },
  run({ backup, until, report }, twist) {
    const from = {
      mon: { at: 40, fund: 50 },
      tue: { at: 100, fund: 80 },
      wed: { at: 125, fund: 50 },
    }[backup]
    const log = [
      { at: 60, by: 30, note: w('Ticket sales', 'Ticket sales') },
      { at: 110, by: 20, note: w('Sponsor', 'Sponsor') },
      { at: 120, by: -50, note: w('Wrong script', 'Galat script') },
      { at: 130, by: 30, note: w('Late sales', 'Baad ki sales') },
    ]
    const missing = (at: number) => twist && at >= 105 && at <= 114
    let fund = from.fund
    const stop = twist && from.at < 105 ? Math.min(until, 104) : until
    const applied: number[] = []
    const show = (hot: number) => [
      lanes([
        {
          name: 'Log',
          cells: log.map((l) =>
            cell(
              w(
                `${l.at}: ${l.by > 0 ? '+' : '−'}₹${Math.abs(l.by)} ${l.note.en}`,
                `${l.at}: ${l.by > 0 ? '+' : '−'}₹${Math.abs(l.by)} ${l.note['hi-Latn']}`,
              ),
              missing(l.at)
                ? 'off'
                : l.at === hot
                  ? 'info'
                  : applied.includes(l.at)
                    ? l.at === 120
                      ? 'bad'
                      : 'good'
                    : 'idle',
            ),
          ),
        },
        {
          name: w('Fund', 'Fund'),
          cells: [cell(`₹${fund}`, fund === (twist ? 80 : 100) ? 'good' : 'warn')],
        },
      ]),
    ]
    const frames: Frame[] = [
      {
        say: w(
          `The backup from position ${from.at} holds ₹${from.fund}.`,
          `Position ${from.at} ke backup mein ₹${from.fund} hain.`,
        ),
        boards: show(-1),
      },
    ]
    for (const l of log) {
      if (l.at <= from.at || l.at > stop) continue
      fund += l.by
      applied.push(l.at)
      frames.push({
        say: w(
          `Replay ${l.at}: ${l.note.en}. Fund ₹${fund}.`,
          `Replay ${l.at}: ${l.note['hi-Latn']}. Fund ₹${fund}.`,
        ),
        boards: show(l.at),
      })
    }
    if (stop < until)
      frames.push({
        say: w(
          'Position 105 is missing. The replay has to stop here.',
          'Position 105 gayab hai. Replay yahin rukega.',
        ),
        boards: show(-1),
      })
    const minutes = 10 + Math.max(0, stop - from.at) / 2
    // The Wednesday backup already contains the mistake, so no replay can remove it.
    const mistake = backup === 'wed' || applied.includes(120)
    const end = frames.length - 1
    return {
      frames,
      checks: [
        {
          label: w('The mistake is not in the result', 'Result mein galti nahi hai'),
          ok: !mistake,
          at: backup === 'wed' ? 0 : end,
        },
        twist
          ? {
              label: w(
                'Everything that can be proven is back: ₹80',
                'Jo saabit ho sakta hai woh sab wapas: ₹80',
              ),
              ok: fund === 80 && !mistake,
              got: `₹${fund}`,
              at: end,
            }
          : {
              label: w('The fund holds ₹100', 'Fund mein ₹100 hain'),
              ok: fund === 100,
              got: `₹${fund}`,
              at: end,
            },
        {
          label: w('Done within 30 minutes', '30 minute mein ho gaya'),
          ok: minutes <= 30,
          got: `${minutes} min`,
          at: 0,
        },
        ...(twist
          ? [
              {
                label: w(
                  'The report is honest about the gap',
                  'Report gap ke baare mein sach bolti hai',
                ),
                ok: report === 'gap',
                at: end,
              },
            ]
          : []),
      ],
    }
  },
  solution: [
    { backup: 'tue', until: 119 },
    { backup: 'tue', until: 104, report: 'gap' },
  ],
  hints: [
    w(
      'A backup taken after the mistake already contains it.',
      'Galti ke baad liya backup mein galti pehle se hai.',
    ),
    w(
      'Replay everything good and stop just before 120.',
      'Saara achha hissa chalao aur 120 se theek pehle ruko.',
    ),
  ],
  twistHints: [
    w(
      'You can prove ₹80. The +20 may be real, but the log that proves it is gone.',
      'Tum ₹80 saabit kar sakte ho. +20 sach ho sakta hai, par use saabit karne wala log gaya.',
    ),
  ],
  why: {
    ask: w(
      'Why not just add the ₹20 by hand and call it restored?',
      '₹20 haath se jodkar “ho gaya” kyun na keh dein?',
    ),
    right: 0,
    options: [
      [
        w('You cannot know what else was in the gap', 'Gap mein aur kya tha, tumhe pata nahi'),
        w(
          'Say what is missing, then rebuild it from bank or sponsor records.',
          'Batao kya gayab hai, phir bank ya sponsor ke records se banao.',
        ),
      ],
      [
        w('The database will not allow it', 'Database hone nahi dega'),
        w('It would. That is what makes it dangerous.', 'Hone dega. Isi liye khatarnaak hai.'),
      ],
      [
        w('It takes too long', 'Bahut samay lagega'),
        w(
          'It takes a second. Being wrong takes longer.',
          'Ek second lagega. Galat hone mein zyada lagta hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'A backup plus an unbroken log lets you return to any moment. Test restores before you need them, watch for gaps in the log, and never report more than you can prove.',
    'Backup aur bina toota log ho toh kisi bhi pal par laut sakte ho. Zaroorat se pehle restore test karo, log ke gap par nazar rakho, aur jitna saabit ho utna hi batao.',
  ),
})

export default [plans, lost, restore]
