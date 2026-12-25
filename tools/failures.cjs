const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = 'http://127.0.0.1:4792/stack-city/'
;(async () => {
  const b = await chromium.launch(
    process.env.METAL ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] } : {},
  )
  const c = await b.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  const p = await c.newPage()
  p.setDefaultTimeout(25000)
  const see = (s) => p.getByText(s).first().waitFor()
  const run = () => p.press('#sql', 'Control+Enter')
  const ok = () => see('4 / 4 lists correct')
  const sql =
    "SELECT t.id,t.seat FROM tickets t WHERE t.status='confirmed' AND NOT EXISTS (SELECT 1 FROM notifications n WHERE n.ticket_id=t.id AND n.result='sent') ORDER BY t.id"
  const block = (r) => r.abort()
  try {
    await c.route('**/Editor-*.js', block)
    await p.goto(base + '#TR-02')
    await see('Mission could not load')
    await c.unroute('**/Editor-*.js', block)
    await p.getByText('Mission could not load. Retry').tap()
    await p.waitForSelector('#sql')
    await p.fill('#sql', sql)
    for (const [width, height] of [
      [844, 390],
      [320, 650],
      [683, 384],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height })
      assert.equal(await p.inputValue('#sql'), sql)
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    }
    await p.waitForSelector('.stand[data-ready=true]')
    await p
      .locator('.stand canvas')
      .evaluate((canvas) =>
        canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(),
      )
    await p.waitForSelector('.stand[data-flat=true]')
    assert.equal(await p.inputValue('#sql'), sql)
    await c.route('**/*.wasm', block)
    await run()
    await see('SQLite could not start')
    await c.unroute('**/*.wasm', block)
    await run()
    await ok()
    await c.route(
      '**/worker-*.js',
      async (r) => {
        await new Promise((res) => setTimeout(res, 900))
        await r.continue().catch(() => {})
      },
      { times: 1 },
    )
    await run()
    await see('Stop query')
    const start = performance.now()
    await p.getByText('Stop query', { exact: true }).tap()
    await see('draft is safe')
    console.log('Cancel click + confirmation ms', Math.round(performance.now() - start))
    assert.equal(await p.inputValue('#sql'), sql)
    await run()
    await ok()
    await p.fill(
      '#sql',
      'select count(*) from tickets a,tickets b,tickets c,tickets d,tickets e,tickets f,tickets g',
    )
    await run()
    await see('Query limit reached')
    await p.fill('#sql', sql)
    await run()
    await ok()
    console.log(
      'Mission retry, rotation, WebGL loss, WASM block, cancel, VM budget, clean retry PASS',
    )
    await p.selectOption('.chapter', 'TR-03')
    await p.getByRole('button', { name: 'Play', exact: true }).tap()
    // Headless tabs remain foreground. Exercise the visibility handler explicitly.
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await see('Play')
    const before = await p.inputValue('.race input[type=range]')
    await p.waitForTimeout(1000)
    assert.equal(await p.inputValue('.race input[type=range]'), before)
    await p.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await p.getByRole('button', { name: 'Step', exact: true }).tap()
    const cursor = await p.inputValue('.race input[type=range]')
    await p.reload()
    await p.waitForSelector('.race-log')
    assert.equal(await p.inputValue('.race input[type=range]'), cursor)
    await p.locator('.file-tools summary').click()
    const disk = () => p.evaluate(() => localStorage.getItem('stack-city/save'))
    const original = await disk()
    assert(original)
    const button = (name) => p.getByRole('button', { name, exact: true })
    const upload = (name, mimeType, buffer = Buffer.from(original)) =>
      p.setInputFiles('input[type=file]', { name, mimeType, buffer })
    for (const invalid of [
      ['file.txt', 'application/json'],
      ['file.json', 'image/png'],
      ['file.json', 'application/json', Buffer.alloc(2000001)],
    ]) {
      await upload('good.json', 'application/json')
      await button('Replace my progress').waitFor()
      await upload(...invalid)
      await p.getByRole('status').filter({ hasText: 'Nothing changed' }).waitFor()
      assert.equal(await button('Replace my progress').count(), 0)
    }
    // Resolve a valid, slow file after the player has already requested a reset.
    await p.evaluate(() => {
      const read = File.prototype.text
      File.prototype.text = async function () {
        await new Promise((resolve) => { window.finishRead = resolve })
        return read.call(this)
      }
    })
    await upload('slow.json', 'application/json')
    await button('Start over').click()
    await p.evaluate(() => window.finishRead())
    await p.waitForTimeout(200)
    await button('Yes, start over').waitFor()
    assert.equal(await button('Replace my progress').count(), 0)
    await button('Keep my progress').click()
    assert.equal(await disk(), original)
    console.log('Import type, extension, size, pending read and reset cancellation PASS')
    await p.goto(base + '#gone')
    await see('This pack is missing')
    console.log('Simulated hide pause, seek restore, missing subject PASS')
    await p.goto(base + '#TR-02')
    await p.waitForSelector('#sql')
    const summary = p.getByText('See the two tables', { exact: true })
    if (!(await button('notifications').isVisible())) await summary.click()
    await button('notifications').click()
    await see('ticket_id INTEGER?')
    await button('tickets').click()
    await see('seat TEXT')
    const draft = await p.inputValue('#sql')
    await p.getByText('New to SQL? Try a small example').click()
    await button('Run example').click()
    await see('[[1],[3]]')
    const example = p.getByLabel('Practice SQL · ungraded')
    await example.fill((await example.inputValue()).replace('active = 1', 'active IS NULL'))
    await button('Run example').click()
    await see('[[2]]')
    await button('Return to my draft').click()
    assert.equal(await p.inputValue('#sql'), draft)
    const fresh = await c.newPage()
    await fresh.goto(base + '#TR-02')
    await fresh.fill('#sql', 'SELECT 9876')
    await fresh.waitForFunction(() =>
      localStorage.getItem('stack-city/save')?.includes('SELECT 9876'),
    )
    await p.fill('#sql', 'SELECT 4321')
    await p.getByRole('alert').filter({ hasText: 'not saving progress' }).waitFor()
    assert((await disk()).includes('SELECT 9876'))
    assert.equal(await p.inputValue('#sql'), 'SELECT 4321')
    console.log('Schema, NULL practice, original draft and two-tab save protection PASS')
  } finally {
    await b.close()
  }
})()
