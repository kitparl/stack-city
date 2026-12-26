import { runScenario } from '../engine'
import { evaluate } from '../engine/evaluate'
import { Workbench } from '../ui'
import { recordSchema } from '../ui/progress'
import { sqlAdapter } from '../modules/sql/adapter'
import { missing } from '../modules/sql/data'
import { bookingAdapter } from '../modules/booking/adapter'
import { type Adapter, type Pack, register, words } from './registry'

const queue: Adapter = {
  engine: 'queue',
  units: ['pending'],
  build(meta) {
    if (meta.version !== 1) throw Error('unsupported queue')
    return {
      embedded: true,
      panel: ({ store, menu, onward, tools }) => (
        <Workbench
          runScenario={runScenario}
          store={store}
          menu={menu}
          onward={onward}
          tools={tools}
        />
      ),
      parse: (data) => recordSchema.parse(data),
      evidence: (data) => {
        const { shown, hints, attempts } = recordSchema.parse(data)
        const sample = shown.transfer ?? shown.repair ?? shown.api ?? shown.traced
        const pending = sample
          ? (runScenario(sample.spec).frames[sample.tick - 1]?.pending ?? 0)
          : 0
        return meta.skills.map(({ id }, i) => {
          const applied = [shown.api, shown.efficient, shown.traced][i]
          return {
            skill: id,
            level:
              shown.transfer && shown.repair
                ? 'transfer'
                : applied || shown.repair
                  ? hints
                    ? 'guided'
                    : 'independent'
                  : attempts.length
                    ? 'introduced'
                    : 'unseen',
            value: shown.transfer || shown.repair ? 0 : pending,
          }
        })
      },
      async recheck(data) {
        const { shown } = recordSchema.parse(data)
        if (!shown.repair || !shown.transfer) return null
        for (const [proof, mix] of [
          [shown.repair, 'normal'],
          [shown.transfer, 'changed'],
        ] as const) {
          if (
            proof.tick !== 100 ||
            proof.spec.mix !== mix ||
            evaluate(runScenario(proof.spec)) === 'retry'
          )
            return null
        }
        return words(
          'Surge replay served 1,200 fresh answers. Nobody waited at the end.',
          'Bheed mein 1,200 sahi jawab. Aakhir mein koi wait nahi kar raha.',
        )
      },
    }
  },
}
const skill = (id: string, en: string, hi: string) => ({ id, title: words(en, hi) })
export const ticketPacks: Pack[] = [
  {
    meta: {
      id: 'TR-01',
      engine: 'queue',
      unit: 'pending',
      unitLabel: words('requests waiting', 'requests baaki'),
      version: 1,
      subject: 'HLD',
      title: words('The line outside Gate 4', 'Gate 4 ke bahar ki line'),
      requires: [],
      skills: [
        skill('Q1', 'Database saturation', 'Database ki seema'),
        skill('Q2', 'Fresh reads', 'Taaza jaankari'),
        skill('Q3', 'Queue accounting', 'Queue ka hisaab'),
      ],
    },
  },
  {
    meta: {
      id: 'TR-02',
      engine: 'sqlite',
      unit: 'rows',
      unitLabel: words('rows', 'rows'),
      version: 1,
      subject: 'SQL',
      title: words('The missing confirmations', 'Gum hue confirmations'),
      requires: ['TR-01'],
      skills: [
        skill('S1', 'Eligible tickets', 'Sahi tickets'),
        skill('S2', 'Absence of a send', 'Send ka record nahi'),
        skill('S3', 'Missing rows and NULL', 'Missing rows aur NULL'),
      ],
    },
    content: missing,
  },
  {
    meta: {
      id: 'TR-03',
      engine: 'booking',
      unit: 'effects',
      unitLabel: words('confirmations', 'confirmations'),
      version: 1,
      subject: 'HLD',
      title: words('The last seat', 'Aakhri seat'),
      requires: ['TR-02'],
      skills: [
        skill('B1', 'Atomic claim', 'Atomic claim'),
        skill('B2', 'Retry identity', 'Retry ki pehchaan'),
        skill('B3', 'Intent mismatch', 'Badli hui request'),
      ],
    },
  },
]
const extra = import.meta.glob<Pack>('./packs/*.json', { eager: true, import: 'default' })
const listed = import.meta.glob<Pack[]>('../modules/*/catalog.ts', {
  eager: true,
  import: 'default',
})
const plugins = import.meta.glob<Adapter>('../modules/*/plugin.ts', {
  eager: true,
  import: 'default',
})
export const adapters = [queue, sqlAdapter, bookingAdapter, ...Object.values(plugins)]
export const catalog = register(adapters, [
  ...ticketPacks,
  ...Object.values(listed).flat(),
  ...Object.values(extra),
])
