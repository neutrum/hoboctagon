import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'

const base = process.env.URL || 'http://localhost:8787'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
const frames = []
try {
  await mkdir('test-results', { recursive: true })
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('websocket', (socket) => {
    if (!socket.url().endsWith('/play')) return
    socket.on('framesent', ({ payload }) => {
      const message = JSON.parse(payload)
      if (message.type === 'input') frames.push(...message.frames)
    })
  })
  const cdp = await page.context().newCDPSession(page)
  const dispatch = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const point = async (selector, id) => {
    const box = await page.locator(selector).boundingBox()
    assert(box, selector)
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id }
  }
  async function waitForInput(test) {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      if (frames.length && test(frames.at(-1))) return frames.at(-1)
      await page.waitForTimeout(20)
    }
    assert.fail('Unexpected last input ' + JSON.stringify(frames.at(-1)))
  }
  const shot = (name) => page.screenshot({ path: 'test-results/mobile-' + name + '.png' })
  await page.goto(base)
  await page.waitForSelector('#status.up')
  await page.tap('[data-mode=create]')
  await page.tap('#go')
  await page.waitForFunction(() => document.querySelector('#top').textContent.includes('WAITING'))
  assert.equal(await page.evaluate(() => document.pointerLockElement), null)
  assert.equal(await page.textContent('#prompt'), '')

  // Use a warmup room so the server handles real actions without bot interference.
  await page.tap('#touch-craft')
  await page.waitForSelector('#build:enabled')
  await shot('crafting')
  await page.tap('#build')
  await page.waitForSelector('[data-input=Digit2].active')
  const ammo = page.locator('#hud div:nth-child(5) strong')
  assert.equal(await ammo.textContent(), '24')
  await shot('landscape')

  const stick = await point('#stick', 1)
  const fire = await point('[data-input=fire]', 2)
  const jump = await point('[data-input=Space]', 3)
  const initial = await waitForInput((f) => f.keys === 0)
  await dispatch('touchStart', stick)
  const forward = { ...stick, y: stick.y - 85 }
  await dispatch('touchMove', forward)
  await waitForInput((f) => f.keys === 17)
  await dispatch('touchStart', forward, fire)
  await dispatch('touchStart', forward, fire, jump)
  await waitForInput((f) => f.keys === (17 | 64 | 32))
  await dispatch('touchMove', forward, { ...fire, x: fire.x - 55, y: fire.y - 35 }, jump)
  await waitForInput((f) => f.keys === 113 && f.yaw < initial.yaw && f.pitch > initial.pitch)
  await dispatch('touchCancel')
  await waitForInput((f) => f.keys === 0)
  assert.equal(await page.locator('#touch-pad .held').count(), 0)
  await page.waitForFunction(() => Number(document.querySelector('#hud div:nth-child(5) strong').innerText) < 24)
  await page.tap('[data-input=KeyR]')
  await page.waitForFunction(() => document.querySelector('#hud div:nth-child(5) strong').innerText === '24')
  assert(frames.some((f) => f.keys === 1024))

  // A second thumb can open the crafting grid without releasing the stick first.
  await dispatch('touchStart', stick)
  await dispatch('touchStart', stick, await point('#touch-craft', 2))
  await dispatch('touchEnd')
  await page.tap('#drop')
  await page.waitForSelector('#drop', { state: 'detached' })
  await page.tap('#close-craft')
  await page.tap('#take')
  await page.waitForSelector('[data-input=Digit2].active')
  await page.tap('[data-input=Digit1]')
  await page.waitForSelector('[data-input=Digit1].active')
  await page.tap('[data-input=heavy]')
  await page.tap('[data-input=Digit2]')
  await page.waitForSelector('[data-input=Digit2].active')
  assert(frames.some((f) => f.keys & 128))
  const scores = await point('[data-input=scores]', 1)
  await dispatch('touchStart', scores)
  await page.waitForSelector('#scores')
  assert.match(await page.textContent('#scores'), /Frag table/)
  await dispatch('touchEnd')
  await page.waitForSelector('#scores', { state: 'hidden' })

  await dispatch('touchStart', stick)
  await dispatch('touchMove', forward)
  await waitForInput((f) => f.keys === 17)
  await page.setViewportSize({ width: 390, height: 844 })
  await waitForInput((f) => f.keys === 0)
  await dispatch('touchEnd')
  await shot('portrait')
  const aim = { x: 227, y: 440, id: 1 }
  const pitch = frames.at(-1).pitch
  await dispatch('touchStart', aim)
  await dispatch('touchMove', { ...aim, y: 490 })
  await dispatch('touchEnd')
  await waitForInput((f) => f.pitch < pitch && !f.keys)
  // A desktop player can join the touch player's room, with the original mouse UI.
  const room = (await page.textContent('#top')).split(' ')[1]
  const guest = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  guest.on('pageerror', (e) => errors.push(e.message))
  await guest.goto(base + '/?room=' + room)
  await guest.fill('#name', 'Mouse')
  await guest.click('#go')
  await guest.waitForFunction(() => document.querySelector('#top').textContent.includes('30 FRAGS'))
  assert(await guest.isHidden('#touch-pad'))
  await page.bringToFront()
  await page.waitForFunction(() => document.querySelector('#top').textContent.includes('30 FRAGS'))
  await dispatch('touchStart', await point('[data-input=scores]', 1))
  await page.waitForSelector('#scores')
  assert.match(await page.textContent('#scores'), /Mouse/)
  await dispatch('touchEnd')
  await page.waitForSelector('#scores', { state: 'hidden' })
  await shot('wrench')
  await guest.close()
  await page.tap('#touch-menu')
  await page.tap('#tune')
  assert.match(await page.textContent('#panel'), /Aim sensitivity/)
  await page.tap('#done')
  await page.tap('#resume')
  await page.tap('#touch-menu')
  await page.tap('#leave')
  await page.waitForSelector('#home')
  await page.tap('[data-mode=practice]')
  await page.tap('#go')
  await page.waitForFunction(() => document.querySelector('#top').textContent === 'PRACTICE')
  await page.tap('[data-input=Digit3]')
  await page.waitForSelector('[data-input=Digit3].active')
  assert.match(await page.textContent('[data-input=Digit3]'), /Railgun/)
  await page.tap('[data-input=fire]')
  await page.waitForFunction(() => document.querySelector('#hud div:nth-child(5) strong').innerText === '9')
  await page.tap('[data-input=Digit2]')
  await page.waitForSelector('[data-input=Digit2].active')
  const down = { x: 200, y: 310, id: 1 }
  await dispatch('touchStart', down)
  await dispatch('touchMove', { ...down, y: down.y + 160 })
  await dispatch('touchEnd')
  await waitForInput((f) => f.pitch === -1.5)
  // Keep the trigger held through the previous rail shot's cooldown.
  await dispatch('touchStart', await point('[data-input=fire]', 1))
  await page.waitForFunction(() => document.querySelector('#note').textContent.includes('Rocket jump'))
  await dispatch('touchEnd')
  assert.deepEqual(errors, [])
  console.log('Touch controls passed in landscape and portrait')
} finally {
  await browser.close()
}
