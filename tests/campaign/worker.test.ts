import { it, expect, vi, afterEach } from 'vitest'
import { submit } from '../../src/modules/sql/client'
import { missing } from '../../src/modules/sql/data'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
it('discards stalled and cancelled workers, ignores late replies and starts a fresh generation', async () => {
  vi.useFakeTimers()
  const terminate = vi.fn()
  const receive: ((data: unknown) => void)[] = []
  vi.stubGlobal(
    'MessageChannel',
    class {
      port1 = { close: vi.fn(), onmessage: (_e: { data: unknown }) => {} }
      port2 = {}
      constructor() {
        receive.push((data) => this.port1.onmessage({ data }))
      }
    },
  )
  vi.stubGlobal(
    'Worker',
    class {
      postMessage = vi.fn()
      terminate = terminate
    },
  )
  const c = new AbortController()
  const run = () => submit('select 1', missing.cases, c.signal)
  const boot = run()
  vi.advanceTimersByTime(12000)
  expect(await boot).toMatchObject({ error: { code: 'timeout' } })
  const stuck = run()
  receive[1]?.('ready')
  vi.advanceTimersByTime(2000)
  expect(await stuck).toMatchObject({ error: { code: 'timeout' } })
  const retry = run()
  const success = { ok: true, tables: [], version: 'test' }
  receive[1]?.({ ok: false, error: { code: 'limit' } })
  receive[2]?.('ready')
  receive[2]?.(success)
  expect(await retry).toEqual(success)
  const cancel = run()
  c.abort()
  expect(await cancel).toMatchObject({ error: { code: 'cancelled' } })
  expect(await run()).toMatchObject({ error: { code: 'cancelled' } })
  expect(terminate).toHaveBeenCalledTimes(4)
  expect(vi.getTimerCount()).toBe(0)
})
