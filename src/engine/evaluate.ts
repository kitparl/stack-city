import { gradeFrame } from '../core/tr01/assessment'
import { RULES, type RunResult } from '../core/tr01/contract'

// Grade validated engine observations separately from the v1 playback payload.
export function evaluate(run: RunResult): 'retry' | 'pass' | 'efficient' {
  const final = run.frames.at(-1)
  if (run.source !== 'engine' || run.frames.length !== RULES.ticks || !final) return 'retry'
  const result = gradeFrame(run.spec, final)
  return !result.pass ? 'retry' : result.efficient ? 'efficient' : 'pass'
}
