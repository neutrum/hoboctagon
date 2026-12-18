// Run against the dev server to exercise the actual canvas renderer for every recipe.
import { recipes } from '../packages/shared.ts'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(process.env.URL || 'http://localhost:8787')
  await mkdir('test-results', { recursive: true })
  const sheet = await page.evaluate(async (recipes) => {
    const { drawWeapon, weaponPose, surface, ready } = await import('/art.ts')
    const { palette } = await import('/art.ts')
    await ready
    const out = surface(6 * 180, 3 * 190)
    out.fillStyle = '#14121d'
    out.fillRect(0, 0, out.canvas.width, out.canvas.height)
    for (let id = 0; id < 36; id++) {
      const player = { hp: 100, slot: 1, guns: [null, { id }], vx: 0, vz: 0, craft: 0, reload: 0 }
      const idle = weaponPose(player, 0, Infinity)
      const poses = Array.from({ length: 360 }, (_, i) => weaponPose(player, i, i))
      const peak = poses.reduce((a, b) => (a.kick > b.kick ? a : b))
      if (peak.y >= idle.y || peak.y < 192 || peak.x !== 320 || poses.at(-1).y !== idle.y)
        throw Error('Incorrect recoil for ' + id)
      if (id % 4 === 0) {
        const x = 360 * ((id / 4) % 3),
          y = 190 * Math.floor(id / 12)
        out.fillStyle = '#262231'
        out.fillRect(x + 3, y + 3, 354, 184)
        out.fillStyle = palette[recipes[id].style]
        out.fillRect(x + 4, y + 4, 352, 3)
        out.font = 'bold 17px monospace'
        out.fillText(recipes[id].name.toUpperCase(), x + 14, y + 31)
        out.fillStyle = '#b9afc3'
        out.font = '12px monospace'
        out.fillText('REST / KICK', x + 260, y + 29)
      }
      for (const [j, pose] of [idle, peak].entries()) {
        const c = surface(640, 360)
        drawWeapon(c, player, 0, pose, 0, 0)
        const row = c.getImageData(300, 315, 40, 1).data
        if (!row.some((v, i) => i % 4 === 3 && v > 128)) throw Error('Floating gun ' + id)
        if (id % 4 === 0)
          out.drawImage(
            c.canvas,
            230,
            173,
            180,
            144,
            180 * (((id / 4) % 3) * 2 + j),
            190 * Math.floor(id / 12) + 43,
            180,
            144,
          )
      }
    }
    return out.canvas.toDataURL()
  },recipes)
  const { writeFile } = await import('node:fs/promises')
  await writeFile('test-results/poses.png', Buffer.from(sheet.split(',')[1], 'base64'))
  console.log('Idle and peak recoil passed for all 36 recipes')
} finally {
  await browser.close()
}
