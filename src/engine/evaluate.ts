import { RULES, type RunResult } from '../core/tr01/contract'

// Grade validated engine observations separately from the v1 playback payload.
export function evaluate(run: RunResult): 'retry' | 'pass' | 'efficient' {
  const final = run.frames.at(-1)
  const mix = RULES.mixes[run.spec.mix]
  if (
    run.source !== 'engine' ||
    run.spec.preview ||
    run.frames.length !== RULES.ticks ||
    final?.tick !== RULES.ticks ||
    final.correct !== RULES.ticks * (mix.event + mix.live) ||
    final.incorrect !== 0 ||
    final.pending !== 0 ||
    final.freshnessViolations !== 0 ||
    final.cost > RULES.budget
  )
    return 'retry'
  return final.cost <= 3 ? 'efficient' : 'pass'
}
