import type { Answer, Dataset, Issue, Source } from './data'

// One port and worker per submission. A late reply cannot complete a newer run.
export function submit(
  sql: string,
  sets: (Dataset | Source)[],
  signal: AbortSignal,
): Promise<Answer> {
  return new Promise((resolve) => {
    let worker: Worker | undefined
    let done = false
    const { port1, port2 } = new MessageChannel()
    const finish = (answer: Answer) => {
      if (done) return
      done = true
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      port1.close()
      worker?.terminate()
      resolve(answer)
    }
    const stop = (code: Issue['code']) => finish({ ok: false, error: { code } })
    const cancel = () => stop('cancelled')
    let timer = setTimeout(() => stop('timeout'), 12000)
    if (signal.aborted) return cancel()
    signal.addEventListener('abort', cancel, { once: true })
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onerror = () => stop('unavailable')
      port1.onmessage = (e: MessageEvent<Answer | 'ready'>) => {
        if (done) return
        if (e.data !== 'ready') return finish(e.data)
        clearTimeout(timer)
        timer = setTimeout(() => stop('timeout'), 2000)
      }
      worker.postMessage({ sql, sets }, [port2])
    } catch {
      stop('unavailable')
    }
  })
}
