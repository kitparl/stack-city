const pw = require('playwright')
const { AxeBuilder } = require('@axe-core/playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const out = process.env.REPORTS || 'reports'
fs.mkdirSync(out, { recursive: true })
const sql =
  "SELECT t.id,t.seat\nFROM tickets t LEFT JOIN notifications n\nON t.id=n.ticket_id AND n.result='sent'\nWHERE t.status='confirmed' AND n.id IS NULL\nORDER BY t.id"

async function play(kind, keyboard) {
  const url =
    kind === 'firefox' || keyboard ? 'http://127.0.0.1:4791/' : 'http://127.0.0.1:4792/stack-city/'
  const b = await pw[kind].launch({
    ...(keyboard
      ? { args: ['--disable-webgl'] }
      : kind === 'chromium' && process.env.METAL
        ? { channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] }
        : {}),
  })
  const label = keyboard ? 'keys' : kind
  const context = await b.newContext({
    reducedMotion: 'reduce',
    viewport:
      kind === 'webkit'
        ? { width: 390, height: 844 }
        : keyboard
          ? { width: 1366, height: 768 }
          : { width: 1440, height: 900 },
  })
  const p = await context.newPage(),
    errors = []
  p.on('pageerror', (e) => errors.push(e.message.slice(0, 100)))
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 120))
  })
  p.on('request', (r) => {
    if (!r.url().startsWith(url) || r.method() !== 'GET' || r.url().includes('?'))
      errors.push('unexpected request')
  })
  p.setDefaultTimeout(45000)
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('stack-city/save')).packs)
  const press = (k) => p.keyboard.press(k)
  async function tab(loc) {
    await loc.waitFor()
    for (let i = 0; i < 125; i++) {
      if (await loc.evaluate((el) => el === document.activeElement)) return
      await press('Tab')
    }
    throw Error('not reachable: ' + loc)
  }
  async function act(loc) {
    if (keyboard) {
      await tab(loc)
      await press('Enter')
    } else await loc.click()
  }
  const click = (s) => act(p.locator(s).first())
  const button = (name) =>
    act(p.getByRole('button', { name, exact: typeof name === 'string' }).first())
  const see = (t) => p.getByText(t).first().waitFor()
  const snap = async (tag) => {
    assert(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'overflow ' + tag,
    )
    if (keyboard || kind === 'webkit' || kind === 'chromium')
      await p.screenshot({ path: out + '/' + label + '-' + tag + '.png', fullPage: true })
    if (keyboard) {
      const a = await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      console.log(
        'axe',
        tag,
        a.violations.map((v) => [v.id, v.nodes[0].target]),
      )
      assert.equal(a.violations.length, 0)
    }
  }
  const fill = async (text) => {
    if (!keyboard) return p.fill('#sql', text)
    await tab(p.locator('#sql'))
    await press('Meta+a')
    await p.keyboard.insertText(text)
    if ((await p.inputValue('#sql')) !== text) {
      await press('Control+a')
      await p.keyboard.insertText(text)
    }
    assert.equal(await p.inputValue('#sql'), text)
  }
  const metrics = async (n) =>
    assert.equal((await p.locator('[data-value]').allTextContents())[1], String(n))
  try {
    console.log(label, b.version(), url)
    await p.goto(url)
    await p.waitForSelector('.briefing')
    if (!keyboard) await p.waitForSelector('.city[data-ready=true]')
    await snap('intro')
    await click('.briefing .primary')
    await p.waitForSelector('[data-hop]')
    await click('.waiting button')
    await click('.top-actions [lang=hi-Latn]')
    assert.equal(await p.inputValue('input.samples'), '2')
    await click('.top-actions [lang=en]')
    await click('.run')
    await metrics(600)
    await snap('jam')
    await click('[data-tool=cache]')
    await press('Escape')
    assert(await p.locator('[data-tool=cache]').evaluate((el) => el === document.activeElement))
    await click('[data-tool=cache]')
    await click('.placement .primary')
    await click('.run')
    await metrics(0)
    await snap('repaired')
    await click('.traffic button:last-of-type')
    await click('.run')
    await metrics(300)
    await click('[data-tool=cache]')
    await click('[data-tool=database]')
    await click('.placement .primary')
    await click('.run')
    await metrics(0)
    console.log(label, 'queue 600/0/300/0')
    if (keyboard) await button(/^Next: The missing/i)
    else await p.selectOption('.topbar .chapter', 'TR-02')
    await p.waitForSelector('#sql')
    await fill('DROP TABLE tickets')
    await button('Run query')
    await see('read-only SELECT on')
    await fill('SELECT *\nFORM tickets')
    await button('Run query')
    await see('Line 2')
    await click('.topbar button[lang=hi-Latn]')
    assert.match(await p.inputValue('#sql'), /FORM/)
    await click('.topbar button[lang=en]')
    await fill(sql)
    await button('Run query')
    await see('4 / 4 lists correct')
    if (!keyboard) await p.waitForSelector('.stand[data-ready=true]')
    assert.equal(await p.locator('.stand-tag[data-tone=lit]').count(), 2)
    await click('.stand-tag:nth-child(4)')
    await see('#4 sent')
    await snap('sql')
    await button('Start the challenge')
    assert.equal(await p.inputValue('#sql'), '')
    await fill(sql)
    await button('Run query')
    await see('5 / 5 lists correct')
    await click('.topbar button[lang=hi-Latn]')
    await see('5 / 5 lists sahi')
    await p.reload()
    await p.waitForSelector('#sql')
    assert.equal(await p.inputValue('#sql'), sql)
    assert.equal(await p.getAttribute('html', 'lang'), 'hi-Latn')
    await click('.topbar button[lang=en]')
    console.log(label, 'SQL, language, draft, transfer')
    await button(/^Next: The last/i)
    await button('Play')
    await see('Paused. The next write')
    await button('Step')
    await see('Confirmations written: 2')
    await button('Test all 5 situations')
    await see('0 / 5 passed')
    await snap('race')
    await button(/^Write only/)
    await button(/^Result in server memory/)
    await button('Test all 5 situations')
    await see('4 / 5 passed')
    await button(/^Result saved with/)
    await button('Test all 5 situations')
    await see('5 / 5 passed')
    await button('Start the challenge')
    await button(/^Write only/)
    await button(/^Result saved with/)
    await button('Test the challenge')
    await see('1 / 1 passed')
    await button(/^Next: Light/)
    await p.waitForSelector('.report-grid')
    console.log(label, 'booking 0/4/5, combined')
    const choices = p.locator('.report-grid fieldset')
    await act(choices.nth(0).locator('button').first())
    await see('Not quite.')
    for (const [i, answer] of [1, 2, 0].entries())
      await act(choices.nth(i).locator('button').nth(answer))
    await button('Test all three and light the stadium')
    await see('Stadium lights unlocked')
    await snap('report')
    const result = await saved()
    assert.equal(result.Report.completed, true)
    if (!keyboard) {
      await click('.file-tools summary')
      const download = p.waitForEvent('download')
      await button('Export progress')
      const data = fs.readFileSync(await (await download).path())
      const upload = (buffer) =>
        p.setInputFiles('input[type=file]', {
          name: 'progress.json',
          mimeType: 'application/json',
          buffer,
        })
      await upload(Buffer.from('{'))
      await see('Nothing changed')
      assert.deepEqual(await saved(), result)
      await upload(data)
      await button('Replace my progress')
      await p.reload()
      await see('Stadium lights unlocked')
      assert.deepEqual(await saved(), result)
      console.log(label, 'export/import bytes', data.length)
    }
    assert.deepEqual(errors, [])
    console.log(label, 'PASS')
  } catch (e) {
    console.error(
      label,
      errors,
      e.message.slice(0, 650),
      (
        await p
          .locator('body')
          .innerText()
          .catch(() => '')
      ).slice(-500),
    )
    process.exitCode = 1
  } finally {
    await b.close()
  }
}
;(async () => {
  for (const name of process.argv.slice(2).length
    ? process.argv.slice(2)
    : ['keys', 'chromium', 'firefox', 'webkit'])
    await play(name === 'keys' ? 'chromium' : name, name === 'keys')
})()
