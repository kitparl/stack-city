import { describe, expect, it } from 'vitest'
import { mockRun } from '../../src/core/tr01/fixtures'
import { runScenario } from '../../src/engine'
import { designFor } from '../../src/ui/observe'
import { usualCache, withoutTool, withTool } from '../../src/ui/placement'
import { emptyJournal, fromRecord, provenBy, toRecord, withProof } from '../../src/ui/progress'
import { createSession, designKey, sessionReducer } from '../../src/ui/session'

const plain = designFor('normal', [])
const cached = withTool(plain, 'cache', usualCache)
const unsafe = withTool(plain, 'cache', { event: true, live: true, unsafe: true })
const reduce = sessionReducer(runScenario)

describe('placement', () => {
  it('routes only the chosen reads and undoes them on removal', () => {
    expect(cached.routes).toEqual({ event: 'cache', live: 'database' })
    expect(unsafe).toMatchObject({ preview: true, routes: { event: 'cache', live: 'cache' } })
    expect(withoutTool(unsafe, 'cache')).toEqual(plain)
  })
})

describe('evidence', () => {
  const at = (spec: typeof plain, tick: number) => provenBy(runScenario(spec), tick, 12)

  it('needs the last tick before a design proves anything', () => {
    expect(at(cached, 99)).not.toContain('repair')
    expect(at(cached, 100)).toEqual(expect.arrayContaining(['repair', 'efficient']))
  })

  it('records the useful failures too', () => {
    expect(at(designFor('normal', ['api']), 100)).toContain('api')
    expect(at(unsafe, 100)).toContain('stale')
    expect(at(unsafe, 100)).not.toContain('repair')
  })

  it('counts the surge separately from the first repair', () => {
    const surge = at(designFor('changed', ['database']), 100)
    expect(surge).toContain('transfer')
    expect(surge).not.toContain('repair')
  })

  it('gives nothing for sample data', () => {
    expect(provenBy(mockRun(plain), 100, 12)).toEqual([])
  })

  it('keeps the first proof', () => {
    const once = withProof(emptyJournal(), ['repair'], cached, 100)
    expect(withProof(once, ['repair'], plain, 100)).toBe(once)
  })
})

describe('mission record', () => {
  it('rebuilds the same moment from designs alone', () => {
    let session = reduce(createSession(), { type: 'configure', spec: cached })
    session = reduce(session, { type: 'step' })
    session = reduce(session, { type: 'seek', tick: 40 })
    const journal = { ...emptyJournal(), note: 'Asha', hints: 2 }
    const text = JSON.stringify(toRecord(session, journal))
    expect(text).not.toContain('frames')
    const back = fromRecord(JSON.parse(text), runScenario)
    expect(back?.journal).toEqual(journal)
    expect(back?.session).toEqual({ ...session, playing: false })
  })

  it('refuses records it cannot replay', () => {
    const record = toRecord(createSession(), emptyJournal())
    expect(fromRecord({ ...record, cursor: 101 }, runScenario)).toBeNull()
    expect(fromRecord({ ...record, rules: 'other' }, runScenario)).toBeNull()
    expect(fromRecord(null, runScenario)).toBeNull()
  })
})

describe('opening a saved moment', () => {
  it('shows that design at that tick as one undoable change', () => {
    const opened = reduce(createSession(), { type: 'open', spec: cached, tick: 30 })
    expect(designKey(opened.design)).toBe(designKey(cached))
    expect(opened).toMatchObject({ cursor: 30, playing: false })
    const back = reduce({ ...opened, branched: true }, { type: 'undo' })
    expect(designKey(back.design)).toBe(designKey(plain))
  })
})
