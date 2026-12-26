import { type Pack, words } from '../../campaign/registry'

const packs: Pack[] = [
  {
    meta: {
      id: 'INT-01',
      subject: 'Interview',
      engine: 'interview',
      version: 1,
      title: words('Interview studio', 'Interview studio'),
      skills: [{ id: 'INT.1', title: words('System design practice', 'System design practice') }],
      requires: [],
      unit: 'rounds',
      unitLabel: words('rounds practised', 'rounds ki practice'),
    },
  },
]
export default packs
