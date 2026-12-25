import '../../platform/validation'
import init from '@sqlite.org/sqlite-wasm'
import { execute } from './execute'

self.onmessage = async (event: MessageEvent) => {
  const port = event.ports[0]
  if (!port) return
  try {
    const api = await init()
    port.postMessage('ready')
    port.postMessage(execute(api, event.data))
  } catch {
    port.postMessage({ ok: false, error: { code: 'unavailable' } })
  } finally {
    port.close()
  }
}
