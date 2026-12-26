import type { Localized } from '../platform/locale'
import type { Save } from '../platform/save'
import { labRecord, labStars, reviewDue } from '../modules/lab/model'
import { reportSchema, rightAnswers } from './Report'
import { levels, mastery, type Registry, words } from './registry'

export type District = {
  id: string
  name: Localized<string>
  about: Localized<string>
  lessons: string[]
  /** A Ticket Rush mission that teaches the same subject and comes first. */
  warmUp?: string
  /** Column and row on the map. */
  spot: readonly [number, number]
  /** Buildings as x, y, width, depth, height. */
  towers: readonly (readonly [number, number, number, number, number])[]
}
const ids = (subject: string, ...numbers: number[]) =>
  numbers.map((n) => `${subject}-${String(n).padStart(2, '0')}`)

/** In the order a newcomer should walk. Nothing is locked. */
export const districts: District[] = [
  {
    id: 'tickets',
    name: words('Ticket Rush', 'Ticket Rush'),
    about: words(
      'Match day at the stadium. Three repairs, then the lights go on.',
      'Stadium mein match day. Teen sudhaar, phir lights chalu.',
    ),
    lessons: ids('TR', 1, 2, 3),
    spot: [3, 3],
    towers: [],
  },
  {
    id: 'lld',
    name: words('Object Yard', 'Object Yard'),
    about: words(
      'Low-level design: parts that can change without breaking each other.',
      'Low-level design: parts jo ek doosre ko tode bina badal sakein.',
    ),
    lessons: ids('LLD', 1, 2, 3, 4),
    spot: [2, 3],
    towers: [
      [-22, -14, 34, 34, 26],
      [18, -20, 26, 26, 40],
      [4, 22, 52, 22, 14],
    ],
  },
  {
    id: 'dsa',
    name: words('Pathfinder Streets', 'Raaston ka Mohalla'),
    about: words(
      'Data structures and algorithms: lines, buckets and fastest ways.',
      'Data structures aur algorithms: lines, buckets aur tez raaste.',
    ),
    lessons: ids('DSA', 1, 2, 3, 4),
    spot: [3, 2],
    towers: [
      [-26, -26, 18, 18, 52],
      [0, -26, 18, 18, 40],
      [26, -26, 18, 18, 28],
      [-26, 14, 18, 18, 34],
      [0, 14, 18, 18, 22],
      [26, 14, 18, 18, 12],
    ],
  },
  {
    id: 'sql',
    name: words('Query Library', 'Query Library'),
    about: words(
      'SQL on a real database in your browser.',
      'SQL, tumhare browser mein asli database par.',
    ),
    lessons: ids('SQL', 1, 3, 4),
    warmUp: 'TR-02',
    spot: [1, 3],
    towers: [
      [0, 0, 70, 44, 18],
      [0, -4, 52, 28, 32],
    ],
  },
  {
    id: 'db',
    name: words('The Vaults', 'Tijori'),
    about: words(
      'How databases find, protect and bring back data.',
      'Database data kaise dhoondhta, bachata aur wapas laata hai.',
    ),
    lessons: ids('DB', 1, 2, 3),
    spot: [2, 2],
    towers: [
      [-22, 0, 30, 60, 30],
      [22, -12, 30, 36, 46],
    ],
  },
  {
    id: 'hld',
    name: words('Load Bridge', 'Load Bridge'),
    about: words(
      'High-level design: many servers, one calm site.',
      'High-level design: kai servers, ek shaant site.',
    ),
    lessons: ids('HLD', 2, 3, 4),
    warmUp: 'TR-01',
    spot: [3, 1],
    towers: [
      [-26, -10, 22, 40, 60],
      [26, -10, 22, 40, 60],
      [0, -10, 30, 14, 34],
    ],
  },
  {
    id: 'mdb',
    name: words('Document Depot', 'Document Depot'),
    about: words(
      'MongoDB: what goes together, and what grows too big.',
      'MongoDB: kya saath rahe, aur kya bahut bada ho jaata hai.',
    ),
    lessons: ids('MDB', 1, 2, 3, 4),
    spot: [0, 3],
    towers: [
      [-20, -20, 36, 28, 20],
      [22, -16, 28, 34, 30],
      [-8, 22, 60, 20, 12],
    ],
  },
  {
    id: 'dst',
    name: words('Echo Harbour', 'Echo Harbour'),
    about: words(
      'Distributed systems: copies, retries and slow links.',
      'Distributed systems: copies, retries aur slow links.',
    ),
    lessons: ids('DST', 2, 3, 4),
    warmUp: 'TR-03',
    spot: [1, 2],
    towers: [
      [-24, -18, 24, 24, 44],
      [20, -22, 24, 24, 44],
      [0, 20, 24, 24, 44],
    ],
  },
  {
    id: 'kaf',
    name: words('Event Station', 'Event Station'),
    about: words(
      'Kafka: events in order, readers in step.',
      'Kafka: events order mein, readers saath mein.',
    ),
    lessons: ids('KAF', 1, 2, 3, 4),
    spot: [2, 1],
    towers: [
      [0, -24, 78, 14, 20],
      [0, 0, 78, 14, 20],
      [0, 24, 78, 14, 20],
    ],
  },
  {
    id: 'arc',
    name: words('Blueprint Hill', 'Blueprint Hill'),
    about: words(
      'Architecture: where to draw the lines, and when to move them.',
      'Architecture: lines kahan kheenchein, aur kab badlein.',
    ),
    lessons: ids('ARC', 1, 2, 3, 4),
    spot: [3, 0],
    towers: [
      [0, 0, 66, 66, 14],
      [0, 0, 46, 46, 34],
      [0, 0, 24, 24, 62],
    ],
  },
  {
    id: 'sys',
    name: words('Signal Works', 'Signal Works'),
    about: words(
      'Networks, releases and the machine underneath.',
      'Network, release aur neeche wali machine.',
    ),
    lessons: [...ids('NET', 1), ...ids('OPS', 1), ...ids('OS', 1)],
    spot: [0, 2],
    towers: [
      [-20, 0, 40, 52, 18],
      [24, -8, 10, 10, 78],
    ],
  },
  {
    id: 'ai',
    name: words('Model Quarter', 'Model Quarter'),
    about: words(
      'Machine learning, retrieval and agents you can trust.',
      'Machine learning, retrieval aur bharose ke agents.',
    ),
    lessons: [...ids('ML', 1, 2), ...ids('RAG', 1, 2), ...ids('AGT', 1, 2)],
    spot: [2, 0],
    towers: [
      [-24, -8, 26, 40, 56],
      [8, -22, 26, 26, 72],
      [22, 18, 34, 26, 30],
    ],
  },
  {
    id: 'fin',
    name: words('Festival Finals', 'Festival Finals'),
    about: words(
      'Four big nights that need everything at once.',
      'Chaar badi raatein jinmein sab kuch ek saath chahiye.',
    ),
    lessons: ids('FIN', 1, 2, 3, 4),
    spot: [1, 1],
    towers: [],
  },
]
export const modes = ['DAY-01', 'BOX-01', 'INT-01']
const placed = new Set([...districts.flatMap((d) => d.lessons), ...modes])
/** Packs that belong to no district, such as ones added later as a file. */
export const loose = (registry: Registry) => [...registry.keys()].filter((id) => !placed.has(id))
export const districtOf = (id: string) => districts.find((d) => d.lessons.includes(id))

/** Every page in walking order. The debrief closes Ticket Rush. */
export const path = (registry: Registry) => [
  ...districts.flatMap((d) => {
    const here = d.lessons.filter((id) => registry.has(id))
    return d.id === 'tickets' ? [...here, 'Report'] : here
  }),
  ...loose(registry),
]
export const lessonsIn = (registry: Registry) =>
  districts.flatMap((d) => d.lessons).filter((id) => registry.has(id))

/** 0 to 3. Saves from before the map keep what they earned. */
export function starsOf(registry: Registry, packs: Save['packs'], id: string): number {
  const mod = registry.get(id)
  const record = packs[id]
  if (!mod || record === undefined) return 0
  if (mod.meta.engine === 'lab') return labStars(labRecord.parse(record))
  const proofs = mastery(new Map([[id, mod]]), packs)
  const least = Math.min(
    ...mod.meta.skills.map((s) => levels.indexOf(proofs.get(s.id)?.level ?? 'unseen')),
  )
  const solved = least >= levels.indexOf('guided')
  const passed = least >= levels.indexOf('transfer')
  const question = districts[0]?.lessons.indexOf(id) ?? -1
  if (question < 0) return Number(solved) + Number(least >= 3) + Number(passed)
  const report = packs.Report === undefined ? null : reportSchema.parse(packs.Report)
  const explained = solved && report?.answers[question] === rightAnswers[question]
  return Number(solved) + Number(passed) + Number(explained)
}

export function dueReviews(registry: Registry, packs: Save['packs'], now = Date.now()) {
  return lessonsIn(registry).filter((id) => {
    if (packs[id] === undefined) return false
    if (registry.get(id)?.meta.engine === 'lab') return reviewDue(labRecord.parse(packs[id]), now)
    const when =
      packs.Report === undefined ? undefined : reportSchema.parse(packs.Report).reviews[id]
    return !!when && Date.parse(when) <= now
  })
}

/** Back to the open level, or on to the first one without a star. */
export function nextStep(registry: Registry, save: Save): string {
  const { resume } = save.preferences
  const stars = (id: string) => starsOf(registry, save.packs, id)
  const all = lessonsIn(registry)
  if (resume && all.includes(resume) && stars(resume) < 3) return resume
  const from = resume ? all.indexOf(resume) + 1 : 0
  const ahead = [...all.slice(from), ...all.slice(0, from)]
  return ahead.find((id) => stars(id) === 0) ?? ahead.find((id) => stars(id) < 3) ?? 'DAY-01'
}
