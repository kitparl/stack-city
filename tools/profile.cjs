// Run against tools/preview.sh only. Playwright lives in a separate test directory.
const { chromium } = require('playwright')
const { writeFileSync, mkdirSync } = require('node:fs')
const assert = require('node:assert/strict')
const url = 'http://127.0.0.1:4791/'
const sql =
  "SELECT t.id,t.seat FROM tickets t WHERE t.status='confirmed' AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.ticket_id=t.id AND n.result='sent') ORDER BY t.id"
const reports = process.env.REPORTS || 'reports'
mkdirSync(reports, { recursive: true })
const duration = async (work) => {
  const t = performance.now()
  await work()
  return Math.round(performance.now() - t)
}
const summary = (a) => {
  const s = a.slice().sort((a, b) => a - b)
  return {
    n: s.length,
    p50: s[Math.floor(s.length * 0.5)],
    p95: s[Math.floor(s.length * 0.95)],
    max: s.at(-1),
  }
}
async function measure(browser, id, phone) {
  const context = await browser.newContext({
    viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    hasTouch: phone,
    isMobile: phone,
    deviceScaleFactor: phone ? 2 : 1,
  })
  const p = await context.newPage(),
    cdp = await context.newCDPSession(p)
  p.setDefaultTimeout(45000)
  const record = { id, phone, browser: browser.version(), errors: [], loads: [] }
  p.on('pageerror', (e) => record.errors.push(e.message.slice(0, 120)))
  p.on('console', (e) => {
    if (e.type() === 'error') record.errors.push(e.text().slice(0, 160))
  })
  await cdp.send('Network.enable')
  if (phone) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 80,
      downloadThroughput: 1125000,
      uploadThroughput: 375000,
    })
  }
  if (id === 'TR-01')
    await p.addInitScript(() => {
      if (!localStorage.getItem('stack-city/save'))
        localStorage.setItem(
          'stack-city/save',
          JSON.stringify({
            format: 'stack-city-save',
            version: 1,
            savedAt: new Date().toISOString(),
            preferences: { locale: 'en', still: false, view: '3d', quality: 'low' },
            packs: {},
          }),
        )
    })
  await p.addInitScript(() => {
    window.stalls = []
    new PerformanceObserver((batch) => {
      for (const t of batch.getEntries()) window.stalls.push(Math.round(t.duration))
    }).observe({ type: 'longtask', buffered: true })
  })
  const ready = {
    'TR-01': '.city[data-ready=true]',
    'TR-02': '.stand[data-ready=true]',
    'TR-03': '.stand[data-ready=true]',
    Report: '.arena',
  }
  const ui = { 'TR-01': '.briefing', 'TR-02': '#sql', 'TR-03': '.race-log', Report: '.report-grid' }
  const run = async () => {
    await p.press('#sql', 'Control+Enter')
    await p.getByText('4 / 4 lists correct').first().waitFor()
  }
  let load
  p.on('response', (r) => {
    if (!r.url().startsWith(url)) throw Error('unexpected origin')
    load.files.push({
      name: r.url().slice(url.length).split('#')[0] || 'index.html',
      encoding: r.headers()['content-encoding'],
      bytes: Number(r.headers()['content-length']),
    })
  })
  for (const pass of ['cold', 'warm']) {
    load = { pass, files: [] }
    const start = performance.now()
    if (pass === 'cold') await p.goto(url + '#' + id)
    else await p.reload()
    await p.waitForSelector(id === 'TR-01' && pass === 'warm' ? '.run' : ui[id])
    load.ui = Math.round(performance.now() - start)
    await p.waitForSelector(ready[id])
    if (id === 'Report')
      await p.waitForFunction(() => document.querySelector('.arena')?.width === 800)
    load.scene = Math.round(performance.now() - start)
    if (id === 'TR-02') {
      await p.fill('#sql', sql)
      load.query = await duration(run)
    }
    await p.waitForTimeout(350)
    load.requests = await p.evaluate(() =>
      [
        ...performance.getEntriesByType('navigation'),
        ...performance.getEntriesByType('resource'),
      ].map((e) => ({
        name: new URL(e.name).pathname,
        ms: Math.round(e.duration),
        transfer: e.transferSize,
        body: e.encodedBodySize,
      })),
    )
    load.stalls = await p.evaluate(() => window.stalls)
    record.loads.push(structuredClone(load))
  }
  if (id === 'TR-01') {
    if (await p.locator('.briefing').count())
      await p.locator('.briefing .actions button:last-child').click()
    await p.evaluate(() => {
      window.scrollTo(0, 0)
      window.stalls = []
    })
    await p.locator('.play').evaluate((b) => b.click())
    await p.evaluate(() => window.scrollTo(0, 0))
    record.render = await p.evaluate(async () => {
      const gl = document.querySelector('.city canvas').getContext('webgl2'),
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      const gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
      const frames = []
      let previous = performance.now()
      const start = previous
      await new Promise((resolve) => {
        function frame() {
          const now = performance.now()
          frames.push(Math.round((now - previous) * 10) / 10)
          previous = now
          if (now - start < 6000) requestAnimationFrame(frame)
          else resolve()
        }
        requestAnimationFrame(frame)
      })
      return {
        gpu,
        scene: { ...document.querySelector('.city canvas').dataset },
        frames,
        fps: Math.round((frames.length * 10000) / (previous - start)) / 10,
        stalls: window.stalls,
      }
    })
    record.render.stats = summary(record.render.frames)
    record.render.long = summary(record.render.stalls)
  }
  if (id === 'TR-02' && !phone) {
    const heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage')
      return {
        used: (await cdp.send('Runtime.getHeapUsage')).usedSize,
        workers: p.workers().length,
        nodes: (await cdp.send('Memory.getDOMCounters')).nodes,
      }
    }
    record.heap = [await heap()]
    const times = []
    for (let i = 1; i <= 20; i++) {
      await p.fill('#sql', sql + ' -- ' + i)
      times.push(await duration(run))
      if (i % 5 === 0) {
        await p.waitForTimeout(200)
        record.heap.push(await heap())
      }
    }
    record.retry = summary(times)
    record.save = await p.evaluate(() => new Blob([localStorage.getItem('stack-city/save')]).size)
  }
  console.log(
    id,
    phone,
    'UI,scene,query',
    record.loads.map((l) => [l.ui, l.scene, l.query]),
    'frames',
    record.render?.stats,
    'fps',
    record.render?.fps,
    'retry',
    record.retry,
    'errors',
    record.errors,
  )
  writeFileSync(
    reports + '/' + id + (phone ? '-phone' : '') + '.json',
    JSON.stringify(record, null, 2),
  )
  await context.close()
  assert.equal(record.errors.length, 0)
}
;(async () => {
  const b = await chromium.launch(
    process.env.METAL ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] } : {},
  )
  try {
    for (const phone of [false, true])
      for (const id of ['TR-01', 'TR-02', 'TR-03', 'Report']) {
        if (process.argv[2] && !process.argv[2].includes(id)) continue
        await measure(b, id, phone)
      }
  } finally {
    await b.close()
  }
})()
