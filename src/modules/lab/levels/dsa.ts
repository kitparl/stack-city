import { type Board, cell, edge, graph, lanes, node, table, type Tone } from '../boards'
import { choice, type Frame, level, number, pick, w } from '../model'

/* 1 · Queue or stack */
type Tape = { put?: string; name?: string }[]
const line = level({
  id: 'DSA-01',
  story: w(
    'Fans join a line at the gate, and the gate software calls the next one. Today it calls whoever joined last. The people in front are not happy.',
    'Fans gate par line mein lagte hain aur software agle fan ko bulata hai. Aaj woh usko bulata hai jo sabse baad mein aaya. Aage khade log khush nahi hain.',
  ),
  goal: w(
    'Choose the right structure, then call out the order in which fans leave the line.',
    'Sahi structure chuno, phir batao fans kis order mein line se niklenge.',
  ),
  twist: w(
    'Same screen, new job: the seat editor needs an Undo button. Undo must take back the latest change that is still there.',
    'Wahi screen, naya kaam: seat editor mein Undo button chahiye. Undo ko sabse naya bacha hua badlav wapas lena hai.',
  ),
  controls: {
    shape: choice(w('Which one leaves first?', 'Pehle kaun niklega?'), 'stack', [
      [
        'stack',
        w('The newest', 'Sabse naya'),
        w('A stack: last in, first out.', 'Stack: jo aakhir mein aaya, woh pehle.'),
      ],
      [
        'queue',
        w('The oldest', 'Sabse purana'),
        w('A queue: first in, first out.', 'Queue: jo pehle aaya, woh pehle.'),
      ],
    ]),
    fans: pick(
      w('Tap the fans in the order they leave', 'Fans ko nikalne ke order mein dabao'),
      [
        ['asha', 'Asha'],
        ['kabir', 'Kabir'],
        ['meera', 'Meera'],
        ['ravi', 'Ravi'],
      ],
      4,
      { only: 'base' },
    ),
    edits: pick(
      w(
        'Tap the edits in the order Undo takes them back',
        'Edits ko us order mein dabao jismein Undo unhe wapas lega',
      ),
      [
        ['a', w('Pick seat A1', 'Seat A1 chuni')],
        ['b', w('Pick seat A2', 'Seat A2 chuni')],
        ['c', w('Add parking', 'Parking jodi')],
        ['d', w('Change stand', 'Stand badla')],
      ],
      4,
      { only: 'twist' },
    ),
  },
  run({ shape, fans, edits }, twist) {
    const tape: Tape = twist
      ? [
          { put: 'a', name: 'A1' },
          { put: 'b', name: 'A2' },
          {},
          { put: 'c', name: 'Parking' },
          { put: 'd', name: 'Stand' },
          {},
          {},
          {},
        ]
      : [
          { put: 'asha', name: 'Asha' },
          { put: 'kabir', name: 'Kabir' },
          {},
          { put: 'meera', name: 'Meera' },
          { put: 'ravi', name: 'Ravi' },
          {},
          {},
          {},
        ]
    const names = new Map(tape.flatMap((s) => (s.put && s.name ? [[s.put, s.name] as const] : [])))
    const held: string[] = []
    const left: string[] = []
    let broke = -1
    const show = (hot?: string): Board[] => [
      lanes([
        {
          name: twist ? w('Edits kept', 'Bache hue edits') : w('In the line', 'Line mein'),
          cells: held.map((h) => cell(names.get(h) ?? h, h === hot ? 'info' : 'idle')),
          note: w('oldest → newest', 'purana → naya'),
        },
        {
          name: twist ? w('Taken back', 'Wapas liye') : w('Through the gate', 'Gate ke andar'),
          cells: left.map((h) => cell(names.get(h) ?? h, h === hot ? 'good' : 'idle')),
        },
      ]),
    ]
    const frames: Frame[] = [
      { say: w('Nothing has happened yet.', 'Abhi kuch nahi hua.'), boards: show() },
    ]
    for (const step of tape) {
      if (step.put) {
        held.push(step.put)
        frames.push({
          say: w(`${step.name} goes in.`, `${step.name} andar aaya.`),
          boards: show(step.put),
        })
        continue
      }
      const wanted = twist ? held.at(-1) : held[0]
      const out = shape === 'stack' ? held.pop() : held.shift()
      if (!out) continue
      left.push(out)
      if (out !== wanted && broke < 0) broke = frames.length
      frames.push({
        say:
          out === wanted
            ? w(`${names.get(out)} comes out.`, `${names.get(out)} bahar aaya.`)
            : w(
                `${names.get(out)} comes out, but it should be ${names.get(wanted ?? '')}.`,
                `${names.get(out)} bahar aaya, par ${names.get(wanted ?? '')} aana chahiye tha.`,
              ),
        boards: show(out),
      })
    }
    const said = twist ? edits : fans
    const miss = left.findIndex((id, i) => said[i] !== id)
    return {
      frames,
      checks: [
        {
          label: twist
            ? w('Undo takes back the latest change', 'Undo sabse naya badlav wapas leta hai')
            : w('Nobody is overtaken in the line', 'Line mein koi kisi se aage nahi nikalta'),
          ok: broke < 0,
          at: Math.max(0, broke),
        },
        {
          label: w('Your order matches what really happens', 'Tumhara order asli order jaisa hai'),
          ok: miss < 0,
          got: said.length
            ? said.map((id) => names.get(id) ?? id).join(', ')
            : w('You have not picked an order', 'Tumne order nahi chuna'),
          at: frames.length - 1,
        },
      ],
    }
  },
  solution: [
    { shape: 'queue', fans: ['asha', 'kabir', 'meera', 'ravi'] },
    { shape: 'stack', edits: ['b', 'd', 'c', 'a'] },
  ],
  hints: [
    w(
      'Who has waited longest each time the gate opens?',
      'Har baar gate khulne par sabse zyada der se kaun khada hai?',
    ),
    w(
      'Step through the replay. One fan leaves before two others even arrive.',
      'Replay step karke dekho. Do fans ke aane se pehle ek fan nikal jaata hai.',
    ),
  ],
  twistHints: [
    w(
      'The first Undo comes after only two edits. Which one is on top at that moment?',
      'Pehla Undo sirf do edits ke baad aata hai. Us pal sabse upar kaunsa hai?',
    ),
  ],
  why: {
    ask: w(
      'What decides between a queue and a stack?',
      'Queue ya stack, ye kis baat se tay hota hai?',
    ),
    right: 1,
    options: [
      [
        w('How many items there are', 'Kitne items hain'),
        w(
          'Both take the same time per item at any size.',
          'Kisi bhi size par dono har item mein barabar samay lete hain.',
        ),
      ],
      [
        w('Which item must leave next', 'Agla kaun nikalna chahiye'),
        w(
          'Oldest first is a queue. Newest first is a stack.',
          'Purana pehle toh queue. Naya pehle toh stack.',
        ),
      ],
      [
        w('Which one uses less memory', 'Kismein memory kam lagti hai'),
        w('They hold the same items.', 'Dono mein wahi items rehte hain.'),
      ],
    ],
  },
  lesson: w(
    'Queues are for fairness: gates, jobs, messages. Stacks are for going back: undo, nested calls, the Back button.',
    'Queue insaaf ke liye: gate, jobs, messages. Stack wapas jaane ke liye: undo, nested calls, Back button.',
  ),
})

/* 2 · Too many tickets in one drawer */
const hashes = {
  last: (key: number) => key % 10,
  plain: (key: number) => key,
  mix: (key: number) => (Math.imul(key, 2654435761) >>> 0) >>> 15,
}
const hashing = level({
  id: 'DSA-02',
  story: w(
    'The gate finds a ticket by its drawer number. All the tickets landed in one drawer, so the guard now flips through every single one.',
    'Gate par ticket uske drawer number se milti hai. Saari tickets ek hi drawer mein chali gayin, toh guard ab ek-ek ticket palat raha hai.',
  ),
  goal: w(
    'Spread 12 tickets so that no drawer holds more than 2, with at most 16 drawers.',
    '12 tickets aise phailao ki kisi drawer mein 2 se zyada na ho. Drawers zyada se zyada 16.',
  ),
  twist: w(
    'The printer changed: 16 new ticket numbers, all multiples of 8. Your drawers may bunch up again.',
    'Printer badal gaya: 16 naye ticket numbers, sab 8 ke multiple. Drawers phir se bhar sakte hain.',
  ),
  controls: {
    hash: choice(w('How is the drawer chosen?', 'Drawer kaise chuna jaata hai?'), 'last', [
      ['last', w('Last digit', 'Aakhri digit'), w('131 → 1', '131 → 1')],
      [
        'plain',
        w('The whole number', 'Poora number'),
        w('131 ÷ drawers, take the remainder.', '131 ÷ drawers, jo bache woh drawer.'),
      ],
      [
        'mix',
        w('Scramble the number first', 'Pehle number ko ghumao'),
        w(
          'Mix all digits, then take the remainder.',
          'Saare digits milao, phir jo bache woh drawer.',
        ),
      ],
    ]),
    drawers: number(w('Number of drawers', 'Drawers'), [4, 16, 1], 8),
  },
  run({ hash, drawers }, twist) {
    const keys = twist
      ? Array.from({ length: 16 }, (_, i) => 1000 + i * 8)
      : [101, 111, 121, 131, 201, 211, 221, 231, 301, 311, 321, 331]
    const boxes: number[][] = Array.from({ length: drawers }, () => [])
    const frames: Frame[] = []
    const show = (hot: number): Board[] => [
      lanes(
        boxes.map((b, i) => ({
          name: w(`Drawer ${i}`, `Drawer ${i}`),
          cells: b.map((k) => cell(k, k === hot ? 'info' : b.length > 2 ? 'bad' : 'idle')),
        })),
      ),
    ]
    frames.push({
      say: w(`${keys.length} tickets to file.`, `${keys.length} tickets rakhni hain.`),
      boards: show(-1),
    })
    for (const key of keys) {
      const spot = hashes[hash](key) % drawers
      boxes[spot]?.push(key)
      const n = boxes[spot]?.length ?? 0
      frames.push({
        say: w(
          `Ticket ${key} goes to drawer ${spot}.${n > 1 ? ` That is ${n} in there.` : ''}`,
          `Ticket ${key} drawer ${spot} mein.${n > 1 ? ` Wahan ab ${n} hain.` : ''}`,
        ),
        boards: show(key),
      })
    }
    const longest = Math.max(...boxes.map((b) => b.length))
    // Finding the ticket at place n in a drawer takes n looks.
    const looks = boxes.reduce((sum, b) => sum + (b.length * (b.length + 1)) / 2, 0) / keys.length
    return {
      frames,
      checks: [
        {
          label: w('No drawer holds more than 2', 'Kisi drawer mein 2 se zyada nahi'),
          ok: longest <= 2,
          got: w(`Fullest drawer: ${longest}`, `Sabse bhara drawer: ${longest}`),
          at: frames.length - 1,
        },
        {
          label: w(
            'A ticket is found in 1.5 looks on average',
            'Ticket ausatan 1.5 nazar mein mil jaati hai',
          ),
          ok: looks <= 1.5,
          got: looks.toFixed(1),
          at: frames.length - 1,
        },
      ],
    }
  },
  solution: [
    { hash: 'plain', drawers: 16 },
    { hash: 'plain', drawers: 13 },
  ],
  hints: [
    w('Look at the last digit of every ticket.', 'Har ticket ki aakhri digit dekho.'),
    w(
      'More drawers only help when the rule can reach them.',
      'Zyada drawers tabhi kaam aate hain jab rule un tak pahunche.',
    ),
  ],
  twistHints: [
    w(
      '8 and 16 share a factor, so most drawers can never be reached. Try a count that shares nothing with 8, or scramble.',
      '8 aur 16 mein common factor hai, isliye zyadatar drawers tak koi pahunchta hi nahi. Aisa count lo jo 8 se kuch share na kare, ya number ghumao.',
    ),
  ],
  why: {
    ask: w('16 drawers failed and 13 worked. Why?', '16 drawers fail hue, 13 chal gaye. Kyun?'),
    right: 2,
    options: [
      [
        w('Fewer drawers are faster', 'Kam drawers fast hote hain'),
        w(
          'Fewer drawers usually means fuller ones.',
          'Kam drawers ka matlab aam taur par zyada bhare drawers.',
        ),
      ],
      [
        w('13 is closer to the number of tickets', '13 tickets ki ginti ke kareeb hai'),
        w(
          '16 is exactly the number of tickets, and it still failed.',
          '16 toh theek tickets jitna hai, phir bhi fail hua.',
        ),
      ],
      [
        w('The ticket numbers repeat in steps of 8', 'Ticket numbers 8-8 ke step mein hain'),
        w(
          'With 16 drawers only two remainders exist. 13 shares no factor with 8, so all are reachable.',
          '16 drawers mein sirf do remainder bante hain. 13 ka 8 se koi common factor nahi, toh sab tak pahunch hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'A hash table is fast because the keys spread out, not by magic. Patterns in the keys can defeat a simple rule, so good hash functions scramble first and tables grow when they fill.',
    'Hash table isliye fast hai kyunki keys phailti hain, jaadu se nahi. Keys ka pattern simple rule ko hara sakta hai, isliye achhe hash pehle number ghumate hain aur table bharne par badhti hai.',
  ),
})

/* 3 and 4 share small maps. */
type Road = readonly [string, string, number]
type Spots = Record<string, readonly [number, number]>
const map = (
  spots: Spots,
  roads: readonly Road[],
  tone: (id: string) => Tone,
  path: readonly string[],
  value: (id: string) => string | undefined,
  names: Record<string, string>,
): Board => {
  const on = (a: string, b: string) =>
    path.some((p, i) => (p === a && path[i + 1] === b) || (p === b && path[i + 1] === a))
  return graph(
    Object.entries(spots).map(([id, [x, y]]) => {
      const v = value(id)
      return node(id, x, y, names[id] ?? id, {
        size: id === 'S' || id === 'T' ? 3 : 1,
        tone: tone(id),
        ...(v !== undefined && { value: v }),
      })
    }),
    roads.map(([a, b, n]) =>
      edge(a, b, { label: `${n}`, ...(on(a, b) && { tone: 'good' as const, flow: true }) }),
    ),
  )
}

const metroSpots: Spots = {
  G: [9, 50],
  A: [46, 14],
  B: [28, 80],
  C: [50, 58],
  D: [70, 84],
  E: [66, 40],
  S: [91, 40],
}
const metroNames = {
  G: 'Gate',
  A: 'Airport',
  B: 'Bazaar',
  C: 'Central',
  D: 'Docks',
  E: 'East',
  S: 'Stadium',
}
const metro: Road[] = [
  ['G', 'A', 4],
  ['G', 'B', 2],
  ['A', 'S', 10],
  ['B', 'C', 2],
  ['C', 'E', 1],
  ['C', 'D', 2],
  ['B', 'D', 7],
  ['D', 'S', 3],
]
const near = (roads: readonly Road[], id: string) =>
  roads.flatMap(([a, b, n]) => (a === id ? [[b, n] as const] : b === id ? [[a, n] as const] : []))
const routes = level({
  id: 'DSA-03',
  story: w(
    'Late fans ask the metro app for a route to the stadium. The app always hops to the nearest next station, and it just led a hundred people into a dead end.',
    'Late aaye fans metro app se stadium ka raasta poochte hain. App hamesha sabse paas wale station par bhej deta hai, aur sau log ek dead end mein pahunch gaye.',
  ),
  goal: w(
    'Fans with luggage want the fewest stations. Tap a route on the map, then choose the method that always finds one like it.',
    'Saamaan wale fans ko sabse kam stations chahiye. Map par raasta dabao, phir woh tareeka chuno jo hamesha aisa raasta dhoonde.',
  ),
  twist: w(
    'The match starts in ten minutes. Now only minutes matter. The numbers on the lines are travel times.',
    'Match das minute mein shuru hai. Ab sirf minute matter karte hain. Lines par likhe number travel time hain.',
  ),
  controls: {
    route: pick(
      w('Your route, from Gate to Stadium', 'Tumhara raasta, Gate se Stadium'),
      (['G', 'A', 'B', 'C', 'D', 'E', 'S'] as const).map((id) => [id, metroNames[id]] as const),
    ),
    method: choice(w('How should the app search?', 'App kaise dhoonde?'), 'greedy', [
      [
        'greedy',
        w('Always take the nearest station', 'Hamesha sabse paas wala station'),
        w('Never looks back.', 'Peeche mudkar nahi dekhta.'),
      ],
      [
        'bfs',
        w('Ring by ring (BFS)', 'Ghera dar ghera (BFS)'),
        w('All stations 1 stop away, then 2, then 3.', 'Pehle 1 stop door wale, phir 2, phir 3.'),
      ],
      [
        'dijkstra',
        w('Smallest total time first (Dijkstra)', 'Sabse kam total time pehle (Dijkstra)'),
        w(
          'Always continues from the cheapest place so far.',
          'Hamesha ab tak ki sabse sasti jagah se aage badhta hai.',
        ),
      ],
    ]),
  },
  run({ route, method }, twist) {
    const cost = (path: readonly string[]) =>
      path
        .slice(1)
        .reduce(
          (sum, id, i) =>
            sum + (near(metro, path[i] ?? '').find((n) => n[0] === id)?.[1] ?? Number.NaN),
          0,
        )
    const frames: Frame[] = []
    const from = new Map<string, string>()
    const seen = new Map<string, number>([['G', 0]])
    const done: string[] = []
    const back = (id: string): string[] =>
      id === 'G' ? ['G'] : from.has(id) ? [...back(from.get(id) ?? 'G'), id] : []
    const show = (path: readonly string[]) => [
      map(
        metroSpots,
        metro,
        (id) => (path.includes(id) ? 'info' : done.includes(id) ? 'warn' : 'idle'),
        path,
        (id) =>
          seen.has(id)
            ? method === 'bfs'
              ? `${seen.get(id)} stops`
              : `${seen.get(id)} min`
            : undefined,
        metroNames,
      ),
    ]
    frames.push({
      say: w('Your route on the map.', 'Map par tumhara raasta.'),
      boards: [
        map(
          metroSpots,
          metro,
          (id) => (route.some((r) => r === id) ? 'info' : 'idle'),
          route,
          () => undefined,
          metroNames,
        ),
      ],
    })
    if (method === 'greedy') {
      let at = 'G'
      done.push('G')
      while (at !== 'S') {
        const next = near(metro, at)
          .filter(([id]) => !done.includes(id))
          .sort((a, b) => a[1] - b[1])[0]
        if (!next) break
        from.set(next[0], at)
        seen.set(next[0], (seen.get(at) ?? 0) + next[1])
        at = next[0]
        done.push(at)
        frames.push({
          say: w(
            `Nearest next station: ${metroNames[at as 'A']}.`,
            `Sabse paas: ${metroNames[at as 'A']}.`,
          ),
          boards: show(back(at)),
        })
      }
    } else {
      const open = ['G']
      while (open.length) {
        if (method === 'dijkstra') open.sort((a, b) => (seen.get(a) ?? 0) - (seen.get(b) ?? 0))
        const at = open.shift() as string
        done.push(at)
        for (const [id, n] of near(metro, at)) {
          const total = (seen.get(at) ?? 0) + (method === 'bfs' ? 1 : n)
          if (done.includes(id) || (seen.get(id) ?? Number.POSITIVE_INFINITY) <= total) continue
          if (!open.includes(id)) open.push(id)
          seen.set(id, total)
          from.set(id, at)
        }
        frames.push({
          say: w(
            `Look around ${metroNames[at as 'A']}.`,
            `${metroNames[at as 'A']} ke aas-paas dekho.`,
          ),
          boards: show(back(at)),
        })
        if (at === 'S') break
      }
    }
    const found = back('S')
    frames.push({
      say: found.length
        ? w(
            `The app found: ${found.map((id) => metroNames[id as 'A']).join(' → ')}, ${found.length - 1} stops, ${cost(found)} min.`,
            `App ko mila: ${found.map((id) => metroNames[id as 'A']).join(' → ')}, ${found.length - 1} stops, ${cost(found)} min.`,
          )
        : w('The app is stuck in a dead end.', 'App dead end mein atak gaya.'),
      boards: show(found),
    })
    const valid = route[0] === 'G' && route.at(-1) === 'S' && Number.isFinite(cost(route))
    const best = twist ? 9 : 2
    const score = (path: readonly string[]) => (twist ? cost(path) : path.length - 1)
    const unit = twist ? 'min' : 'stops'
    return {
      frames,
      checks: [
        {
          label: w(
            'Your route runs from Gate to Stadium on real lines',
            'Tumhara raasta asli lines par Gate se Stadium jaata hai',
          ),
          ok: valid,
          at: 0,
        },
        {
          label: twist
            ? w('Your route is the fastest', 'Tumhara raasta sabse tez hai')
            : w('Your route has the fewest stops', 'Tumhare raaste mein sabse kam stops hain'),
          ok: valid && score(route) === best,
          ...(valid && { got: `${score(route)} ${unit}` }),
          at: 0,
        },
        {
          label: w('The app finds one just as good', 'App bhi utna hi achha raasta dhoondta hai'),
          ok: found.length > 0 && score(found) === best,
          got: found.length ? `${score(found)} ${unit}` : w('no route', 'raasta nahi mila'),
          at: frames.length - 1,
        },
      ],
    }
  },
  solution: [
    { route: ['G', 'A', 'S'], method: 'bfs' },
    { route: ['G', 'B', 'C', 'D', 'S'], method: 'dijkstra' },
  ],
  hints: [
    w(
      'Press the stations on the map, starting at Gate and ending at Stadium.',
      'Map par stations dabao, Gate se shuru, Stadium par khatam.',
    ),
    w(
      'For the fewest stops, every line counts as 1. What does ring by ring find first?',
      'Sabse kam stops ke liye har line 1 ginti hai. Ghera dar ghera sabse pehle kya dhoondega?',
    ),
  ],
  twistHints: [
    w(
      'Two stops can take 14 minutes. More stops are fine if the total is smaller.',
      'Do stops 14 minute le sakte hain. Zyada stops chalenge agar total kam ho.',
    ),
  ],
  why: {
    ask: w(
      'BFS was right before and wrong now. What changed?',
      'BFS pehle sahi tha, ab galat. Kya badla?',
    ),
    right: 0,
    options: [
      [
        w('The lines no longer cost the same', 'Ab har line ka kharcha barabar nahi'),
        w(
          'BFS counts lines. That equals cost only when every line costs the same.',
          'BFS lines ginta hai. Woh kharche ke barabar tabhi hai jab har line barabar ho.',
        ),
      ],
      [w('The map got bigger', 'Map bada ho gaya'), w('It is the same map.', 'Map wahi hai.')],
      [
        w('BFS misses some stations', 'BFS kuch stations chhod deta hai'),
        w(
          'It reaches every station. It just measures the wrong thing.',
          'Har station tak jaata hai. Bas galat cheez naapta hai.',
        ),
      ],
    ],
  },
  lesson: w(
    'Pick the search by what a step costs. Equal steps: BFS. Different, never negative: Dijkstra. Taking the nearest next step with no memory promises nothing.',
    'Search isse chuno ki ek step ka kharcha kya hai. Barabar steps: BFS. Alag-alag, par negative nahi: Dijkstra. Bina yaad rakhe sabse paas jaana koi guarantee nahi deta.',
  ),
})

const citySpots: Spots = {
  P: [8, 50],
  A: [34, 18],
  B: [34, 82],
  C: [62, 78],
  D: [66, 20],
  T: [92, 50],
}
const cityNames = { P: 'Pickup', A: 'A', B: 'B', C: 'C', D: 'D', T: 'Stadium' }
const cityRoads: Road[] = [
  ['P', 'A', 7],
  ['P', 'B', 2],
  ['B', 'A', 3],
  ['B', 'C', 8],
  ['A', 'C', 2],
  ['A', 'D', 6],
  ['C', 'T', 5],
  ['D', 'T', 1],
]
const heap = level({
  id: 'DSA-04',
  story: w(
    'The shuttle planner works, but it checks every stop in the city to find the next nearest one. On match day it plans one route while ten buses wait.',
    'Shuttle planner chalta hai, par agla sabse paas wala stop dhoondne ke liye sheher ka har stop dekhta hai. Match day par ek route banta hai aur das buses khadi rehti hain.',
  ),
  goal: w(
    'Say in which order Dijkstra settles the stops, and pick a version that stays under a million steps for 10,000 stops and 30,000 roads. Roads run left to right.',
    'Batao Dijkstra stops ko kis order mein pakka karta hai, aur aisa version chuno jo 10,000 stops aur 30,000 roads par das lakh steps se kam mein chale. Roads left se right jaati hain.',
  ),
  twist: w(
    'The city pays drivers ₹6 to use the empty road from D to C. The numbers are now rupees, and one of them is below zero. This map has only 6 stops.',
    'Sheher D se C ki khaali road par chalne ke ₹6 deta hai. Number ab rupaye hain, aur ek zero se neeche hai. Is map mein sirf 6 stops hain.',
  ),
  controls: {
    method: choice(w('Version of the planner', 'Planner ka version'), 'scan', [
      [
        'scan',
        w('Dijkstra, scanning a list', 'Dijkstra, list scan karke'),
        w(
          'Looks at every stop to find the nearest.',
          'Sabse paas wala dhoondne ko har stop dekhta hai.',
        ),
      ],
      [
        'heap',
        w('Dijkstra with a heap', 'Dijkstra, heap ke saath'),
        w('The nearest stop is always on top.', 'Sabse paas wala stop hamesha upar.'),
      ],
      [
        'bellman',
        w('Bellman–Ford', 'Bellman–Ford'),
        w(
          'Goes over every road again until nothing improves.',
          'Har road baar-baar dekhta hai jab tak kuch behtar na ho.',
        ),
      ],
    ]),
    settle: pick(
      w('Tap the stops in the order they are settled', 'Stops ko pakka hone ke order mein dabao'),
      (['A', 'B', 'C', 'D', 'T'] as const).map((id) => [id, cityNames[id]] as const),
      5,
      { only: 'base' },
    ),
    price: number(
      w('Cheapest trip to the Stadium', 'Stadium tak sabse sasti trip'),
      [0, 20, 1],
      0,
      { unit: '₹', only: 'twist' },
    ),
  },
  run({ method, settle, price }, twist) {
    const roads: Road[] = twist ? [...cityRoads, ['D', 'C', -6]] : cityRoads
    const best = new Map<string, number>([['P', 0]])
    const from = new Map<string, string>()
    const done: string[] = []
    const frames: Frame[] = []
    const back = (id: string): string[] =>
      id === 'P' ? ['P'] : from.has(id) ? [...back(from.get(id) ?? 'P'), id] : []
    const show = (path: string[]) => [
      map(
        citySpots,
        roads,
        (id) => (path.at(-1) === id ? 'info' : done.includes(id) ? 'good' : 'idle'),
        path,
        (id) => (best.has(id) ? `${best.get(id)}` : undefined),
        cityNames,
      ),
    ]
    frames.push({
      say: w(
        'The planner starts at Pickup with a total of 0.',
        'Planner Pickup se total 0 ke saath shuru karta hai.',
      ),
      boards: show(['P']),
    })
    const relax = (a: string, b: string, n: number) => {
      const total = (best.get(a) ?? Number.POSITIVE_INFINITY) + n
      if (total >= (best.get(b) ?? Number.POSITIVE_INFINITY)) return false
      best.set(b, total)
      from.set(b, a)
      return true
    }
    if (method === 'bellman') {
      for (let round = 1; round < 6; round++) {
        const better = roads.filter(([a, b, n]) => relax(a, b, n)).length
        frames.push({
          say: w(
            `Round ${round} over every road: ${better} totals got smaller.`,
            `Har road par round ${round}: ${better} total kam hue.`,
          ),
          boards: show(back('T')),
        })
        if (!better) break
      }
    } else {
      while (done.length < 6) {
        const at = [...best.keys()]
          .filter((id) => !done.includes(id))
          .sort((a, b) => (best.get(a) ?? 0) - (best.get(b) ?? 0))[0]
        if (!at) break
        done.push(at)
        // A settled stop is never opened again. That is the promise a negative road breaks.
        for (const [a, b, n] of roads) if (a === at && !done.includes(b)) relax(a, b, n)
        frames.push({
          say: w(
            `${cityNames[at as 'A']} is settled at ${best.get(at)}.`,
            `${cityNames[at as 'A']} ${best.get(at)} par pakka hua.`,
          ),
          boards: show(back(at)),
        })
      }
    }
    const steps = { scan: 10_000 ** 2, heap: 40_000 * 14, bellman: 10_000 * 30_000 }[method]
    const real = twist ? 10 : 12
    frames.push({
      say: twist
        ? w(
            `The planner says the trip costs ₹${best.get('T')}.`,
            `Planner kehta hai trip ₹${best.get('T')} ki hai.`,
          )
        : w(
            `On a city of 10,000 stops this version takes about ${steps.toLocaleString('en-IN')} steps.`,
            `10,000 stops ke sheher mein ye version lagbhag ${steps.toLocaleString('en-IN')} steps lega.`,
          ),
      boards: [
        ...show(back('T')),
        table(
          [w('Version', 'Version'), w('Steps for 10,000 stops', '10,000 stops par steps')],
          [
            {
              cells: [w('Scan a list', 'List scan'), (10_000 ** 2).toLocaleString('en-IN')],
              tone: method === 'scan' ? 'info' : 'idle',
            },
            {
              cells: ['Heap', (40_000 * 14).toLocaleString('en-IN')],
              tone: method === 'heap' ? 'info' : 'idle',
            },
            {
              cells: ['Bellman–Ford', (3e8).toLocaleString('en-IN')],
              tone: method === 'bellman' ? 'info' : 'idle',
            },
          ],
        ),
      ],
    })
    const order = ['B', 'A', 'C', 'D', 'T']
    return {
      frames,
      checks: [
        {
          label: w('The planner finds the cheapest trip', 'Planner sabse sasti trip dhoondta hai'),
          ok: best.get('T') === real,
          got: `${best.get('T')}`,
          at: frames.length - 1,
        },
        ...(twist
          ? [
              {
                label: w('Your price is the real one', 'Tumhara price sahi hai'),
                ok: price === real,
                got: `₹${price}`,
                at: frames.length - 1,
              },
            ]
          : [
              {
                label: w('Your settling order is right', 'Tumhara order sahi hai'),
                ok: order.every((id, i) => settle[i] === id),
                got: settle.length
                  ? settle.map((id) => cityNames[id]).join(', ')
                  : w('You have not picked an order', 'Tumne order nahi chuna'),
                at: 1,
              },
              {
                label: w(
                  'Under a million steps for the whole city',
                  'Poore sheher ke liye das lakh se kam steps',
                ),
                ok: steps < 1_000_000,
                got: steps.toLocaleString('en-IN'),
                at: frames.length - 1,
              },
            ]),
      ],
    }
  },
  solution: [
    { method: 'heap', settle: ['B', 'A', 'C', 'D', 'T'] },
    { method: 'bellman', price: 10 },
  ],
  hints: [
    w(
      'The nearest unsettled stop comes next. From Pickup that is B at 2, and B makes A cheaper.',
      'Agla wahi jo ab tak sabse sasta hai. Pickup se B, 2 par. Aur B se A sasta ho jaata hai.',
    ),
    w(
      'A scan costs stops × stops. A heap costs about (stops + roads) × 14 here.',
      'Scan ka kharcha stops × stops. Heap ka yahan lagbhag (stops + roads) × 14.',
    ),
  ],
  twistHints: [
    w(
      'Go P → B → A → D, then take the paid road to C. What is the total at the Stadium?',
      'P → B → A → D jao, phir paise wali road se C. Stadium par total kitna?',
    ),
  ],
  why: {
    ask: w(
      'Why did Dijkstra get the paid road wrong?',
      'Paise wali road par Dijkstra galat kyun hua?',
    ),
    right: 1,
    options: [
      [
        w('It cannot subtract', 'Woh ghata nahi sakta'),
        w(
          'It adds negative numbers fine. The problem is when.',
          'Negative number jod leta hai. Dikkat timing ki hai.',
        ),
      ],
      [
        w('It had already settled C', 'Woh C ko pehle hi pakka kar chuka tha'),
        w(
          'It assumes later roads can only add cost. A road below zero breaks that.',
          'Woh maanta hai aage ki road kharcha badhayegi hi. Zero se neeche ki road ye tod deti hai.',
        ),
      ],
      [
        w('The heap was out of order', 'Heap ka order bigda'),
        w(
          'The heap did its job. The assumption behind it did not hold.',
          'Heap ne apna kaam kiya. Uske peeche ki maanyata galat nikli.',
        ),
      ],
    ],
  },
  lesson: w(
    'A heap makes Dijkstra fast by keeping the next best on top. Dijkstra is only correct when no step costs less than zero. When some do, use Bellman–Ford, and check for loops that keep getting cheaper.',
    'Heap agla best upar rakhkar Dijkstra ko fast banata hai. Dijkstra tabhi sahi hai jab koi step zero se kam na ho. Ho toh Bellman–Ford lo, aur aise loop check karo jo har chakkar mein saste hote jaayein.',
  ),
})

export default [line, hashing, routes, heap]
