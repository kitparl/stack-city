import { type Frame, RULES, type RunSpec } from './contract'

export type Checks = { served: boolean; drained: boolean; fresh: boolean; budget: boolean }
export type Verdict = { checks: Checks; pass: boolean; efficient: boolean }

export function gradeFrame(spec: RunSpec, frame: Frame): Verdict {
  const total = RULES.ticks * (RULES.mixes[spec.mix].event + RULES.mixes[spec.mix].live)
  const checks = {
    served: frame.correct === total,
    drained: frame.pending === 0,
    fresh: frame.incorrect === 0 && frame.freshnessViolations === 0,
    budget: frame.cost <= RULES.budget,
  }
  const pass = frame.tick === RULES.ticks && !spec.preview && Object.values(checks).every(Boolean)
  return { checks, pass, efficient: pass && frame.cost <= RULES.costs.cache }
}
