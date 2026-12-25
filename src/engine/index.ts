import {
  type Frame,
  type RunScenario,
  runSchema,
  specSchema,
  type TraceEvent,
} from '../core/tr01/contract'
import { simulate } from './simulation'

export const runScenario: RunScenario = (input) => {
  const spec = specSchema.parse(input)
  const frames: Frame[] = []
  const trace: TraceEvent[] = []
  for (const { frame, events } of simulate(spec)) {
    frames.push(frame)
    trace.push(...events)
  }
  return runSchema.parse({ source: 'engine', spec, frames, trace })
}
