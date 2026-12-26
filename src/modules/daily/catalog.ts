import { type Pack, words } from '../../campaign/registry'

const packs: Pack[] = [
  {
    meta: {
      id: 'DAY-01',
      subject: 'Daily',
      engine: 'daily',
      version: 1,
      title: words('Daily incident', 'Aaj ki gadbad'),
      skills: [{ id: 'DAY.1', title: words('Mixed practice', 'Mili-juli practice') }],
      requires: [],
      unit: 'days',
      unitLabel: words('days solved', 'din solve kiye'),
    },
  },
]
export default packs
