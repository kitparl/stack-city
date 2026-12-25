import type { PanelProps } from '../../../src/campaign/registry'
import { lookup, restore } from './pages'
export default function List({ locale, record, update }: PanelProps) {
  const en = locale === 'en'
  const r = record === undefined ? null : restore(record)
  return (
    <section>
      <h2>{en ? 'Find key 73' : 'Key 73 dhoondo'}</h2>
      <ol>
        <li>P0 · &lt; 50 → P1 · ≥ 50 → P2</li>
        {(['P1', 'P2'] as const).map((leaf) => (
          <li key={leaf}>
            <button type="button" onClick={() => update(lookup({ kind: 'lookup', key: 73, leaf }))}>
              {leaf}
            </button>
          </li>
        ))}
      </ol>
      {r ? (
        <p role="status">
          {r.path.join(' → ')} · {r.pageReads} {en ? 'page reads' : 'pages padhe'} ·{' '}
          {r.found ? (en ? 'Found 73' : '73 mila') : en ? 'Try again' : 'Fir se'}
        </p>
      ) : null}
    </section>
  )
}
