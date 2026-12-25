// Separate bounded rerun to distinguish editor undo allocations from worker retries.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch(
    process.env.METAL ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] } : {},
  )
  try {
    const p = await b.newPage()
    const session = await p.context().newCDPSession(p)
    await p.goto('http://127.0.0.1:4791/#TR-02')
    await p.waitForSelector('#sql')
    const sizes = async (n) => {
      await p.waitForTimeout(250)
      await session.send('HeapProfiler.collectGarbage')
      const heap = await session.send('Runtime.getHeapUsage')
      const dom = await session.send('Memory.getDOMCounters')
      console.log(n, heap.usedSize, dom.nodes, p.workers().length)
      assert.equal(p.workers().length, 0)
    }
    const run = async () => {
      await p.evaluate(() =>
        [...document.querySelectorAll('button')].find((b) => b.textContent === 'Run query').click(),
      )
      await p.waitForFunction(
        () =>
          !document.querySelector('#sql').readOnly &&
          document.body.textContent.includes('lists correct'),
      )
    }
    await run()
    await sizes(0)
    for (let n = 1; n <= 100; n++) {
      await run()
      if (n % 20 === 0) await sizes(n)
    }
  } finally {
    await b.close()
  }
})()
