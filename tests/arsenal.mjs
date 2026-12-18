import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text())
  })
  p.setDefaultTimeout(7500)
  await mkdir('test-results', { recursive: true })
  const shot = (name) => p.screenshot({ path: 'test-results/' + name + '.png' })
  await p.goto(process.env.URL || 'http://localhost:8787')
  await p.click('[data-mode=practice]')
  await p.click('#go')
  await p.waitForFunction(() => document.querySelector('#hud').textContent.includes('Slovak Railgun'))
  if (!(await p.evaluate(() => !!document.pointerLockElement))) await p.click('#world', { force: true })
  await p.waitForTimeout(300)
  await shot('rail')
  await p.mouse.click(640, 360)
  await p.waitForFunction(() => document.querySelector('#hud div:nth-child(5) strong').innerText === '9')
  await shot('beam')
  await p.keyboard.press('2')
  await p.waitForFunction(() => document.querySelector('#hud').textContent.includes('The Landlord'))
  await p.waitForTimeout(650)
  await p.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove', { movementY: 850 })))
  await p.mouse.down()
  await p.waitForTimeout(65)
  await p.mouse.up()
  await p.waitForFunction(() => document.querySelector('#note').textContent.includes('Rocket jump'))
  await shot('jump')
  await p.keyboard.press('q')
  await p.waitForSelector('#wheel')
  await shot('parts')
  assert.deepEqual(errors, [])
  console.log('Single-click rail shot, rocket jump and wheel passed')
} finally {
  await browser.close()
}
