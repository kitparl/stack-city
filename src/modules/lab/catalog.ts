import type { Pack } from '../../campaign/registry'
import { words } from '../../campaign/registry'

type Row = [id: string, title: [string, string], skill: [string, string]]
/** Titles only. The level itself loads when it is opened. */
const rows: Row[] = [
  [
    'LLD-01',
    ['Prices that keep changing', 'Prices jo badalte rehte hain'],
    ['Replaceable rules', 'Badalne wale rules'],
  ],
  [
    'LLD-02',
    ['One booking, three listeners', 'Ek booking, teen sunne wale'],
    ['Events between parts', 'Parts ke beech events'],
  ],
  [
    'LLD-03',
    ['A refund that cannot be paid twice', 'Refund jo do baar na jaaye'],
    ['State transitions', 'State ke badlav'],
  ],
  ['LLD-04', ['Fewer layers', 'Kam layers'], ['Useful boundaries', 'Kaam ki boundaries']],
  ['DSA-01', ['Queue or stack', 'Queue ya stack'], ['Order of service', 'Baari ka order']],
  [
    'DSA-02',
    ['Too many tickets in one drawer', 'Ek drawer mein bahut tickets'],
    ['Hash buckets', 'Hash buckets'],
  ],
  [
    'DSA-03',
    ['The nearest free gate', 'Sabse paas ka khaali gate'],
    ['Breadth-first search', 'Breadth-first search'],
  ],
  [
    'DSA-04',
    ['The fastest way, not the shortest', 'Sabse tez raasta, sabse chhota nahi'],
    ['Weighted paths', 'Weighted raaste'],
  ],
  [
    'SQL-01',
    ['The fan without a city', 'Bina city wala fan'],
    ['Filters, NULL and order', 'Filter, NULL aur order'],
  ],
  [
    'SQL-03',
    ['Money counted twice', 'Do baar gina hua paisa'],
    ['Joins and groups', 'Joins aur groups'],
  ],
  [
    'SQL-04',
    ['The best two of every stand', 'Har stand ke top do'],
    ['Window functions', 'Window functions'],
  ],
  ['DB-01', ['When the index loses', 'Jab index haarta hai'], ['Choosing indexes', 'Index chunna']],
  [
    'DB-02',
    ['Two writes, one winner', 'Do writes, ek winner'],
    ['Concurrent updates', 'Ek saath updates'],
  ],
  [
    'DB-03',
    ['Back to just before the mistake', 'Galti se theek pehle'],
    ['Backup and recovery', 'Backup aur recovery'],
  ],
  [
    'HLD-02',
    ['One server goes quiet', 'Ek server chup ho gaya'],
    ['Health checks', 'Health checks'],
  ],
  [
    'HLD-03',
    ['The moment the cache goes cold', 'Jis pal cache thanda hua'],
    ['Cache stampedes', 'Cache par bheed'],
  ],
  [
    'HLD-04',
    ['Room for a burst, not for a flood', 'Jhatka chalega, baadh nahi'],
    ['Rate limits', 'Rate limits'],
  ],
  [
    'MDB-01',
    ['What belongs in one document', 'Ek document mein kya rahe'],
    ['Embed or reference', 'Embed ya reference'],
  ],
  [
    'MDB-02',
    ['Comments without end', 'Comments jo khatam na hon'],
    ['Growing arrays', 'Badhti arrays'],
  ],
  [
    'MDB-03',
    ['A filter that matches too much', 'Filter jo zyada pakadta hai'],
    ['Array filters', 'Array ke filters'],
  ],
  [
    'MDB-04',
    ['The order of a pipeline', 'Pipeline ka order'],
    ['Aggregation stages', 'Aggregation ke stages'],
  ],
  [
    'DST-02',
    ['The booking that vanished', 'Booking jo gayab hui'],
    ['Reading your own write', 'Apna likha padhna'],
  ],
  ['DST-03', ['Help that hurts', 'Madad jo nuksaan kare'], ['Retry storms', 'Retry ka toofan']],
  [
    'DST-04',
    ['Which dial is full?', 'Kaunsa dial full hai?'],
    ['Finding the bottleneck', 'Bottleneck dhoondhna'],
  ],
  ['KAF-01', ['Paid before created', 'Banne se pehle paid'], ['Keys and order', 'Keys aur order']],
  [
    'KAF-02',
    ['One match, one tired reader', 'Ek match, ek thaka reader'],
    ['Hot partitions', 'Hot partitions'],
  ],
  ['KAF-03', ['Deploy night', 'Deploy ki raat'], ['Rebalancing', 'Rebalancing']],
  [
    'KAF-04',
    ['Crash at the worst moment', 'Sabse bure pal par crash'],
    ['Offsets and duplicates', 'Offsets aur duplicates'],
  ],
  [
    'ARC-01',
    ['Three modules out of one', 'Ek mein se teen modules'],
    ['Cohesion and coupling', 'Cohesion aur coupling'],
  ],
  [
    'ARC-02',
    ['One slow neighbour', 'Ek slow padosi'],
    ['Isolating failure', 'Failure ko alag rakhna'],
  ],
  [
    'ARC-03',
    ['To split or not to split', 'Todna hai ya nahi'],
    ['Service boundaries', 'Service boundaries'],
  ],
  [
    'ARC-04',
    ['Move house without closing the shop', 'Dukaan band kiye bina ghar badlo'],
    ['Safe migration', 'Safe migration'],
  ],
  [
    'NET-01',
    ['The page that takes three seconds', 'Teen second wala page'],
    ['Reading evidence', 'Saboot padhna'],
  ],
  [
    'OPS-01',
    ['Let 5% find the bug', '5% ko bug dhoondhne do'],
    ['Canary and error budget', 'Canary aur error budget'],
  ],
  [
    'OS-01',
    ['One processor, many orders', 'Ek processor, kai orders'],
    ['Scheduling', 'Scheduling'],
  ],
  ['ML-01', ['What a mistake costs', 'Galti ka daam'], ['Decision thresholds', 'Faisle ki line']],
  [
    'ML-02',
    ['Perfect on the laptop', 'Laptop par perfect'],
    ['Safe model release', 'Model ka safe release'],
  ],
  [
    'RAG-01',
    ['The answer was in the drawer', 'Jawab drawer mein tha'],
    ['Retrieval recall', 'Retrieval recall'],
  ],
  ['RAG-02', ['Says who?', 'Kisne kaha?'], ['Checking sources', 'Source check karna']],
  [
    'AGT-01',
    ['A helper with a credit card', 'Credit card wala helper'],
    ['Tool limits and approval', 'Tool limits aur manzoori'],
  ],
  [
    'AGT-02',
    ['Too many helpers', 'Zyada helpers'],
    ['Splitting agent work', 'Agent ka kaam baantna'],
  ],
  [
    'FIN-01',
    ['Final: The opening bell', 'Final: Pehli ghanti'],
    ['Capacity end to end', 'Shuru se ant tak capacity'],
  ],
  [
    'FIN-02',
    ['Final: The late train', 'Final: Late train'],
    ['Notifications under pressure', 'Dabaav mein notifications'],
  ],
  [
    'FIN-03',
    ['Final: Refund weekend', 'Final: Refund weekend'],
    ['Money exactly once', 'Paisa theek ek baar'],
  ],
  [
    'FIN-04',
    ['Final: The second city', 'Final: Doosra sheher'],
    ['Data in two regions', 'Do regions mein data'],
  ],
]
const pack = ([id, title, skill]: Row): Pack => ({
  meta: {
    id,
    subject: id.split('-')[0],
    engine: 'lab',
    version: 1,
    title: words(...title),
    skills: [{ id: `${id}.1`, title: words(...skill) }],
    requires: [],
    unit: 'stars',
    unitLabel: words('stars', 'stars'),
  },
})
export const lessonIds = rows.map(([id]) => id)
const packs: Pack[] = [
  ...rows.map(pack),
  pack(['BOX-01', ['Sandbox', 'Sandbox'], ['Free experiments', 'Khule experiments']]),
]
export default packs
