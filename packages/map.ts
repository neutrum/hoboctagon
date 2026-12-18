export type Vec = { x: number; y: number; z: number }
export type Block = Vec & { w: number; h: number; d: number; kind: string }
export const blocks: Block[] = []
function add(x: number, y: number, z: number, w: number, h: number, d: number, kind = 'cement') {
  blocks.push({ x, y, z, w, h, d, kind })
}
// Centers in world units. The underside of each balcony remains traversable.
add(0, -0.5, 0, 56, 1, 52, 'road')
add(0, 10, -24, 56, 20, 4, 'flat')
for (const s of [-1, 1]) {
  add(26 * s, 10, 0, 4, 20, 48, 'flat')
  add(21 * s, 10, -20, 6, 20, 4, 'flat')
  add(21 * s, 10, 21, 6, 20, 10, 'flat')
  add(20 * s, 2.85, 0, 8, 0.3, 32)
  for (const z of [-14, -6, 6, 14]) add(16.5 * s, 1.35, z, 0.8, 2.7, 0.8, 'stripe')
  // Open staircases from the lot to the galleries.
  for (let i = 0; i < 10; i++) add(13.5 * s, 0.15 + i * 0.3, 13.7 - i * 0.6, 5, 0.3, 0.61, 'step')
  add(13.5 * s, 2.85, 6.6, 5, 0.3, 2.8)
  // Duplicate upper access routes.
  for (let i = 0; i < 10; i++) add(20 * s, 3.15 + i * 0.3, -7.7 - i * 0.6, 4, 0.3, 0.61, 'step')
  add(19 * s, 5.85, -15, 6, 0.3, 3)
  // Split-level pub and cellar below the galleries, with two doorways each.
  for (const z of [-11, 9]) add(16.5 * s, 1.35, z, 0.6, 2.7, 3, 'brick')
  add(16.5 * s, 1.35, 0, 0.6, 2.7, 5, 'brick')
  add(23 * s, 0.5, 11, 1.4, 1, 6, 'crate')
  add(7.5 * s, 2.8, -1.7, 0.45, 5.6, 0.45, 'bark')
  add(3.9 * s, 0.58, -9, 4, 1.16, 2, 'bin')
  add(10 * s, 1, 1, 2.5, 2, 3, 'crate')
  add(8 * s, 0.6, 15, 4, 1.2, 2, 'car')
  add(21 * s, 1, 4, 6, 2, 0.6, 'brick')
  add(20 * s, 3.55, 0, 3, 1.1, 2, 'crate')
  add(15 * s, 1, -17, 1, 2, 5, 'brick')
}
add(0, 5, 25, 48, 10, 2, 'brick')
add(0, 2.85, -15, 34, 0.3, 4)
add(0, 5.85, -15, 34, 0.3, 3)
for (const x of [-12, -5, 5, 12]) add(x, 2.7, -16, 1, 5.4, 1, 'stripe')
for (let i = 0; i < 10; i++) add(-8.7 + i * 0.6, 6.15 + i * 0.3, -18, 0.61, 0.3, 3.1, 'step')
add(-10.5, 5.85, -18, 3, 0.3, 3)
add(2, 8.85, -18, 10, 0.3, 4)
add(5, 9.5, -18, 2, 1, 2, 'crate')
add(0, 0.5, 2, 4, 1, 4, 'cement')
add(0, 1.7, 2, 1, 1.4, 1, 'stripe')
add(-3, 0.7, 20, 5, 1.4, 2, 'car')
add(5, 1, 8, 2, 2, 2, 'crate')
add(-5, 0.75, 7, 3, 1.5, 2, 'bin')
add(0, 1, -19, 6, 2, 0.8, 'brick')
export const spawns: Vec[] = [
  [0, 0, 14],
  [9, 0, 20],
  [-10, 0, 21],
  [14, 0, -6],
  [-14, 0, -6],
  [0, 0, -12],
  [21, 0, -10],
  [-21, 0, -10],
  [20, 0, 12],
  [-20, 0, 12],
  [21, 3, 10],
  [-21, 3, 10],
  [18, 3, -4],
  [-18, 3, -4],
  [0, 3, -14],
  [12, 6, -15],
  [-12, 6, -15],
  [0, 9, -18],
].map(([x, y, z]) => ({ x, y, z }))
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export function rayBox(o: Vec, v: Vec, b: Block) {
  let near = 0,
    far = Infinity
  for (const a of ['x', 'y', 'z'] as const) {
    const size = (a === 'x' ? b.w : a === 'y' ? b.h : b.d) / 2,
      offset = b[a] - o[a]
    if (Math.abs(v[a]) < 1e-8) {
      if (Math.abs(offset) > size) return Infinity
      continue
    }
    const u = (offset - size) / v[a],
      w = (offset + size) / v[a]
    near = Math.max(near, Math.min(u, w))
    far = Math.min(far, Math.max(u, w))
    if (near > far) return Infinity
  }
  return near
}
export function wall(o: Vec, v: Vec) {
  let d = Infinity
  for (const b of blocks) d = Math.min(d, rayBox(o, v, b))
  return d
}
export type Body = Vec & { boost?: number; vx: number; vy: number; vz: number; ground: boolean }
export function intersects(p: Vec, b: Block) {
  return (
    Math.abs(p.x - b.x) < b.w / 2 + 0.34 &&
    Math.abs(p.z - b.z) < b.d / 2 + 0.34 &&
    p.y < b.y + b.h / 2 - 0.001 &&
    p.y + 1.78 > b.y - b.h / 2 + 0.001
  )
}
export type Input = { seq: number; yaw: number; pitch: number; keys: number; craft?: number }
export const DT = 1 / 60
export function move(p: Body, i: Input) {
  const k = i.keys,
    f = Number(!!(k & 1)) - Number(!!(k & 2)),
    s = Number(!!(k & 8)) - Number(!!(k & 4))
  const speed = (k & 16 ? 10 : 7.5) / Math.max(1, Math.hypot(f, s)),
    a = p.ground ? 0.32 : p.boost ? 0.018 : 0.09
  if (p.boost) p.boost = p.ground ? 0 : p.boost - 1
  p.vx += ((Math.sin(i.yaw) * f + Math.cos(i.yaw) * s) * speed - p.vx) * a
  p.vz += ((-Math.cos(i.yaw) * f + Math.sin(i.yaw) * s) * speed - p.vz) * a
  if (k & 32 && p.ground) {
    p.vy = 7.1
    p.ground = false
  }
  for (const axis of ['x', 'z'] as const) {
    const prev = p[axis],
      y = p.y
    p[axis] += (axis === 'x' ? p.vx : p.vz) * DT
    for (const b of blocks)
      if (intersects(p, b)) {
        const top = b.y + b.h / 2
        if (p.ground && top - y <= 0.32) {
          p.y = top
          continue
        }
        p[axis] = prev
        p.y = y
        break
      }
  }
  // A boosted jump must stay inside the lot even above the low back wall.
  p.z = Math.min(23.66, p.z)
  p.vy -= 20 * DT
  p.y += p.vy * DT
  p.ground = false
  for (const b of blocks)
    if (intersects(p, b)) {
      if (p.vy <= 0) {
        p.y = b.y + b.h / 2
        p.ground = true
      } else p.y = b.y - b.h / 2 - 1.78
      p.vy = 0
    }
}
