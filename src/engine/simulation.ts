import { costOf, type Frame, RULES, type RunSpec, type TraceEvent } from '../core/tr01/contract'

type Admission = Extract<TraceEvent, { type: 'admit' }>
type Queued = Extract<TraceEvent, { type: 'enqueue' }>

// Internal iterator for a validated design. Each next() finishes exactly one
// tick. Between calls the queue and counters stay suspended without a clock.
export function* simulate(spec: RunSpec): Generator<{ frame: Frame; events: TraceEvent[] }> {
  const mix = RULES.mixes[spec.mix]
  const demand = mix.event + mix.live
  const api = spec.upgrades.includes('api') ? RULES.extraApi : RULES.api
  const database = spec.upgrades.includes('database') ? RULES.upgradedDatabase : RULES.database
  const cost = costOf(spec.upgrades)

  // Neither v1 workload can queue upstream. Never silently drop excess arrivals.
  if (demand > Math.min(RULES.gateway, api)) throw new Error('capacity.upstream')

  const queue: Queued[] = []
  let head = 0
  let seq = 0
  let arrivals = 0
  let cacheHits = 0
  let incorrect = 0
  let firstInvalidId: number | null = null

  for (let tick = 1; tick <= RULES.ticks; tick++) {
    const events: TraceEvent[] = []
    const hits: Admission[] = []
    const misses: Admission[] = []

    for (let ordinal = 1; ordinal <= demand; ordinal++) {
      const kind = ordinal <= mix.event ? 'event' : 'live'
      const requestId = ++arrivals
      const gateway: Admission = {
        seq: ++seq,
        tick,
        requestId,
        kind,
        type: 'admit',
        node: 'gateway',
      }
      const admission: Admission = { ...gateway, seq: ++seq, causeSeq: gateway.seq, node: 'api' }
      events.push(gateway, admission)
      if (spec.routes[kind] === 'cache') hits.push(admission)
      else misses.push(admission)
    }

    for (const hit of hits) {
      cacheHits++
      if (hit.kind === 'live') {
        incorrect++
        firstInvalidId ??= hit.requestId
      }
      events.push({
        ...hit,
        seq: ++seq,
        causeSeq: hit.seq,
        type: 'complete',
        node: 'cache',
        waitTicks: 0,
        freshness: hit.kind === 'live' ? 'stale' : 'reused',
      })
    }

    for (const miss of misses) {
      const entry: Queued = {
        ...miss,
        seq: ++seq,
        causeSeq: miss.seq,
        type: 'enqueue',
        node: 'database',
      }
      queue.push(entry)
      events.push(entry)
    }

    // The append-only queue is bounded by total arrivals. Its head is also
    // the cumulative DB completion count. Leave the tail pending at the deadline.
    const limit = Math.min(head + database, queue.length)
    while (head < limit) {
      const entry = queue[head++]
      if (!entry) throw new Error('queue.missing')
      events.push({
        ...entry,
        tick,
        seq: ++seq,
        causeSeq: entry.seq,
        type: 'complete',
        waitTicks: tick - entry.tick,
        freshness: 'fresh',
      })
    }

    const frame: Frame = {
      tick,
      arrivals,
      cost,
      cacheHits,
      databaseWork: head,
      admitted: { gateway: arrivals, api: arrivals, cache: cacheHits, database: queue.length },
      correct: head + cacheHits - incorrect,
      incorrect,
      pending: queue.length - head,
      freshnessViolations: incorrect,
      firstInvalidId,
    }
    if (frame.correct + incorrect + frame.pending !== arrivals)
      throw new Error('metrics.conservation')
    yield { frame, events }
  }
}
