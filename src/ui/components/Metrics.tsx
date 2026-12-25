import type { Copy } from '../../../content/ui/messages'
import { type Frame, RULES } from '../../core/tr01/contract'
import { num } from '../format'

export function Metrics({
  copy,
  frame,
  cost,
  sample,
  caption,
}: {
  copy: Copy
  frame: Frame | null
  cost: number
  sample: boolean
  caption: string
}) {
  const items = [
    { id: 'correct', value: frame?.correct, of: num(1200), tone: 'good' },
    { id: 'pending', value: frame?.pending, tone: frame?.pending ? 'warn' : 'good' },
    { id: 'incorrect', value: frame?.incorrect, tone: frame?.incorrect ? 'bad' : 'good' },
    { id: 'cost', value: cost, of: num(RULES.budget), tone: 'plain' },
  ] as const
  return (
    <section className="metrics" aria-label={copy.metrics.label}>
      <p className="metrics-caption">
        {caption}
        {sample && <span className="tag">{copy.preview.tag}</span>}
      </p>
      <dl>
        {items.map((item) => (
          <div
            key={item.id}
            data-metric={item.id}
            data-tone={item.value === undefined ? 'plain' : item.tone}
          >
            <dt>{copy.metrics[item.id]}</dt>
            <dd>
              <span data-value>{item.value === undefined ? '–' : num(item.value)}</span>
              {item.value === undefined && <span className="sr-only">{copy.metrics.unseen}</span>}
              {'of' in item && <small>{copy.metrics.of(item.of)}</small>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
