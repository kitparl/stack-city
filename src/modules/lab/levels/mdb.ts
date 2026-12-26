import { cell, edge, graph, lanes, node, table } from '../boards'
import { assign, choice, type Frame, level, number, order, w } from '../model'

/* 1 · What belongs in one document */
const embed = level({
  id: 'MDB-01',
  story: w(
    'The match page is built from one MongoDB document that holds everything: ticket prices, the whole stadium record and every review ever written. Saving it has started to fail.',
    'Match page ek hi MongoDB document se banta hai jismein sab kuch hai: ticket prices, stadium ka poora record aur aaj tak ka har review. Ab save hona fail ho raha hai.',
  ),
  goal: w(
    'Open the page with at most 2 reads, keep the document under 1 MB, and let no single change touch more than 10 documents. One stadium hosts 200 matches.',
    'Page zyada se zyada 2 reads mein khule, document 1 MB se chhota rahe, aur ek badlav 10 se zyada documents ko na chhede. Ek stadium mein 200 matches hote hain.',
  ),
  twist: w(
    'The page now shows which gates are open. Gates belong to the stadium and change every hour.',
    'Page par ab ye bhi dikhta hai ki kaunse gates khule hain. Gates stadium ke hote hain aur har ghante badalte hain.',
  ),
  controls: {
    fit: assign(
      w('Where does each part live?', 'Har hissa kahan rahe?'),
      [
        [
          'tiers',
          w('Ticket prices', 'Ticket prices'),
          w('5 per match, always shown.', 'Har match ke 5, hamesha dikhte hain.'),
        ],
        [
          'venue',
          w('Stadium record', 'Stadium ka record'),
          w(
            'Page shows name and city. The phone number changes often.',
            'Page par naam aur city. Phone number badalta rehta hai.',
          ),
        ],
        [
          'reviews',
          w('Reviews', 'Reviews'),
          w(
            '40,000 per match, still growing. Page shows 3.',
            'Har match ke 40,000, badhte ja rahe hain. Page par 3.',
          ),
        ],
        [
          'gates',
          w('Open gates', 'Khule gates'),
          w('Same for all matches in the stadium.', 'Stadium ke saare matches ke liye ek jaise.'),
          'twist',
        ],
      ],
      [
        ['embed', w('Inside the match document', 'Match document ke andar')],
        ['ref', w('Own collection, link by ID', 'Alag collection, ID se link')],
        [
          'subset',
          w('Own collection, shown part copied in', 'Alag collection, aur page wale hisse ki copy'),
        ],
      ],
      'embed',
    ),
  },
  run({ fit }, twist) {
    const parts = twist
      ? (['tiers', 'venue', 'reviews', 'gates'] as const)
      : (['tiers', 'venue', 'reviews'] as const)
    const names = {
      tiers: w('Ticket prices', 'Ticket prices'),
      venue: w('Stadium', 'Stadium'),
      reviews: w('Reviews', 'Reviews'),
      gates: w('Gates', 'Gates'),
    }
    const size = { tiers: 1, venue: 4, reviews: 20_000, gates: 1 }
    const small = { tiers: 1, venue: 1, reviews: 2, gates: 1 }
    const info = parts.map((p) => {
      const how = fit[p]
      return {
        p,
        how,
        kb: how === 'embed' ? size[p] : how === 'subset' ? small[p] : 0,
        read: how === 'ref' ? 1 : 0,
        // Name and city never change, so a copy of those is quiet. The full record and the gates are not.
        touch: p === 'venue' && how === 'embed' ? 200 : p === 'gates' && how !== 'ref' ? 200 : 1,
      }
    })
    const kb = 2 + info.reduce((sum, i) => sum + i.kb, 0)
    const reads = 1 + info.reduce((sum, i) => sum + i.read, 0)
    const loud = [...info].sort((a, b) => b.touch - a.touch)[0]
    const mb = kb >= 1000 ? `${(kb / 1000).toFixed(1)} MB` : `${kb} KB`
    const boards = [
      graph(
        [
          node('page', 12, 50, w('Match page', 'Match page'), {
            size: 1,
            value: w(`${reads} reads`, `${reads} reads`),
            tone: reads > 2 ? 'bad' : 'good',
          }),
          node('match', 41, 50, w('Match document', 'Match document'), {
            size: kb > 1000 ? 4 : 2,
            value: mb,
            tone: kb > 1000 ? 'bad' : 'info',
          }),
          ...info.map((i, n) =>
            node(i.p, n % 2 ? 64 : 88, 10 + (n * 80) / Math.max(1, info.length - 1), names[i.p], {
              size: 1,
              tone: i.how === 'embed' ? 'off' : 'info',
              value:
                i.how === 'embed'
                  ? w('inside', 'andar')
                  : i.how === 'ref'
                    ? w('linked', 'link')
                    : w('linked + copy', 'link + copy'),
            }),
          ),
        ],
        [
          edge('page', 'match', { flow: true }),
          ...info.flatMap((i) =>
            i.how === 'embed'
              ? []
              : [edge('match', i.p, { dashed: i.how === 'subset', flow: i.how === 'ref' })],
          ),
        ],
      ),
      table(
        [
          w('Part', 'Hissa'),
          w('Adds to the document', 'Document mein'),
          w('Extra reads', 'Extra reads'),
          w('One change updates', 'Ek badlav par'),
        ],
        info.map((i) => ({
          cells: [
            names[i.p],
            `${i.kb} KB`,
            i.read,
            w(`${i.touch} document${i.touch === 1 ? '' : 's'}`, `${i.touch} documents`),
          ],
          tone: i.kb > 1000 || i.touch > 10 ? ('bad' as const) : ('idle' as const),
        })),
      ),
    ]
    const frames: Frame[] = [
      {
        say: w(
          `Opening the page takes ${reads} read${reads === 1 ? '' : 's'}.`,
          `Page kholne mein ${reads} reads.`,
        ),
        boards,
      },
      {
        say: w(
          `The match document is ${mb}. MongoDB stops at 16 MB.`,
          `Match document ${mb} ka hai. MongoDB 16 MB par rok deta hai.`,
        ),
        boards,
      },
      {
        say: w(
          `One change to ${names[loud?.p ?? 'tiers'].en.toLowerCase()} updates ${loud?.touch} document${loud?.touch === 1 ? '' : 's'}.`,
          `${names[loud?.p ?? 'tiers']['hi-Latn']} mein ek badlav, ${loud?.touch} documents update.`,
        ),
        boards,
      },
    ]
    return {
      frames,
      checks: [
        {
          label: w(
            'The page opens with at most 2 reads',
            'Page zyada se zyada 2 reads mein khulta hai',
          ),
          ok: reads <= 2,
          got: `${reads}`,
          at: 0,
        },
        {
          label: w('The document stays under 1 MB', 'Document 1 MB se chhota'),
          ok: kb < 1000,
          got: mb,
          at: 1,
        },
        {
          label: w(
            'One change updates at most 10 documents',
            'Ek badlav zyada se zyada 10 documents par',
          ),
          ok: (loud?.touch ?? 1) <= 10,
          got: `${loud?.touch}`,
          at: 2,
        },
      ],
    }
  },
  solution: [
    { fit: { tiers: 'embed', venue: 'ref', reviews: 'subset' } },
    { fit: { tiers: 'embed', venue: 'subset', reviews: 'subset', gates: 'ref' } },
  ],
  hints: [
    w(
      'Ask three things of each part: is it read with the page, does it keep growing, who else shares it?',
      'Har hisse se teen sawaal: page ke saath padha jaata hai? Badhta rehta hai? Aur kaun share karta hai?',
    ),
    w(
      'A list with no end does not belong inside a document.',
      'Jis list ka ant nahi, woh document ke andar nahi rehti.',
    ),
  ],
  twistHints: [
    w(
      'The gates need their own read. Save one somewhere else.',
      'Gates ko apna read chahiye. Kahin aur se ek read bachao.',
    ),
  ],
  why: {
    ask: w(
      'Copying the stadium name is fine, copying the open gates is not. Why?',
      'Stadium ka naam copy karna theek, khule gates copy karna nahi. Kyun?',
    ),
    right: 0,
    options: [
      [
        w('The name hardly ever changes', 'Naam shayad hi kabhi badalta hai'),
        w(
          'A copy costs you on every change. Gates change hourly in 200 documents.',
          'Copy ka kharcha har badlav par lagta hai. Gates 200 documents mein har ghante badlenge.',
        ),
      ],
      [
        w('Gates are bigger', 'Gates bade hain'),
        w('Both are tiny. Size was not the problem.', 'Dono chhote hain. Dikkat size ki nahi thi.'),
      ],
      [
        w('MongoDB cannot copy lists', 'MongoDB list copy nahi kar sakta'),
        w(
          'It can. You would just have to keep updating them.',
          'Kar sakta hai. Bas update karte rehna padega.',
        ),
      ],
    ],
  },
  lesson: w(
    'Shape documents around how they are read. Embed what is small and read together, link what is shared or endless, and copy only what rarely changes.',
    'Document ko padhne ke tareeke se banao. Jo chhota hai aur saath padha jaata hai use andar rakho, jo shared ya bina ant ka hai use link karo, aur copy sirf uski jo kam badalta hai.',
  ),
})

/* 2 · Comments without end */
const buckets = level({
  id: 'MDB-02',
  story: w(
    'Live chat comments are pushed into one array on the match document. At 100,000 comments, 200 bytes each, the document has passed MongoDB’s 16 MB limit.',
    'Live chat ke comments match document ki ek array mein judte hain. 100,000 comments, har ek 200 bytes: document MongoDB ki 16 MB seema paar kar gaya.',
  ),
  goal: w(
    'Show the newest 50 comments with at most 3 documents read. Keep the index at 2,000 entries or fewer, and never rewrite more than 40 KB for a new comment.',
    'Naye 50 comments zyada se zyada 3 documents padhkar dikhao. Index 2,000 entries ya kam, aur naye comment par 40 KB se zyada rewrite na ho.',
  ),
  twist: w(
    'The final brings a million comments, and fans can like any of them. Every like rewrites its document. The page now shows 20, a rewrite may cost 10 KB, and the index may hold 50,000.',
    'Final mein das lakh comments, aur fans kisi ko bhi like kar sakte hain. Har like apne document ko rewrite karta hai. Page ab 20 dikhata hai, rewrite 10 KB tak, index 50,000 tak.',
  ),
  controls: {
    shape: choice(w('How are comments stored?', 'Comments kaise rakhe hain?'), 'array', [
      ['array', w('One array in the match', 'Match mein ek array')],
      ['single', w('One document per comment', 'Har comment ka ek document')],
      [
        'bucket',
        w('Buckets of comments', 'Comments ke buckets'),
        w('A new document starts when a bucket is full.', 'Bucket bharte hi naya document shuru.'),
      ],
    ]),
    size: number(w('Comments per bucket', 'Har bucket mein comments'), [10, 500, 10], 10, {
      help: w('Only used with buckets.', 'Sirf buckets ke saath.'),
    }),
  },
  run({ shape, size }, twist) {
    const total = twist ? 1_000_000 : 100_000
    const page = twist ? 20 : 50
    const limits = twist ? { index: 50_000, kb: 10 } : { index: 2_000, kb: 40 }
    const per = shape === 'array' ? total : shape === 'single' ? 1 : size
    // The newest bucket is usually part full, so a page needs one more.
    const reads = shape === 'array' ? 1 : shape === 'single' ? page : Math.ceil(page / size) + 1
    const index = Math.ceil(total / per)
    const kb = (per * 200) / 1000
    const show = kb >= 1000 ? `${Math.round(kb / 1000)} MB` : `${kb} KB`
    const n = (v: number) => v.toLocaleString('en-IN')
    const boards = [
      lanes([
        {
          name: w('Newest documents', 'Sabse naye documents'),
          cells: Array.from({ length: Math.min(12, index) }, (_, i) =>
            cell(
              w(`${n(per)} comment${per === 1 ? '' : 's'}`, `${n(per)} comments`),
              i < reads ? 'info' : 'idle',
            ),
          ),
          note: w(
            `${n(index)} in all, blue ones are read`,
            `kul ${n(index)}, neele wale padhe gaye`,
          ),
        },
      ]),
      table(
        [w('Per action', 'Har kaam par'), w('Cost', 'Kharcha'), w('Allowed', 'Seema')],
        [
          {
            cells: [
              w(`Show ${page} comments`, `${page} comments dikhana`),
              w(`${reads} documents`, `${reads} documents`),
              3,
            ],
            tone: reads <= 3 ? 'good' : 'bad',
          },
          {
            cells: [
              twist
                ? w('Like a comment', 'Comment like karna')
                : w('Add a comment', 'Comment jodna'),
              show,
              `${limits.kb} KB`,
            ],
            tone: kb <= limits.kb ? 'good' : 'bad',
          },
          {
            cells: [w('Index entries', 'Index entries'), n(index), n(limits.index)],
            tone: index <= limits.index ? 'good' : 'bad',
          },
        ],
      ),
    ]
    const frames: Frame[] = [
      {
        say: w(
          `${n(total)} comments become ${n(index)} documents.`,
          `${n(total)} comments se ${n(index)} documents bane.`,
        ),
        boards,
      },
      { say: w(`The page reads ${reads}.`, `Page ${reads} padhta hai.`), boards },
      { say: w(`One write rewrites ${show}.`, `Ek write ${show} rewrite karta hai.`), boards },
    ]
    return {
      frames,
      checks: [
        {
          label: w('At most 3 documents read per page', 'Har page par zyada se zyada 3 documents'),
          ok: reads <= 3,
          got: `${reads}`,
          at: 1,
        },
        {
          label: w(
            `A write rewrites at most ${limits.kb} KB`,
            `Ek write mein zyada se zyada ${limits.kb} KB`,
          ),
          ok: kb <= limits.kb,
          got: show,
          at: 2,
        },
        {
          label: w(
            `At most ${n(limits.index)} index entries`,
            `Index mein zyada se zyada ${n(limits.index)}`,
          ),
          ok: index <= limits.index,
          got: n(index),
          at: 0,
        },
      ],
    }
  },
  solution: [
    { shape: 'bucket', size: 100 },
    { shape: 'bucket', size: 40 },
  ],
  hints: [
    w(
      'One document per comment reads 50. One array rewrites everything. Look for the middle.',
      'Har comment ka document toh 50 reads. Ek array toh sab rewrite. Beech ka raasta dekho.',
    ),
    w(
      '2,000 index entries for 100,000 comments means at least 50 in each.',
      '100,000 comments ke liye 2,000 entries, yaani har ek mein kam se kam 50.',
    ),
  ],
  twistHints: [
    w(
      '10 KB is 50 comments. A million in 50,000 documents is 20 each. Pick between them.',
      '10 KB yaani 50 comments. Das lakh ko 50,000 documents mein, yaani 20. Inke beech chuno.',
    ),
  ],
  why: {
    ask: w('Why did the best bucket get smaller?', 'Sabse achha bucket chhota kyun hua?'),
    right: 2,
    options: [
      [
        w('There were more comments', 'Comments zyada the'),
        w(
          'More comments alone would push it larger, to keep the index small.',
          'Sirf zyada comments se toh bucket bada hota, index chhota rakhne ko.',
        ),
      ],
      [
        w('The page shows fewer', 'Page kam dikhata hai'),
        w(
          'That allows a smaller one, but it does not demand it.',
          'Isse chhota chal sakta hai, par zaroori nahi hota.',
        ),
      ],
      [
        w('Old comments are now written too', 'Ab purane comments par bhi write hota hai'),
        w(
          'Each like rewrites a whole bucket, so big buckets became expensive.',
          'Har like poora bucket rewrite karta hai, isliye bade bucket mehnge ho gaye.',
        ),
      ],
    ],
  },
  lesson: w(
    'The bucket pattern trades reads against rewrites. The right size comes from what you do most, so measure reads and writes before you pick a number.',
    'Bucket pattern mein reads aur rewrites ka saudaa hai. Sahi size is par nirbhar hai ki tum sabse zyada kya karte ho. Number chunne se pehle reads aur writes naapo.',
  ),
})

/* 3 · A filter that matches too much */
type Doc = {
  id: number
  city: string
  day: number
  price: number
  stands: { name: string; free: boolean }[]
}
const docs: Doc[] = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  city: ['Mumbai', 'Pune', 'Delhi'][i % 3] ?? 'Pune',
  day: ((i * 7) % 24) + 1,
  price: [800, 1500, 600, 2200][Math.floor(i / 3) % 4] ?? 800,
  // Some matches have a free seat, but in another stand.
  stands: [
    { name: 'A', free: Math.floor(i / 3) % 3 !== 1 },
    { name: 'B', free: true },
  ],
}))
const find = level({
  id: 'MDB-03',
  story: w(
    'Fans in Mumbai search for matches with a free seat in stand A. They get matches where stand A is full, and each search reads the whole collection.',
    'Mumbai ke fans stand A mein khaali seat wale matches dhoondte hain. Unhe woh matches bhi dikhte hain jahan stand A bhara hai, aur har search poori collection padhti hai.',
  ),
  goal: w(
    'Return exactly the right matches, soonest first, reading at most 8 documents and without sorting in memory.',
    'Bilkul sahi matches do, sabse pehle wala upar, zyada se zyada 8 documents padhkar, aur memory mein sort kiye bina.',
  ),
  twist: w(
    'The search gets a price limit of ₹1000. Reading every Mumbai match just to drop the expensive ones is too much: at most 4 documents.',
    'Search mein ab ₹1000 ki price seema hai. Mehnge matches hatane ke liye har Mumbai match padhna zyada hai: zyada se zyada 4 documents.',
  ),
  controls: {
    match: choice(w('How do you ask for the stand?', 'Stand ke liye kaise poochoge?'), 'dots', [
      [
        'dots',
        'stands.name: "A", stands.free: true',
        w('Two separate conditions.', 'Do alag sharten.'),
      ],
      [
        'elem',
        'stands: { $elemMatch: { name: "A", free: true } }',
        w('Both conditions on one stand.', 'Dono sharten ek hi stand par.'),
      ],
    ]),
    index: choice(w('Index', 'Index'), 'none', [
      ['none', w('No index', 'Koi index nahi')],
      ['day', '{ day: 1 }'],
      ['city', '{ city: 1 }'],
      ['city-day', '{ city: 1, day: 1 }'],
      ['city-price-day', '{ city: 1, price: 1, day: 1 }', undefined, 'twist'],
      ['city-day-price', '{ city: 1, day: 1, price: 1 }', undefined, 'twist'],
    ]),
  },
  run({ match, index }, twist) {
    const keys = index === 'none' ? [] : index.split('-')
    const cheap = (d: Doc) => !twist || d.price <= 1000
    const seat = (d: Doc) =>
      match === 'elem'
        ? d.stands.some((s) => s.name === 'A' && s.free)
        : d.stands.some((s) => s.name === 'A') && d.stands.some((s) => s.free)
    // Index keys narrow the documents that have to be opened.
    const opened = docs.filter(
      (d) =>
        (!keys.includes('city') || d.city === 'Mumbai') && (!keys.includes('price') || cheap(d)),
    )
    // The sort comes for free when `day` follows only equality keys.
    const sorted = keys[0] === 'day' || (keys[0] === 'city' && keys[1] === 'day')
    const got = opened
      .filter((d) => d.city === 'Mumbai' && cheap(d) && seat(d))
      .sort((a, b) => a.day - b.day)
    const want = docs.filter(
      (d) => d.city === 'Mumbai' && cheap(d) && d.stands.some((s) => s.name === 'A' && s.free),
    )
    const extra = got.filter((d) => !want.includes(d))
    const limit = twist ? 4 : 8
    const rows = (list: Doc[]) =>
      list.map((d) => ({
        cells: [
          d.day,
          d.city,
          `₹${d.price}`,
          d.stands.map((s) => `${s.name}: ${s.free ? 'free' : 'full'}`).join(', '),
        ],
        tone: want.includes(d)
          ? ('good' as const)
          : got.includes(d)
            ? ('bad' as const)
            : ('off' as const),
      }))
    const head = [w('Day', 'Din'), 'City', w('Price', 'Price'), w('Stands', 'Stands')]
    const frames: Frame[] = [
      {
        say: w(
          `The query opens ${opened.length} of 24 documents.`,
          `Query 24 mein se ${opened.length} documents kholti hai.`,
        ),
        boards: [
          table(
            head,
            rows([...opened].sort((a, b) => (sorted ? a.day - b.day : a.id - b.id))),
            w('Documents opened', 'Khole gaye documents'),
          ),
        ],
      },
      {
        say: extra.length
          ? w(
              `${extra.length} results are wrong: stand A is full, another stand is free.`,
              `${extra.length} results galat: stand A bhara hai, doosra stand khaali.`,
            )
          : w(
              `${got.length} matches, all with a free seat in stand A.`,
              `${got.length} matches, sabmein stand A mein khaali seat.`,
            ),
        boards: [table(head, rows(got), w('Results', 'Results'))],
      },
      {
        say: sorted
          ? w('The index already hands them over by day.', 'Index se hi din ke order mein aa gaye.')
          : w(
              'The database has to collect and sort them in memory.',
              'Database ko sab ikattha karke memory mein sort karna pada.',
            ),
        boards: [table(head, rows(got), w('Results', 'Results'))],
      },
    ]
    return {
      frames,
      checks: [
        {
          label: w(
            'Only matches with a free seat in stand A',
            'Sirf woh matches jinke stand A mein seat khaali hai',
          ),
          ok: extra.length === 0 && got.length === want.length,
          got: w(`${extra.length} wrong`, `${extra.length} galat`),
          at: 1,
        },
        {
          label: w(`At most ${limit} documents opened`, `Zyada se zyada ${limit} documents khule`),
          ok: opened.length <= limit,
          got: `${opened.length}`,
          at: 0,
        },
        { label: w('No sorting in memory', 'Memory mein sort nahi'), ok: sorted, at: 2 },
      ],
    }
  },
  solution: [
    { match: 'elem', index: 'city-day' },
    { match: 'elem', index: 'city-day-price' },
  ],
  hints: [
    w(
      'Look at a wrong result. Stand A is full, stand B is free. Which condition did each stand meet?',
      'Ek galat result dekho. Stand A bhara, stand B khaali. Kis stand ne kaunsi shart poori ki?',
    ),
    w(
      'Inside one city, an index that continues with the day is already in day order.',
      'Ek city ke andar, jo index aage din par chalta hai woh pehle se din ke order mein hai.',
    ),
  ],
  twistHints: [
    w(
      'Put the exact match first, then the sort, then the range. A range in the middle breaks the sort.',
      'Pehle exact match, phir sort, phir range. Range beech mein aaye toh sort toot jaata hai.',
    ),
  ],
  why: {
    ask: w(
      'Why does price come after day in the index?',
      'Index mein price, day ke baad kyun aata hai?',
    ),
    right: 1,
    options: [
      [
        w('Price is less important', 'Price kam zaroori hai'),
        w(
          'Indexes do not know importance, only order.',
          'Index ko importance nahi pata, sirf order pata hai.',
        ),
      ],
      [
        w(
          'A range before the sort would mix up the days',
          'Sort se pehle range aaye toh din mil jaate hain',
        ),
        w(
          'Under each price the days start again. Day first keeps one clean order.',
          'Har price ke neeche din phir se shuru hote hain. Day pehle ho toh ek hi saaf order rehta hai.',
        ),
      ],
      [
        w('Numbers must come last', 'Numbers aakhir mein aate hain'),
        w('Day is a number too.', 'Day bhi number hai.'),
      ],
    ],
  },
  lesson: w(
    'For compound indexes remember: equality, sort, range. And when two conditions are about the same array item, say so with $elemMatch.',
    'Compound index ke liye yaad rakho: equality, sort, range. Aur jab do sharten array ke ek hi item ki hon, toh $elemMatch se batao.',
  ),
})

/* 4 · The order of a pipeline */
type Stage = 'sort' | 'limit' | 'group' | 'unwind' | 'match' | 'having'
type Row = {
  city?: string
  items?: { stand: string; price: number }[]
  item?: { stand: string; price: number }
  stand?: string
  total?: number
  sold?: number
}
const orders: Row[] = Array.from({ length: 18 }, (_, i) => ({
  city: ['Mumbai', 'Pune', 'Delhi'][i % 3] ?? 'Pune',
  items: [
    {
      stand: 'ABCD'[Math.floor(i / 3) % 4] ?? 'A',
      price: [500, 600, 700, 2200, 900, 400][Math.floor(i / 3)] ?? 500,
    },
    { stand: 'ABCD'[(Math.floor(i / 3) + 1) % 4] ?? 'B', price: 300 },
  ],
}))
const stageNames: Record<Stage, string> = {
  match: '$match { city: "Mumbai" }',
  unwind: '$unwind items',
  group: '$group by stand, sum price, count sold',
  sort: '$sort total, high to low',
  limit: '$limit 2',
  having: '$match { sold: { $gte: 3 } }',
}
const stages: Record<Stage, (rows: Row[]) => Row[]> = {
  match: (rows) => rows.filter((r) => r.city === 'Mumbai'),
  unwind: (rows) =>
    rows.flatMap(({ items, ...rest }) => (items ?? []).map((item) => ({ ...rest, item }))),
  group: (rows) => {
    const sums = new Map<string, { total: number; sold: number }>()
    for (const r of rows) {
      const stand = r.item?.stand ?? 'null'
      const sum = sums.get(stand) ?? { total: 0, sold: 0 }
      sums.set(stand, {
        total: sum.total + (r.item?.price ?? 0),
        sold: sum.sold + (r.item ? 1 : 0),
      })
    }
    return [...sums].map(([stand, sum]) => ({ stand, ...sum }))
  },
  sort: (rows) => [...rows].sort((a, b) => (b.total ?? 0) - (a.total ?? 0)),
  limit: (rows) => rows.slice(0, 2),
  having: (rows) => rows.filter((r) => (r.sold ?? 0) >= 3),
}
const text = (r: Row) =>
  r.total !== undefined
    ? `${r.stand} ₹${r.total} (${r.sold})`
    : r.item
      ? `${r.city} ${r.item.stand} ₹${r.item.price}`
      : `${r.city ?? '?'} ×${r.items?.length ?? 0}`
const right = (twist: boolean): Row[] =>
  stages.limit(
    (twist ? stages.having : (r: Row[]) => r)(
      stages.sort(stages.group(stages.unwind(stages.match(orders)))),
    ),
  )
const pipeline = level({
  id: 'MDB-04',
  story: w(
    'The report “top 2 stands in Mumbai” shows two stands from all over the country, and it reads every order to get there.',
    'Report “Mumbai ke top 2 stands” poore desh ke stands dikhati hai, aur iske liye har order padhti hai.',
  ),
  goal: w(
    'Put the stages in an order that gives the right two stands and moves at most 50 documents in total between stages.',
    'Stages ko aise order mein rakho ki sahi do stands aayein aur stages ke beech kul 50 se zyada documents na chalein.',
  ),
  twist: w(
    'Only stands that sold 3 items or more should compete for the top 2. That is a second $match, and it asks about a number that the group stage creates.',
    'Top 2 ke liye sirf woh stands ladein jinhone 3 ya zyada items beche. Ye doosra $match hai, aur ye us number ke baare mein poochta hai jo group stage banata hai.',
  ),
  controls: {
    stages: order(w('Pipeline, top to bottom', 'Pipeline, upar se neeche'), [
      ['limit', stageNames.limit],
      ['unwind', stageNames.unwind],
      ['group', stageNames.group],
      ['match', stageNames.match],
      ['sort', stageNames.sort],
      ['having', stageNames.having, undefined, 'twist'],
    ]),
  },
  run({ stages: list }, twist) {
    let rows = orders
    let moved = 0
    const cells = (r: Row[]) =>
      r.length
        ? r.slice(0, 18).map((x) => cell(text(x), x.total !== undefined ? 'info' : 'idle'))
        : [cell(w('nothing left', 'kuch nahi bacha'), 'bad')]
    const frames: Frame[] = [
      {
        say: w(
          '18 orders from three cities, two items each.',
          'Teen cities ke 18 orders, har ek mein do items.',
        ),
        boards: [lanes([{ name: 'orders', cells: cells(rows) }])],
      },
    ]
    for (const s of list) {
      const before = rows
      moved += before.length
      rows = stages[s](before)
      frames.push({
        say: w(
          `${stageNames[s]}: ${before.length} in, ${rows.length} out.`,
          `${stageNames[s]}: ${before.length} andar, ${rows.length} bahar.`,
        ),
        boards: [
          lanes(
            [
              { name: w('In', 'Andar'), cells: cells(before) },
              { name: w('Out', 'Bahar'), cells: cells(rows) },
            ],
            stageNames[s],
          ),
        ],
      })
    }
    const want = right(twist).map(text)
    const got = rows.map(text)
    const ok = want.length === got.length && want.every((x, i) => got[i] === x)
    return {
      frames,
      checks: [
        {
          label: w('The report shows the right stands', 'Report mein sahi stands hain'),
          ok,
          got: got.slice(0, 3).join(', ') || w('nothing', 'kuch nahi'),
          at: frames.length - 1,
        },
        {
          label: w(
            'At most 50 documents move between stages',
            'Stages ke beech zyada se zyada 50 documents',
          ),
          ok: moved <= 50,
          got: `${moved}`,
          at: 1,
        },
      ],
    }
  },
  solution: [
    { stages: ['match', 'unwind', 'group', 'sort', 'limit'] },
    { stages: ['match', 'unwind', 'group', 'having', 'sort', 'limit'] },
  ],
  hints: [
    w(
      'Each stage only sees what the one before it lets through. Step through and read “In” and “Out”.',
      'Har stage sirf wahi dekhta hai jo pichle ne chhoda. Step karo aur “Andar” aur “Bahar” padho.',
    ),
    w(
      'Throw away what you do not need as early as you can.',
      'Jo nahi chahiye use jitna jaldi ho sake hatao.',
    ),
  ],
  twistHints: [
    w(
      'Before which stage is there no “sold” number yet? And what goes wrong if you cut to 2 first?',
      'Kis stage se pehle “sold” number hai hi nahi? Aur pehle 2 par kaat do toh kya bigadta hai?',
    ),
  ],
  why: {
    ask: w(
      'Why are there two $match stages in different places?',
      'Do $match stages alag jagah kyun hain?',
    ),
    right: 0,
    options: [
      [
        w(
          'One asks about orders, one about stands',
          'Ek orders ke baare mein poochta hai, ek stands ke',
        ),
        w(
          'City exists only before the group. The sold count exists only after it.',
          'City sirf group se pehle hai. Sold count sirf uske baad.',
        ),
      ],
      [
        w('MongoDB needs two filters', 'MongoDB ko do filter chahiye'),
        w('One is fine when there is one question.', 'Ek sawaal ho toh ek kaafi hai.'),
      ],
      [
        w('The second one is faster', 'Doosra zyada fast hai'),
        w(
          'It works on fewer rows, but that is not why it sits there.',
          'Woh kam rows par chalta hai, par wahan hone ki wajah ye nahi.',
        ),
      ],
    ],
  },
  lesson: w(
    'A pipeline is a chain of small tables. Filter early, reshape, then filter on results. An early $match can also use an index, a late one cannot.',
    'Pipeline chhoti tables ki zanjeer hai. Pehle filter, phir shape badlo, phir results par filter. Shuru wala $match index bhi use kar sakta hai, baad wala nahi.',
  ),
})

export default [embed, buckets, find, pipeline]
