import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const base = process.env.URL || 'http://localhost:8787'
const browser = await chromium.launch({
  args: [
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
const errors = []
async function page(path = '') {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(base + path)
  return p
}
async function shot(p, n) {
  await p.screenshot({ path: 'test-results/' + n + '.png' })
}
await mkdir('test-results', { recursive: true })
try {
  const host = await page()
  await host.waitForSelector('#status.up')
  await shot(host, 'menu')
  await host.click('#options')
  await host.selectOption('select', '540')
  await host.click('#done')
  await host.click('[data-mode=create]')
  await host.fill('#name', 'Boris')
  await host.click('[aria-label="Boris"]')
  await host.click('#go')
  await host.waitForFunction(() => document.querySelector('#top').textContent.includes('WAITING'))
  assert(await host.isHidden('#touch-pad'))
  const code = (await host.textContent('#top')).split(' ')[1]
  console.log('Created room', code)
  assert.match(code, /^[A-F0-9]{6}$/)
  await host.keyboard.press('Escape')
  await host.waitForSelector('#resume')
  const guest = await page('/?room=' + code)
  assert.equal(await guest.inputValue('#code'), code)
  await guest.click('#go')
  await guest.waitForFunction(() => document.querySelector('#top').textContent.includes('30 FRAGS'))
  await guest.keyboard.down('Tab')
  await guest.waitForSelector('#scores')
  const board = await guest.textContent('#scores')
  assert(board.includes('Boris') && board.includes('Fero'))
  await shot(guest, 'scores')
  await guest.keyboard.up('Tab')
  await guest.keyboard.press('q')
  await guest.waitForSelector('#build')
  await shot(guest, 'crafting')
  await guest.click('#build')
  await guest.waitForFunction(() => document.querySelector('#hud').textContent.includes('Dôchodca'))
  await guest.mouse.click(684, 384)
  await guest.mouse.click(684, 384)
  await guest.waitForFunction(
    () => Number(document.querySelector('#hud div:nth-child(5) strong').innerText) < 24,
  )
  await guest.keyboard.press('r')
  await guest.waitForFunction(() => document.querySelector('#hud div:nth-child(5) strong').innerText === '24')
  await guest.keyboard.down('w')
  await guest.waitForTimeout(500)
  await guest.keyboard.up('w')
  await shot(guest, 'weapon')
  await guest.keyboard.press('Escape')
  await guest.click('#leave')
  await guest.waitForSelector('#home')
  await guest.close()
  await host.bringToFront()
  await host.click('#leave')
  await host.click('[data-mode=practice]')
  await host.click('#go')
  await host.waitForFunction(() => document.querySelector('#top').textContent === 'PRACTICE')
  await host.waitForTimeout(500)
  await shot(host, 'practice')
  const fps = await host.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0
        const start = performance.now()
        function count(t) {
          frames++
          if (t - start >= 2000) resolve(Math.round((1000 * frames) / (t - start)))
          else requestAnimationFrame(count)
        }
        requestAnimationFrame(count)
      }),
  )
  console.log('Headless Chromium frame rate:', fps)
  await host.keyboard.down('Tab')
  await host.waitForSelector('#scores')
  assert((await host.textContent('#scores')).includes('CPU'))
  assert.deepEqual(errors, [])
  console.log('Browser smoke passed')
} finally {
  console.log(errors)
  await browser.close()
}
