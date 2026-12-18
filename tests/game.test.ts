import { test, expect } from 'vitest'
import { game, player, step } from '../packages/simulation.ts'
import { blocks, intersects, move, spawns, type Input } from '../packages/map.ts'
import { recipes, equipped, type Player } from '../packages/shared.ts'
function setup() {
  const g = game(),
    a = player(g, 'a', 'Fero', 0),
    b = player(g, 'b', 'Rudo', 1)
  const input = new Map<string, Input>()
  function tick(n = 1, k = 0, craft?: number) {
    for (let j = 0; j < n; j++) {
      input.set('a', { seq: g.tick + 1, yaw: a.yaw, pitch: a.pitch, keys: k, craft })
      step(g, input)
    }
  }
  tick()
  return { g, a, b, tick }
}
function place(p: Player, x: number, y: number, z: number) {
  Object.assign(p, { x, y, z, shield: 0, yaw: 0, pitch: 0, vx: 0, vy: 0, vz: 0 })
}
test('all spawns and pickups are clear of solid geometry', () => {
  for (const point of [...spawns, ...game().items])
    expect(
      blocks.filter((b) => intersects(point, b)),
      JSON.stringify(point),
    ).toEqual([])
})
test('stairs to both galleries, upper deck and roof are walkable', () => {
  const { a } = setup()
  function walk(n: number, yaw = 0) {
    for (let i = 0; i < n; i++) move(a, { keys: 1, yaw, pitch: 0, seq: i })
  }
  for (const s of [-1, 1]) {
    place(a, s * 13.5, 0, 15)
    walk(70)
    expect(a.y).toBeCloseTo(3)
    place(a, s * 20, 3, -6)
    walk(73)
    expect(a.y).toBeCloseTo(6)
  }
  place(a, -10, 6, -15.9)
  walk(17)
  walk(70, Math.PI / 2)
  expect(a.y).toBeCloseTo(9)
})
test('craft, fire, reload and drop every combination', () => {
  expect(recipes).toHaveLength(36)
  for (const r of recipes) {
    const { a, g, tick } = setup()
    a.bag.fill(1)
    tick(1, 0, r.id)
    tick(45)
    expect(equipped(a)?.id).toBe(r.id)
    expect(a.bag.reduce((n, x) => n + x)).toBe(9 - r.needs.length)
    tick(1, 64)
    expect(equipped(a)?.ammo).toBe(r.capacity - 1)
    tick(1, 1024)
    tick(72)
    expect(equipped(a)?.ammo).toBe(r.capacity)
    tick(1, 512)
    expect(a.slot).toBe(0)
    expect(g.items.at(-1)?.weapon?.id).toBe(r.id)
  }
})
test('a contested item is awarded only once, then respawns', () => {
  const { g, a, b, tick } = setup()
  place(a, 0, 0, 12)
  place(b, 0, 0, 12)
  tick()
  expect(a.bag[0] + b.bag[0]).toBe(3)
  expect(g.items[0].ready).toBe(g.tick + 900)
  tick(900)
  expect(a.bag[0] + b.bag[0]).toBe(4)
})
test('missing parts and blocked shots cannot deal damage', () => {
  const { a, b, tick } = setup()
  place(a, 0, 0, 6)
  place(b, 0, 0, -2)
  tick(1, 0, 35)
  expect(a.craft).toBe(0)
  tick(1, 0, 0)
  tick(45)
  tick(60, 64)
  expect(b.hp).toBe(100)
})
test('kill interrupts assembly, drops loot and respawns with temporary protection', () => {
  const { a, b, g, tick } = setup()
  place(a, 0, 0, 15)
  place(b, 0, 0, 13)
  b.hp = 30
  b.craft = 20
  b.building = 0
  b.guns[1] = { id: 1, ammo: 2 }
  b.slot = 1
  tick(1, 64)
  expect(a.frags).toBe(1)
  expect(b.deaths).toBe(1)
  expect(b.craft).toBe(0)
  expect(g.items.some((l) => l.weapon?.id === 1)).toBe(true)
  expect(b.slot).toBe(0)
  expect(b.hp).toBe(100)
  expect(b.shield).toBeGreaterThan(0)
})
test('sudden death, score limit and round reset', () => {
  for (const timed of [true, false]) {
    const { a, b, g, tick } = setup()
    if (timed) {
      g.time = 1
      tick()
      expect(g.phase).toBe('overtime')
    } else a.frags = 29
    place(a, 0, 0, 15)
    place(b, 0, 0, 13)
    b.hp = 20
    tick(1, 64)
    expect(g.winner).toBe(a.name)
    expect(g.phase).toBe('results')
    tick(900)
    expect(g.phase).toBe('playing')
    expect(a.frags).toBe(0)
    expect(g.time).toBe(36000)
  }
})

test('armor absorbs damage, protection ends when attacking, and kills can be self-inflicted', () => {
  const { a, b, tick, g } = setup()
  place(a, 0, 0, 15)
  place(b, 0, 0, 13)
  a.shield = 40
  b.armor = 25
  tick(1, 64)
  expect(a.shield).toBe(0)
  expect(b.armor).toBe(4)
  expect(b.hp).toBe(79)
  a.hp = 10
  g.shots.push({ x: 0, y: 1.48, z: 15.1, dx: 0, dy: 0, dz: 0.1, life: 1, damage: 100, owner: 'a' })
  tick()
  expect(a.hp).toBe(100)
  expect(a.shield).toBe(120)
  expect(a.frags).toBe(-1)
  expect(a.deaths).toBe(1)
})
test('a dropped gun requires interact and cannot be duplicated', () => {
  const { a, b, g, tick } = setup()
  place(a, 0, 0, 15)
  place(b, 0, 0, 15)
  b.slot = 2
  b.guns[2] = { id: 23, ammo: 2 }
  step(g, new Map([['b', { seq: 1, yaw: 0, pitch: 0, keys: 512 }]]))
  tick()
  expect(equipped(a)).toBeNull()
  tick(2, 256)
  expect(equipped(a)).toEqual({ id: 23, ammo: 2 })
  expect(a.guns[2]).toBeNull()
  expect(b.guns[2]).toBeNull()
})
test('timer selects the frag leader and a departed opponent returns the room to warmup', () => {
  const { g, a, tick } = setup()
  g.time = 1
  a.frags = 2
  tick()
  expect(g.winner).toBe(a.name)
  tick(900)
  g.players.pop()
  tick()
  expect(g.phase).toBe('waiting')
})
test('all eight fighters remain in bounds across jumps and sustained sprinting', () => {
  const g = game(),
    inputs = new Map<string, Input>()
  for (let i = 0; i < 8; i++) player(g, String(i), 'Guest ' + i, i)
  let seed = 549
  function random() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let t = 0; t < 3600; t++) {
    if (t % 45 === 0)
      for (const p of g.players)
        inputs.set(p.id, {
          yaw: Math.PI * 2 * random(),
          pitch: 0,
          keys: 17 | (random() > 0.5 ? 32 : 0),
          seq: t,
        })
    step(g, inputs)
    g.events = []
    for (const p of g.players) {
      if (
        !Number.isFinite(p.y) ||
        Math.abs(p.x) > 24 ||
        p.y < -0.01 ||
        p.z < -22 ||
        p.z > 24 ||
        blocks.some((b) => intersects(p, b))
      )
        throw Error('Collision at tick ' + t + ' for ' + p.name)
    }
  }
})

test('rail fires on the first input tick, pierces fighters and stops at cover', () => {
  const { a, b, tick, g } = setup()
  const c = player(g, 'c', 'C', 2),
    d = player(g, 'd', 'D', 3)
  place(a, 0, 0, 15)
  place(b, 0, 0, 12)
  place(c, 0, 0, 8)
  place(d, 0, 0, -4)
  a.guns[2] = { id: 20, ammo: 10 }
  a.slot = 2
  tick(1, 64)
  expect(equipped(a)?.ammo).toBe(9)
  expect(b.hp).toBe(10)
  expect(c.hp).toBe(10)
  expect(d.hp).toBe(100)
  expect(g.events.find((e) => e.type === 'trace')?.end?.z).toBeCloseTo(2.5)
})
test('Landlord blast launches a player to the three metre balcony without killing them', () => {
  const { a, tick } = setup()
  place(a, 13, 0, -4)
  a.guns[1] = { id: 28, ammo: 6 }
  a.slot = 1
  a.pitch = -1.5
  tick(1, 64)
  tick(5)
  expect(a.vy).toBeGreaterThan(10)
  expect(a.hp).toBeGreaterThan(70)
  expect(a.hp).toBeLessThan(100)
  tick(90, 8)
  expect(a.x).toBeGreaterThan(16)
  expect(a.y).toBeCloseTo(3)
})
test('plasma travels over multiple ticks and has no splash', () => {
  const { a, b, tick, g } = setup()
  place(a, 0, 0, 15)
  place(b, 0, 0, 8)
  a.guns[1] = { id: 32, ammo: 10 }
  a.slot = 1
  tick(1, 64)
  expect(g.shots[0].kind).toBe('plasma')
  expect(b.hp).toBe(100)
  tick(10)
  expect(b.hp).toBe(70)
  expect(g.shots.length).toBe(0)
})

test('each gun has a unique fire and projectile signature across modifiers', () => {
  const seen = new Set()
  for (const r of recipes) {
    const { a, tick, g } = setup()
    a.guns[1] = { id: r.id, ammo: 2 }
    a.slot = 1
    place(a, 0, 0, 15)
    tick(1, 64)
    const style = g.events.find((e) => e.type === 'fire')?.style
    expect(style).toBe(recipes[r.id - r.mod].style)
    expect(g.shots[0]?.kind ?? g.events.find((e) => e.type === 'trace')?.style).toBe(style)
    seen.add(style)
  }
  expect(seen.size).toBe(9)
})
