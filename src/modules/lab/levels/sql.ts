import { submit } from '../../sql/client'
import type { Issue, Source, Table } from '../../sql/data'
import { type Board, table } from '../boards'
import { type Check, type Frame, level, type Outcome, sql, w } from '../model'

type Cell = string | number | null
type Task = {
  columns: string[]
  data: Source[]
  want: (source: Source) => Cell[][]
}
const rowsOf = (source: Source, name: string) =>
  source.tables.find((t) => t.name === name)?.rows ?? []
const col = (name: string, type: 'INTEGER PRIMARY KEY' | 'INTEGER' | 'TEXT') => ({ name, type })
const tablesOf = (source: Source): Board[] =>
  source.tables.map((t) =>
    table(
      t.columns.map((c) => c.name),
      t.rows.map((cells) => ({ cells: [...cells] })),
      t.name,
    ),
  )

const problems: Record<Issue['code'], ReturnType<typeof w>> = {
  syntax: w(
    'SQLite could not read the query. Check the spelling and column names.',
    'SQLite query samajh nahi paaya. Spelling aur column ke naam dekho.',
  ),
  restricted: w(
    'Only one read-only SELECT on the listed tables is allowed.',
    'Sirf di gayi tables par ek read-only SELECT chalega.',
  ),
  limit: w(
    'The query hit a size or step limit. Make it smaller.',
    'Query size ya steps ki seema par aa gayi. Chhoti karo.',
  ),
  single: w('Write exactly one SELECT.', 'Sirf ek SELECT likho.'),
  timeout: w('The query took too long and was stopped.', 'Query bahut der chali, isliye rok di.'),
  cancelled: w('Stopped.', 'Rok diya.'),
  unavailable: w('SQLite could not start. Run it again.', 'SQLite nahi chala. Phir chalao.'),
}
const same = (a: Cell[] | undefined, b: Cell[] | undefined) =>
  !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i])

/** Runs the learner's SQL on every list with real SQLite and compares rows, order included. */
async function judge(query: string, task: Task, signal: AbortSignal): Promise<Outcome> {
  const reply = await submit(query, task.data, signal)
  if (!reply.ok) {
    const say = problems[reply.error.code]
    const line = reply.error.line
      ? w(` Line ${reply.error.line}.`, ` Line ${reply.error.line}.`)
      : w('', '')
    return {
      frames: [
        {
          say: w(
            `${say.en}${line.en} ${reply.error.detail ?? ''}`.trim(),
            `${say['hi-Latn']}${line['hi-Latn']} ${reply.error.detail ?? ''}`.trim(),
          ),
          boards: task.data[0] ? tablesOf(task.data[0]) : [],
        },
      ],
      checks: [
        {
          label: w('The query runs', 'Query chalti hai'),
          ok: false,
          ...(reply.error.detail && { got: reply.error.detail }),
          at: 0,
        },
      ],
    }
  }
  const frames: Frame[] = []
  const checks: Check[] = [
    { label: w('The query runs', 'Query chalti hai'), ok: true, got: `SQLite ${reply.version}` },
  ]
  const names = reply.tables[0]?.columns.map((c) => c.toLowerCase()) ?? []
  checks.push({
    label: w(`Columns: ${task.columns.join(', ')}`, `Columns: ${task.columns.join(', ')}`),
    ok: names.join() === task.columns.join(),
    got: names.join(', '),
    at: 0,
  })
  for (const [i, source] of task.data.entries()) {
    const got: Table['rows'] = reply.tables[i]?.rows ?? []
    const want = task.want(source)
    const wrong = Array.from({ length: Math.max(got.length, want.length) }, (_, n) => n).find(
      (n) => !same(got[n], want[n]),
    )
    const extra = got.find((row) => !want.some((x) => same(x, row)))
    const missing = want.find((row) => !got.some((x) => same(x, row)))
    const show = (row: Cell[]) => row.map((c) => (c === null ? 'NULL' : c)).join(', ')
    const verdict =
      wrong === undefined
        ? w('Every row matches, in order.', 'Har row sahi, order bhi sahi.')
        : missing
          ? w(`Missing: ${show(missing)}.`, `Gayab: ${show(missing)}.`)
          : extra
            ? w(`Should not be there: ${show(extra)}.`, `Nahi hona chahiye: ${show(extra)}.`)
            : got.length !== want.length
              ? w('Some rows appear more than once.', 'Kuch rows ek se zyada baar hain.')
              : w('Right rows, wrong order.', 'Rows sahi, order galat.')
    const headers = reply.tables[i]?.columns ?? task.columns
    frames.push({
      say: w(`List ${i + 1}: ${verdict.en}`, `List ${i + 1}: ${verdict['hi-Latn']}`),
      boards: [
        table(
          headers.map((h, n) => (headers.indexOf(h) === n ? h : `${h} ${n + 1}`)),
          got.slice(0, 40).map((row) => ({
            cells: [...row],
            tone: want.some((x) => same(x, row)) ? ('good' as const) : ('bad' as const),
          })),
          w(`Your rows · ${got.length}`, `Tumhari rows · ${got.length}`),
        ),
        table(
          task.columns,
          want.map((row) => ({
            cells: [...row],
            tone: got.some((x) => same(x, row)) ? ('idle' as const) : ('warn' as const),
          })),
          w(`Expected · ${want.length}`, `Sahi rows · ${want.length}`),
        ),
        ...tablesOf(source),
      ],
    })
    checks.push({
      label: w(`List ${i + 1} matches`, `List ${i + 1} sahi`),
      ok: wrong === undefined,
      got: verdict,
      at: i,
    })
  }
  return { frames, checks }
}

function queryLevel(
  spec: Omit<Parameters<typeof level>[0], 'controls' | 'run' | 'preview' | 'solution'> & {
    start: string
    tasks: readonly [Task, Task]
    answers: readonly [string, string]
  },
) {
  const { start, tasks, answers, ...rest } = spec
  return level({
    ...rest,
    replaces: true,
    controls: {
      query: sql(
        w('Your query (Ctrl or ⌘ + Enter runs it)', 'Tumhari query (Ctrl ya ⌘ + Enter se chalao)'),
        start,
      ),
    },
    preview: (twist) => {
      const source = tasks[twist ? 1 : 0].data[0]
      return source ? tablesOf(source) : []
    },
    run: ({ query }, twist, signal) =>
      judge(query, tasks[twist ? 1 : 0], signal ?? new AbortController().signal),
    solution: [{ query: answers[0] }, { query: answers[1] }],
  })
}

/* 1 · The rows that NULL hides */
const fans = (rows: Cell[][]): Source => ({
  tables: [
    {
      name: 'fans',
      columns: [
        col('id', 'INTEGER PRIMARY KEY'),
        col('name', 'TEXT'),
        col('city', 'TEXT'),
        col('age', 'INTEGER'),
      ],
      rows,
    },
  ],
})
const fanLists = [
  fans([
    [1, 'Asha', 'Mumbai', 31],
    [2, 'Kabir', 'Pune', 24],
    [3, 'Meera', null, 19],
    [4, 'Ravi', 'Delhi', null],
    [5, 'Zoya', 'Pune', 24],
    [6, 'Dev', 'Mumbai', null],
  ]),
  fans([
    [11, 'Neil', null, null],
    [12, 'Isha', 'Mumbai', 40],
    [13, 'Omar', 'Goa', 52],
    [14, 'Tara', null, 28],
  ]),
  fans([[21, 'Uma', 'Mumbai', 22]]),
]
const gateLists = [
  fans([
    [31, 'Asha', 'Mumbai', 16],
    [32, 'Kabir', 'Pune', 17],
    [33, 'Meera', 'Pune', null],
    [34, 'Ravi', 'Delhi', 44],
    [35, 'Zoya', null, 12],
    [36, 'Dev', 'Mumbai', null],
    [37, 'Lila', 'Goa', 18],
  ]),
  fans([
    [41, 'Neil', 'Goa', 15],
    [42, 'Isha', 'Mumbai', 9],
    [43, 'Omar', 'Goa', null],
    [44, 'Tara', null, 30],
  ]),
]
const age = (v: Cell | undefined) => (typeof v === 'number' ? v : Number.POSITIVE_INFINITY)
const nulls = queryLevel({
  id: 'SQL-01',
  story: w(
    'Travel discounts go to fans from outside Mumbai. Meera never told us her city, and she silently vanished from the list.',
    'Mumbai ke bahar ke fans ko travel discount milta hai. Meera ne apni city nahi batayi, aur woh chupchaap list se gayab ho gayi.',
  ),
  goal: w(
    'Return id and name of every fan not from Mumbai, including fans with no city. Youngest first, unknown ages last, then by id.',
    'Har us fan ka id aur name lao jo Mumbai se nahi hai, jinki city pata nahi woh bhi. Sabse chhoti age pehle, age na ho toh aakhir mein, phir id se.',
  ),
  twist: w(
    'Gate staff now need a different list: fans outside Mumbai, or with no city, who are under 18 or whose age is unknown. Return id and name, ordered by id.',
    'Gate staff ko ab doosri list chahiye: Mumbai ke bahar ke ya bina city wale fans, jo 18 se chhote hain ya jinki age pata nahi. id aur name lao, id ke order mein.',
  ),
  start: "SELECT id, name\nFROM fans\nWHERE city <> 'Mumbai'\nORDER BY age;",
  tasks: [
    {
      columns: ['id', 'name'],
      data: fanLists,
      want: (s) =>
        rowsOf(s, 'fans')
          .filter((r) => r[2] !== 'Mumbai')
          .sort(
            (a, b) =>
              (age(a[3]) === age(b[3]) ? 0 : age(a[3]) - age(b[3])) || Number(a[0]) - Number(b[0]),
          )
          .map((r) => [r[0] ?? null, r[1] ?? null]),
    },
    {
      columns: ['id', 'name'],
      data: gateLists,
      want: (s) =>
        rowsOf(s, 'fans')
          .filter((r) => r[2] !== 'Mumbai' && (r[3] === null || Number(r[3]) < 18))
          .sort((a, b) => Number(a[0]) - Number(b[0]))
          .map((r) => [r[0] ?? null, r[1] ?? null]),
    },
  ],
  answers: [
    "SELECT id, name FROM fans\nWHERE city <> 'Mumbai' OR city IS NULL\nORDER BY age IS NULL, age, id;",
    "SELECT id, name FROM fans\nWHERE (city <> 'Mumbai' OR city IS NULL)\n  AND (age < 18 OR age IS NULL)\nORDER BY id;",
  ],
  hints: [
    w(
      'NULL means “not known”. Is an unknown city different from Mumbai? SQL answers “unknown”, and WHERE keeps only “true”.',
      'NULL yaani “pata nahi”. Kya anjaan city Mumbai se alag hai? SQL kehta hai “pata nahi”, aur WHERE sirf “true” rakhta hai.',
    ),
    w(
      'Ask for it by name: city IS NULL. For sorting, “age IS NULL” is 0 or 1, so it can come first in ORDER BY.',
      'Seedha poocho: city IS NULL. Sort ke liye “age IS NULL” 0 ya 1 hota hai, use ORDER BY mein pehle rakho.',
    ),
  ],
  twistHints: [
    w(
      'AND binds tighter than OR. Put brackets around each “or”.',
      'AND, OR se pehle judta hai. Har “ya” ko bracket mein rakho.',
    ),
  ],
  why: {
    ask: w("Why did city <> 'Mumbai' lose Meera?", "city <> 'Mumbai' se Meera kyun gayab hui?"),
    right: 1,
    options: [
      [
        w('NULL counts as Mumbai', 'NULL ko Mumbai maana gaya'),
        w(
          'It is not equal to anything, not even to another NULL.',
          'Woh kisi ke barabar nahi, doosre NULL ke bhi nahi.',
        ),
      ],
      [
        w(
          'Comparing with NULL gives unknown, not true',
          'NULL se comparison “pata nahi” deta hai, true nahi',
        ),
        w(
          'WHERE keeps a row only when the condition is true.',
          'WHERE row tabhi rakhta hai jab shart true ho.',
        ),
      ],
      [
        w('<> works on numbers only', '<> sirf numbers par chalta hai'),
        w(
          'It works on text too. Kabir from Pune was found.',
          'Text par bhi chalta hai. Pune ka Kabir mila tha.',
        ),
      ],
    ],
  },
  lesson: w(
    'Whenever a column can be NULL, decide what unknown should mean and write it down with IS NULL. Order is never free either: say it with ORDER BY.',
    'Jis column mein NULL aa sakta hai, wahan tay karo ki “pata nahi” ka kya matlab hai aur IS NULL se likho. Order bhi apne aap nahi milta: ORDER BY se batao.',
  ),
})

/* 3 · Money counted twice */
const sales = (stands: Cell[][], tickets: Cell[][], payments: Cell[][]): Source => ({
  tables: [
    {
      name: 'stands',
      columns: [col('id', 'INTEGER PRIMARY KEY'), col('name', 'TEXT')],
      rows: stands,
    },
    {
      name: 'tickets',
      columns: [
        col('id', 'INTEGER PRIMARY KEY'),
        col('stand_id', 'INTEGER'),
        col('status', 'TEXT'),
      ],
      rows: tickets,
    },
    {
      name: 'payments',
      columns: [
        col('id', 'INTEGER PRIMARY KEY'),
        col('ticket_id', 'INTEGER'),
        col('amount', 'INTEGER'),
      ],
      rows: payments,
    },
  ],
})
const saleLists = [
  sales(
    [
      [1, 'East'],
      [2, 'North'],
      [3, 'West'],
    ],
    [
      [10, 1, 'confirmed'],
      [11, 1, 'confirmed'],
      [12, 2, 'confirmed'],
      [13, 2, 'cancelled'],
    ],
    [
      [1, 10, 300],
      [2, 10, 200],
      [3, 11, 500],
      [4, 12, 900],
      [5, 13, 900],
    ],
  ),
  sales(
    [
      [1, 'Lower'],
      [2, 'Upper'],
    ],
    [
      [20, 1, 'cancelled'],
      [21, 2, 'confirmed'],
    ],
    [
      [1, 20, 400],
      [2, 21, 100],
      [3, 21, 100],
      [4, 21, 100],
    ],
  ),
]
const bigLists = [
  sales(
    [
      [1, 'East'],
      [2, 'North'],
      [3, 'West'],
      [4, 'South'],
    ],
    [
      [30, 1, 'confirmed'],
      [31, 1, 'confirmed'],
      [32, 2, 'confirmed'],
      [33, 3, 'confirmed'],
      [34, 3, 'confirmed'],
      [35, 4, 'cancelled'],
      [36, 4, 'confirmed'],
    ],
    [
      [1, 30, 700],
      [2, 31, 400],
      [3, 32, 1500],
      [4, 33, 200],
      [5, 34, 300],
      [6, 35, 2000],
      [7, 36, 900],
      [8, 36, 300],
    ],
  ),
  sales(
    [
      [1, 'Lower'],
      [2, 'Upper'],
    ],
    [
      [40, 1, 'confirmed'],
      [41, 1, 'confirmed'],
      [42, 2, 'confirmed'],
      [43, 2, 'confirmed'],
    ],
    [
      [1, 40, 600],
      [2, 41, 400],
      [3, 42, 999],
    ],
  ),
]
function revenue(s: Source) {
  return rowsOf(s, 'stands')
    .map(([id, name]) => {
      const sold = rowsOf(s, 'tickets').filter((t) => t[1] === id && t[2] === 'confirmed')
      const ids = sold.map((t) => t[0])
      const sum = rowsOf(s, 'payments')
        .filter((p) => ids.includes(p[1] ?? null))
        .reduce((a, p) => a + Number(p[2]), 0)
      return [name ?? null, sold.length, sum] as [Cell, number, number]
    })
    .sort((a, b) => b[2] - a[2] || String(a[0]).localeCompare(String(b[0])))
}
const grouping = queryLevel({
  id: 'SQL-03',
  story: w(
    'The nightly report says East sold 3 tickets. It sold 2. One fan paid in two parts, and West, which sold nothing, is not in the report at all.',
    'Raat ki report kehti hai East ne 3 tickets bechi. Usne 2 bechi thin. Ek fan ne do hisson mein pay kiya, aur West, jisne kuch nahi becha, report mein hai hi nahi.',
  ),
  goal: w(
    'One row per stand: stand, sold (confirmed tickets) and revenue (their payments). Show 0 for empty stands. Highest revenue first, then by name.',
    'Har stand ki ek row: stand, sold (confirmed tickets) aur revenue (unke payments). Khaali stand par 0. Sabse zyada revenue pehle, phir naam se.',
  ),
  twist: w(
    'The owner only wants stands that sold at least 2 confirmed tickets and earned ₹1000 or more. Same three columns, same order.',
    'Owner ko sirf woh stands chahiye jinhone kam se kam 2 confirmed tickets bechi aur ₹1000 ya zyada kamaya. Wahi teen columns, wahi order.',
  ),
  start:
    "SELECT s.name AS stand, COUNT(*) AS sold, SUM(p.amount) AS revenue\nFROM stands s\nJOIN tickets t ON t.stand_id = s.id\nJOIN payments p ON p.ticket_id = t.id\nWHERE t.status = 'confirmed'\nGROUP BY s.id\nORDER BY revenue DESC, stand;",
  tasks: [
    { columns: ['stand', 'sold', 'revenue'], data: saleLists, want: revenue },
    {
      columns: ['stand', 'sold', 'revenue'],
      data: bigLists,
      want: (s) => revenue(s).filter((r) => r[1] >= 2 && r[2] >= 1000),
    },
  ],
  answers: [
    "SELECT s.name AS stand, COUNT(DISTINCT t.id) AS sold, COALESCE(SUM(p.amount), 0) AS revenue\nFROM stands s\nLEFT JOIN tickets t ON t.stand_id = s.id AND t.status = 'confirmed'\nLEFT JOIN payments p ON p.ticket_id = t.id\nGROUP BY s.id\nORDER BY revenue DESC, stand;",
    "SELECT s.name AS stand, COUNT(DISTINCT t.id) AS sold, SUM(p.amount) AS revenue\nFROM stands s\nJOIN tickets t ON t.stand_id = s.id AND t.status = 'confirmed'\nLEFT JOIN payments p ON p.ticket_id = t.id\nGROUP BY s.id\nHAVING COUNT(DISTINCT t.id) >= 2 AND SUM(p.amount) >= 1000\nORDER BY revenue DESC, stand;",
  ],
  hints: [
    w(
      'After the join, a ticket with two payments is two rows. COUNT(*) counts rows, not tickets.',
      'Join ke baad do payments wali ticket do rows ban jaati hai. COUNT(*) rows ginta hai, tickets nahi.',
    ),
    w(
      'A LEFT JOIN keeps West. But a WHERE on t.status throws it out again. Move that condition into the ON.',
      'LEFT JOIN West ko rakhta hai. Par t.status par WHERE use phir hata deta hai. Shart ko ON mein le jao.',
    ),
  ],
  twistHints: [
    w(
      'WHERE looks at single rows before grouping. Which clause looks at a finished group?',
      'WHERE group banne se pehle ek-ek row dekhta hai. Bane hue group ko kaunsa clause dekhta hai?',
    ),
  ],
  why: {
    ask: w(
      'Why put the status condition in ON and not in WHERE?',
      'Status ki shart WHERE ki jagah ON mein kyun?',
    ),
    right: 0,
    options: [
      [
        w(
          'WHERE runs after the join and drops the empty stand',
          'WHERE join ke baad chalta hai aur khaali stand ko hata deta hai',
        ),
        w(
          "West has NULL as status. NULL = 'confirmed' is not true, so the row is lost.",
          "West ka status NULL hai. NULL = 'confirmed' true nahi hota, toh row chali jaati hai.",
        ),
      ],
      [
        w('ON is faster', 'ON fast hai'),
        w(
          'Speed may be the same. The result is not.',
          'Speed barabar ho sakti hai. Result barabar nahi.',
        ),
      ],
      [
        w('WHERE cannot use text', 'WHERE text ke saath nahi chalta'),
        w('It can. It worked in every other mission.', 'Chalta hai. Har mission mein chala hai.'),
      ],
    ],
  },
  lesson: w(
    'Before you sum or count, ask what one row stands for after the joins. Filter rows in WHERE, matches in ON and groups in HAVING.',
    'Sum ya count se pehle poocho: joins ke baad ek row kya hai? Rows WHERE mein filter karo, matches ON mein, groups HAVING mein.',
  ),
})

/* 4 · The best of each group */
const bids = (rows: Cell[][]): Source => ({
  tables: [
    {
      name: 'sales',
      columns: [
        col('id', 'INTEGER PRIMARY KEY'),
        col('stand', 'TEXT'),
        col('buyer', 'TEXT'),
        col('price', 'INTEGER'),
      ],
      rows,
    },
  ],
})
const bidLists = [
  bids([
    [1, 'East', 'Asha', 900],
    [2, 'East', 'Kabir', 900],
    [3, 'East', 'Meera', 700],
    [4, 'East', 'Ravi', 500],
    [5, 'West', 'Zoya', 400],
    [6, 'West', 'Dev', 300],
    [7, 'West', 'Uma', 300],
    [8, 'West', 'Neil', 200],
  ]),
  bids([
    [11, 'North', 'Isha', 100],
    [12, 'South', 'Omar', 800],
    [13, 'South', 'Tara', 800],
    [14, 'South', 'Lila', 800],
  ]),
]
const times = (rows: Cell[][]): Source => ({
  tables: [
    {
      name: 'sales',
      columns: [col('id', 'INTEGER PRIMARY KEY'), col('stand', 'TEXT'), col('minute', 'INTEGER')],
      rows,
    },
  ],
})
const timeLists = [
  times([
    [1, 'East', 4],
    [2, 'West', 5],
    [3, 'East', 9],
    [4, 'East', 10],
    [5, 'West', 30],
    [6, 'East', 42],
  ]),
  times([
    [11, 'South', 90],
    [12, 'North', 3],
    [13, 'North', 1],
  ]),
]
const byStand = (rows: Cell[][]) => {
  const groups = new Map<string, Cell[][]>()
  for (const r of rows) groups.set(String(r[1]), [...(groups.get(String(r[1])) ?? []), r])
  return [...groups].sort((a, b) => a[0].localeCompare(b[0]))
}
const windows = queryLevel({
  id: 'SQL-04',
  story: w(
    'The site wants to show the two best prices in every stand. The query with LIMIT 2 shows two rows for the whole stadium, and it cuts off fans who paid the same.',
    'Site har stand ke do sabse bade prices dikhana chahti hai. LIMIT 2 wali query poore stadium ki do rows deti hai, aur barabar price dene walon ko kaat deti hai.',
  ),
  goal: w(
    'For each stand, return stand, buyer and price for the two highest prices. Everyone who paid one of those prices is listed. Order by stand, price from high to low, then buyer.',
    'Har stand ke do sabse bade prices ke liye stand, buyer aur price lao. Jisne bhi inme se koi price diya, woh list mein ho. Order: stand, price bade se chhota, phir buyer.',
  ),
  twist: w(
    'New table, new question: when did sales go quiet? Return stand, minute and gap, the minutes since the previous sale in the same stand. The first sale has no gap (NULL). Order by stand, then minute.',
    'Nayi table, naya sawaal: sales kab thandi padi? stand, minute aur gap lao, yaani usi stand ki pichli sale se kitne minute hue. Pehli sale ka gap NULL. Order: stand, phir minute.',
  ),
  start: 'SELECT stand, buyer, price\nFROM sales\nORDER BY price DESC\nLIMIT 2;',
  tasks: [
    {
      columns: ['stand', 'buyer', 'price'],
      data: bidLists,
      want: (s) =>
        byStand(rowsOf(s, 'sales')).flatMap(([stand, rows]) => {
          const top = [...new Set(rows.map((r) => Number(r[3])))].sort((a, b) => b - a).slice(0, 2)
          return rows
            .filter((r) => top.includes(Number(r[3])))
            .sort((a, b) => Number(b[3]) - Number(a[3]) || String(a[2]).localeCompare(String(b[2])))
            .map((r) => [stand, r[2] ?? null, r[3] ?? null])
        }),
    },
    {
      columns: ['stand', 'minute', 'gap'],
      data: timeLists,
      want: (s) =>
        byStand(rowsOf(s, 'sales')).flatMap(([stand, rows]) => {
          const minutes = rows.map((r) => Number(r[2])).sort((a, b) => a - b)
          return minutes.map((m, i) => [stand, m, i ? m - (minutes[i - 1] ?? 0) : null])
        }),
    },
  ],
  answers: [
    'WITH ranked AS (\n  SELECT stand, buyer, price,\n    DENSE_RANK() OVER (PARTITION BY stand ORDER BY price DESC) AS place\n  FROM sales\n)\nSELECT stand, buyer, price\nFROM ranked\nWHERE place <= 2\nORDER BY stand, price DESC, buyer;',
    'SELECT stand, minute,\n  minute - LAG(minute) OVER (PARTITION BY stand ORDER BY minute) AS gap\nFROM sales\nORDER BY stand, minute;',
  ],
  hints: [
    w(
      'DENSE_RANK() OVER (PARTITION BY stand ORDER BY price DESC) numbers the prices inside each stand. Equal prices share a number.',
      'DENSE_RANK() OVER (PARTITION BY stand ORDER BY price DESC) har stand ke andar prices ko number deta hai. Barabar price ko ek hi number.',
    ),
    w(
      'A window result cannot be used in WHERE directly. Name it in a WITH query first, then filter.',
      'Window ka result seedha WHERE mein nahi chalta. Pehle WITH query mein naam do, phir filter karo.',
    ),
  ],
  twistHints: [
    w(
      'LAG(minute) reads the row before this one. Which rows count as “before”? The PARTITION BY decides.',
      'LAG(minute) is row se pehle wali row padhta hai. “Pehle” kaun si? Ye PARTITION BY tay karta hai.',
    ),
  ],
  why: {
    ask: w(
      'What can a window function do that GROUP BY cannot?',
      'Window function kya kar sakta hai jo GROUP BY nahi?',
    ),
    right: 2,
    options: [
      [w('Add up numbers', 'Numbers jodna'), w('Both can do that.', 'Dono kar sakte hain.')],
      [
        w('Work on several stands', 'Kai stands par kaam karna'),
        w('Both can do that too.', 'Ye bhi dono karte hain.'),
      ],
      [
        w('Look at a group and still keep every row', 'Group dekhna aur phir bhi har row rakhna'),
        w(
          'GROUP BY folds a group into one row. A window leaves the rows in place.',
          'GROUP BY group ko ek row bana deta hai. Window rows ko wahin rehne deta hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'ROW_NUMBER never ties, RANK leaves gaps after a tie, DENSE_RANK does not. Decide what should happen to equals before you pick one.',
    'ROW_NUMBER mein kabhi barabari nahi, RANK barabari ke baad gap chhodta hai, DENSE_RANK nahi. Chunne se pehle tay karo ki barabar walon ka kya ho.',
  ),
})

export default [nulls, grouping, windows]
