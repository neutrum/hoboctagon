import { type Style, recipes, type Player, equipped } from '../../packages/shared.ts'
export function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const c = canvas.getContext('2d')!
  c.imageSmoothingEnabled = false
  return c
}
export function texture(kind: string) {
  const c = surface(128, 128)
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const colors: Record<string, string> = {
    bark: '#c8afa1',
    flat: '#b6a59a',
    road: '#524b58',
    brick: '#764449',
    cement: '#827682',
    step: '#94838a',
    stripe: '#a98e83',
    bin: '#356562',
    car: '#934235',
    crate: '#926149',
  }
  rect(0, 0, 128, 128, colors[kind] || '#655969')
  if (kind === 'bark') {
    for (let i = 0; i < 80; i++)
      rect(Math.random() * 128, Math.random() * 128, Math.random() * 20, 4, '#42303e')
  } else if (kind === 'flat') {
    for (let y = 0; y < 128; y += 64) {
      rect(0, y, 128, 2, '#433844')
      rect(0, y + 2, 128, 1, '#c4a797')
      rect(0, y + 47, 128, 17, '#936854')
      for (let x = 0; x < 128; x += 32) {
        rect(x, y, 1, 64, '#473f50')
        rect(x + 4, y + 9, 24, 34, '#564353')
        rect(x + 5, y + 11, 21, 32, '#c2a495')
        const lit = (x === 64 && y === 0) || (x === 0 && y === 64)
        rect(x + 7, y + 13, 17, 28, lit ? '#ffb347' : '#201933')
        rect(x + 7, y + 13, 17, 5, lit ? '#ffd27d' : '#151529')
        rect(x + 16, y + 11, 2, 31, '#82707b')
        rect(x + 4, y + 42, 24, 2, '#2b2234')
        if (lit) rect(x + 8, y + 18, 5, 22, '#cd6332')
      }
      rect(62, y + 32, 66, 21, '#453a4d')
      rect(62, y + 34, 66, 18, '#926c68')
      for (let x = 62; x < 128; x += 5) rect(x, y + 30, 2, 22, '#483243')
      rect(60, y + 30, 68, 2, '#271f30')
      rect(60, y + 51, 68, 4, '#342537')
    }
  } else if (kind === 'brick') {
    for (let y = 0; y < 128; y += 8) {
      rect(0, y, 128, 1, '#35253b')
      for (let x = y % 16 ? 0 : 8; x < 128; x += 16) rect(x, y, 1, 8, '#382538')
    }
  } else if (kind === 'road') {
    for (let x = 0; x < 128; x += 64) {
      rect(x, 0, 1, 128, '#393442')
      rect(0, x, 128, 1, '#332e3a')
    }
    for (let n = 0; n < 6; n++) {
      let x = Math.random() * 128,
        y = Math.random() * 128
      for (let j = 0; j < 20; j++) {
        rect(Math.floor(x), Math.floor(y), 2, 1, '#342f39')
        x += Math.random() * 3 - 1
        y++
      }
    }
  } else if (kind === 'crate') {
    for (let j = 0; j < 128; j += 16) {
      rect(j, 0, 3, 128, '#432b31')
      rect(j + 3, 0, 2, 128, '#c99258')
    }
    for (let j = 0; j < 128; j++) {
      rect(j, j, 10, 1, '#472d32')
      rect(j, j, 7, 1, '#b67a46')
    }
    for (const y of [0, 114]) {
      rect(0, y, 128, 14, '#48353a')
      rect(0, y, 128, 10, '#b98450')
      for (const x of [6, 118]) rect(x, y + 3, 4, 4, '#392937')
    }
  } else if (kind === 'bin' || kind === 'car') {
    rect(0, 0, 128, 15, '#272132')
    rect(0, 15, 128, 5, '#ada198')
    rect(0, 110, 128, 18, '#302638')
    for (let x = 12; x < 128; x += 24) {
      rect(x, 34, 8, 66, '#211d2b88')
      rect(x, 34, 2, 66, '#ffe9bd77')
    }
  } else {
    rect(0, 0, 128, 5, '#413844')
    rect(0, 5, 128, 2, '#b79b8f')
    rect(0, 0, 3, 128, '#584655')
    if (kind === 'stripe')
      for (let x = -32; x < 128; x += 32)
        for (let y = 70; y < 98; y++) {
          rect(x + y - 70, y, 16, 1, '#ffb24d')
          rect(x + y - 54, y, 16, 1, '#2c2433')
        }
  }
  for (let j = 0; j < 5200; j++)
    rect(
      (Math.random() * 128) | 0,
      (Math.random() * 128) | 0,
      1 + Number(j < 150),
      j < 80 ? 8 : 1,
      Math.random() < 0.5 ? '#120c2344' : '#ffdba526',
    )
  return c.canvas
}
export function sky() {
  const c = surface(1024, 256),
    grad = c.createLinearGradient(0, 0, 0, 153)
  for (const [at, color] of [
    [0, '#1c173d'],
    [0.32, '#563362'],
    [0.59, '#cb525c'],
    [0.78, '#ff8b38'],
    [1, '#ffcc68'],
  ] as const)
    grad.addColorStop(at, color)
  c.fillStyle = grad
  c.fillRect(0, 0, 1024, 256)
  for (let i = 0; i < 190; i++) {
    const x = Math.random() * 1024,
      y = Math.random() * 110
    c.fillStyle = y < 75 ? '#36204d77' : '#f8633680'
    for (let j = 0; j < 12; j++)
      c.fillRect(
        (x + Math.random() * 44) | 0,
        (y + Math.random() * 6) | 0,
        (Math.random() * 35) | 0,
        (2 + Math.random() * 4) | 0,
      )
  }
  c.fillStyle = '#ffdf86'
  c.beginPath()
  c.arc(227, 93, 13, 0, 7)
  c.fill()
  return c.canvas
}
function load(name: string) {
  const image = new Image()
  image.src = '/' + name + '.png'
  return image
}
const poses = ['front', 'angle', 'side', 'rear', 'back'].map(load)
const weapons = load('weapons')
const sheets = ['views', 'variants', 'specials'].map((name) => [load(name), load(name + '-kick')])
export const palette: Record<Style, string> = {
  slug: '#ffb53b',
  scatter: '#ff6026',
  arc: '#ffeb23',
  rain: '#9cff24',
  frost: '#619aff',
  rail: '#27faff',
  cart: '#ff3145',
  rocket: '#ff8a19',
  plasma: '#d359ff',
  melee: '#ffe3a3',
}
const items = load('items')
export function itemSprite(i: number) {
  const c = surface(80, 80),
    d = items.width / 4
  c.drawImage(items, (i % 4) * d, Math.floor(i / 4) * d, d, d, 0, 0, 80, 80)
  // Quantize the soft cutout for pixel-scale alpha testing.
  const pix = c.getImageData(0, 0, 80, 80)
  for (let j = 3; j < pix.data.length; j += 4) pix.data[j] = pix.data[j] > 156 ? 255 : 0
  c.putImageData(pix, 0, 0)
  return c.canvas
}
export const ready = Promise.all([...poses, weapons, items, ...sheets.flat()].map((img) => img.decode()))
export function fighter(skin: number, dir: number, frame: number) {
  const c = surface(64, 128),
    img = poses[Math.min(dir, 8 - dir)]
  if (dir > 4) {
    c.translate(64, 0)
    c.scale(-1, 1)
  }
  const w = img.width / 4,
    h = img.height / 2,
    x = (skin % 4) * w,
    y = Math.floor(skin / 4) * h
  // Advance alternate boots under the torso while running.
  const left = frame === 1 ? 9 : 0,
    right = frame === 2 ? 9 : 0
  c.drawImage(img, x, y, w, 0.67 * h, 0, frame ? 2 : 0, 64, 86)
  c.drawImage(img, x, y + 0.67 * h, w / 2, 0.33 * h, 0, frame ? 88 : 86, 32, 40 - left)
  c.drawImage(img, x + w / 2, y + 0.67 * h, w / 2, 0.33 * h, 32, frame ? 88 : 86, 32, 40 - right)
  return c.canvas
}

type Recipe = (typeof recipes)[number]
// Tile index, muzzle height within the tile, width, rise in pixels, recovery in ms.
// The origin is at the front sight. The lower part of each arm runs beneath the HUD.
const guns = [
  [0, 0.047, 136, 6, 122],
  [1, 0.041, 149, 13, 258],
  [10, 0.057, 146, 8, 205],
  [8, 0.022, 128, 5, 118],
  [9, 0.019, 151, 11, 224],
  [2, 0.047, 150, 10, 244],
  [11, 0.028, 155, 7, 145],
  [3, 0.025, 156, 15, 305],
  [6, 0.03, 145, 6, 148],
]
export type Pose = { x: number; y: number; kick: number; flash: number; roll: number; active: boolean }
export function weaponPose(p: Player, t: number, elapsed: number): Pose {
  const gun = equipped(p)
  const moving = Math.min(1, Math.hypot(p.vx, p.vz) / 8)
  const [, , width, lift, duration] = guns[gun ? Math.floor(gun.id / 4) : 0]
  const age = Math.max(0, elapsed)
  const u = Math.min(1, age / duration)
  // Fast recoil followed by a damped return, with a small settling motion.
  const kick = Math.sin(u * Math.PI * 1.6) * Math.exp(-u * 3.3) * 2.34 * (1 - u * u)
  const flash = Math.max(0, 1 - age / Math.min(83, duration * 0.54))
  const lower = p.reload
    ? Math.sin((Math.PI * p.reload) / 72)
    : p.craft
      ? Math.sin((Math.PI * p.craft) / 45)
      : 0
  const sway = moving * (1 - kick * 0.8)
  return {
    x: Math.round(320 + Math.sin(t * 0.012) * sway * 3 + lower * 16),
    y: Math.round(215 - (width - 136) * 0.16 + Math.sin(t * 0.024) * sway * 1.8 - lift * kick + lower * 79),
    kick,
    flash,
    roll: lower * 0.24 + kick * 0.012,
    active: u < 1 || !!moving || !!lower,
  }
}
function muzzle(c: CanvasRenderingContext2D, r: Recipe, f: number, col: string) {
  const size =
    (r.style === 'rocket' ? 28 : r.style === 'scatter' ? 24 : r.style === 'slug' ? 16 : 20) * Math.sqrt(f)
  c.save()
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, size * 1.8)
  glow.addColorStop(0, '#ffffff')
  glow.addColorStop(0.34, col + 'cc')
  glow.addColorStop(1, col + '00')
  c.fillStyle = glow
  c.globalAlpha = Math.sqrt(f)
  c.fillRect(-size * 2, -size * 2, size * 4, size * 4)
  if (r.style === 'rail' || r.style === 'plasma' || r.style === 'frost') {
    c.strokeStyle = col
    c.lineWidth = 2
    for (let i = 0; i < 2; i++) {
      c.beginPath()
      c.ellipse(
        0,
        -i * 6,
        size * (1 - i * 0.25),
        size * (r.style === 'plasma' ? 0.9 : 0.38),
        0,
        0,
        2 * Math.PI,
      )
      c.stroke()
    }
    c.fillStyle = '#fff'
    c.fillRect(-2, -size * 0.7, 4, size)
  } else if (r.style === 'arc') {
    for (const sign of [-1, 1]) {
      c.strokeStyle = col
      c.lineWidth = 3
      c.beginPath()
      c.moveTo(sign * 24, 9)
      c.lineTo(sign * 13, -11)
      c.lineTo(sign * 8, -3)
      c.lineTo(0, -size)
      c.stroke()
    }
  } else if (r.style === 'rain') {
    for (let i = 0; i < 7; i++) {
      c.rotate((Math.PI * 2) / 7)
      c.fillStyle = col
      c.fillRect(-2, 6, 4, size * 0.61)
    }
  } else
    for (let i = 0; i < (r.style === 'cart' ? 5 : 11); i++) {
      c.rotate(2.4)
      const tip = size * (0.7 + 0.3 * Math.sin(i * 37))
      c.fillStyle = col
      c.beginPath()
      c.moveTo(-size * 0.22, 0)
      c.lineTo(0, -tip)
      c.lineTo(size * 0.22, 0)
      c.fill()
      c.fillStyle = '#fffbea'
      c.fillRect(-1, -tip * 0.57, 3, tip * 0.57)
    }
  c.restore()
}
function drawGun(c: CanvasRenderingContext2D, r: Recipe, pose: Pose) {
  const [tile, tip, width, lift] = guns[Math.floor(r.id / 4)]
  // Switch drawings at the apex instead of stretching the idle receiver.
  const recoil = pose.kick > 0.46
  const sheet = sheets[Math.floor(tile / 4)][recoil ? 1 : 0]
  const dim = sheet.width / 2
  const color = palette[r.style]
  const h = (110 + (width - 136) * 0.16 + pose.kick * lift) / (1 - tip),
    w = width * (0.93 + 0.04 * pose.kick)
  c.save()
  c.translate(pose.x, pose.y)
  c.rotate(pose.roll)
  // Match the front sight in the tilted recoil drawings to the unshifted muzzle.
  if (pose.flash && r.style === 'scatter') {
    for (const side of [-1, 1]) {
      c.save()
      c.translate(side * 10, 0)
      muzzle(c, r, pose.flash * 0.77, color)
      c.restore()
    }
  } else if (pose.flash) muzzle(c, r, pose.flash, color)
  if (recoil) c.translate(-w * [0.048, 0.043, 0.049, 0.048, 0, 0, 0.056, 0, 0, 0, 0, 0][tile], 0)
  c.drawImage(
    sheet,
    (tile % 2) * dim + 2,
    (Math.floor(tile / 2) % 2) * dim + 4,
    dim - 4,
    dim - 8,
    -w / 2,
    -tip * h,
    w,
    h,
  )
  if (pose.flash) {
    // Restrict reflected light to the receiver silhouette.
    c.globalCompositeOperation = 'source-atop'
    const light = c.createLinearGradient(0, 0, 0, h * 0.65)
    light.addColorStop(0, color)
    light.addColorStop(1, color + '00')
    c.fillStyle = light
    c.globalAlpha = 0.6 * pose.flash
    c.fillRect(-w / 2, 0, w, h)
    c.globalAlpha = 1
    c.globalCompositeOperation = 'source-over'
  }
  if (r.mod) {
    c.fillStyle = '#23171c'
    c.fillRect(-10, h * 0.58, 20, 5)
    c.fillStyle = ['', '#ccbba0', '#ee7839', '#95e450'][r.mod]
    for (let j = 0; j < 4; j++) c.fillRect(-8 + j * 4.5, h * 0.58 + 1, 3, 2)
  }
  c.restore()
}
export function drawWeapon(
  c: CanvasRenderingContext2D,
  p: Player,
  t: number,
  pose: Pose,
  swing: number,
  hit: number,
) {
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  if (!p.hp) return
  const gun = equipped(p)
  c.save()
  c.imageSmoothingEnabled = false
  const scale = c.canvas.height / 360
  c.translate(c.canvas.width / 2, 0)
  c.scale(scale, scale)
  c.translate(-320, 0)
  if (gun) drawGun(c, recipes[gun.id], pose)
  else {
    const bob = Math.min(5, Math.hypot(p.vx, p.vz) * 0.55),
      dim = weapons.width / 2
    c.save()
    // Keep the wrench and the hand in frame on a narrow phone.
    const grip = 320 + Math.min(153, c.canvas.width / scale * 0.28)
    c.translate(grip + Math.sin(t * 0.012) * bob, 373 + Math.sin(t * 0.024) * bob + (p.craft ? 65 : 0))
    const size = Math.min(1, 0.6 + 0.4 * c.canvas.width / c.canvas.height)
    c.scale(size, size)
    c.rotate(0.24 - swing * 1.35)
    c.drawImage(weapons, 2, 3, dim - 5, dim - 5, -110, -210, 210, 210)
    c.restore()
  }
  c.fillStyle = hit ? '#ff5428' : '#fff0c8'
  for (const s of [-1, 1]) {
    c.fillRect(320 + s * 4, 180, s * 5, 1.5)
    c.fillRect(320, 180 + s * 4, 1.5, s * 5)
  }
  c.restore()
}
