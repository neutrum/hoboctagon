import { move, distance, spawns, wall, rayBox, type Input, type Vec } from './map.ts'
import {
  aim,
  eye,
  pos,
  equipped,
  rank,
  recipes,
  lootNames,
  type State,
  type Player,
  type Weapon,
  type Loot,
  type Effect,
} from './shared.ts'
function supplies() {
  const points = [
    [0, 0, 12],
    [0, 0, 10],
    [3, 0, 12],
    [-3, 0, 12],
    [7, 0, 4],
    [-7, 0, 4],
    [0, 0, 5],
    [0, 1, 1],
    [0, 9, -18],
    [-8, 0, -6],
    [8, 0, -6],
    [0, 0, -8],
    [0, 3, -15],
    [0, 0, -4],
    [-12, 0, 18],
    [12, 0, 18],
    [20, 0, -10],
    [-20, 0, -10],
    [21, 0, 8],
    [-21, 0, 8],
    [12, 6, -15],
    [-12, 6, -15],
    [0, 6, -15],
    [14, 3, 7],
    [-14, 3, 7],
    [20, 3, -5],
    [-20, 3, -5],
    [6, 0, 19],
    [8, 0, -18],
    [-8, 0, -18],
    [21, 3, 10],
    [-21, 3, 10],
    [14, 0, -5],
    [-14, 0, -5],
    [3, 0, 0],
    [-3, 0, 0],
    [20, 0, 0],
    [-20, 0, 0],
    [0, 0, 17],
    [12, 0, 8],
    [-12, 0, 8],
    [0, 0, -16],
  ]
  return points.map(([x, y, z], i) => ({ x, y, z, kind: i % 14, ready: 0 }))
}
export function game(practice = false): State {
  return {
    tick: 0,
    phase: practice ? 'practice' : 'waiting',
    time: 36000,
    players: [],
    items: supplies(),
    shots: [],
    events: [],
    winner: '',
  }
}
function spawn(g: State, p: Player) {
  const others = g.players.filter((q) => q !== p && q.online && q.hp > 0)
  const score = (v: Vec) => Math.min(60, ...others.map((q) => distance(v, q)))
  const point = others.length ? [...spawns].sort((a, b) => score(b) - score(a))[0] : spawns[0]
  const practice = g.phase === 'practice' && p.id !== 'bot'
  Object.assign(p, point, {
    boost: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    ground: true,
    yaw: Math.atan2(-point.x, point.z),
    pitch: 0,
    hp: 100,
    armor: 0,
    bag: [1, 0, 0, 1, 0, 0, 0, 0, 0],
    guns: practice
      ? [null, { id: 28, ammo: recipes[28].capacity }, { id: 20, ammo: recipes[20].capacity }]
      : [null, null, null],
    slot: practice ? 2 : 0,
    shield: 120,
    craft: 0,
    building: -1,
    reload: 0,
    cool: 0,
  })
}
export function player(g: State, id: string, name: string, skin: number) {
  const p = { id, name, skin, frags: 0, deaths: 0, ping: 0, ack: 0, online: true } as Player
  spawn(g, p)
  g.players.push(p)
  return p
}
function event(g: State, p: Player, type: Effect['type'], text?: string, victim?: string, at: Vec = p) {
  g.events.push({ id: p.id, pos: pos(at), type, text, victim })
}
function drop(g: State, p: Player, kind: number, weapon?: Weapon) {
  g.items.push({ ...pos(p), kind, weapon, ready: 0, expires: g.tick + 1800 })
}
function discard(g: State, p: Player) {
  const w = equipped(p)
  if (!w) return
  drop(g, p, 14, w)
  p.guns[p.slot] = null
  p.slot = 0
  p.reload = 0
}
function damage(g: State, p: Player, q: Player, n: number) {
  if (q.hp <= 0 || q.shield > 0 || g.phase === 'results') return
  const absorb = Math.min(q.armor, Math.ceil(n / 2))
  q.armor -= absorb
  q.hp = Math.max(0, q.hp - n + absorb)
  event(g, p, 'hit', undefined, q.id, eye(q))
  if (q.hp) return
  q.deaths++
  p.frags += p === q ? -1 : 1
  q.craft = q.reload = 0
  q.building = -1
  discard(g, q)
  const scraps = q.bag.flatMap((count, i) => Array(Math.min(9, count)).fill(i))
  for (const part of scraps.slice(0, Math.floor(scraps.length / 2))) drop(g, q, part)
  event(g, p, 'kill', p.name + '  ☠  ' + q.name, q.id)
  if (g.phase === 'playing' && p.frags >= 30) finish(g, p)
}
function target(g: State, p: Player, o: Vec, v: Vec, range: number) {
  let best = Math.min(range, wall(o, v)),
    hit: Player | undefined
  for (const q of g.players) {
    if (q === p || !q.online || q.hp <= 0) continue
    const d = rayBox(o, v, { ...pos(q), y: q.y + 0.9, w: 0.85, d: 0.85, h: 1.8, kind: '' })
    if (d < best) {
      best = d
      hit = q
    }
  }
  return { hit, best }
}
function shoot(g: State, p: Player, k: number) {
  const w = equipped(p),
    r = w && recipes[w.id],
    alt = !!(k & 128)
  if (p.cool || p.reload || p.craft) return
  if (!(k & 192)) return
  if (w && !w.ammo) {
    p.reload = 72
    return
  }
  p.shield = 0
  if (w) w.ammo--
  p.cool = Math.round((r ? r.delay : 26) * (alt ? 1.6 : 1))
  const n = Math.round((r ? r.damage : 42) * (alt ? 1.45 : 1)),
    o = eye(p)
  const style = r?.style ?? 'melee'
  g.events.push({ id: p.id, type: 'fire', style, text: r?.name ?? 'Wrench', pos: o })
  if (style === 'rocket' || style === 'plasma') {
    const v = aim(p.yaw, p.pitch),
      speed = style === 'rocket' ? 0.48 : 0.76
    g.shots.push({
      ...o,
      kind: style,
      dx: v.x * speed,
      dy: v.y * speed,
      dz: v.z * speed,
      damage: style === 'rocket' ? n * 6 : n,
      owner: p.id,
      life: 100,
    })
    return
  }
  if (style === 'rail') {
    const v = aim(p.yaw, p.pitch),
      limit = Math.min(90, wall(o, v))
    const end = { x: o.x + v.x * limit, y: o.y + v.y * limit, z: o.z + v.z * limit }
    g.events.push({ type: 'trace', style, id: p.id, pos: o, end })
    if (limit < 90) g.events.push({ type: 'impact', style, id: p.id, pos: end })
    const pierced = g.players
      .filter((q) => q !== p && q.online && q.hp > 0)
      .map((q) => ({ q, d: rayBox(o, v, { ...pos(q), y: q.y + 0.9, w: 0.85, d: 0.85, h: 1.8, kind: '' }) }))
      .filter((h) => h.d < limit)
      .sort((a, b) => a.d - b.d)
    for (const { q } of pierced) damage(g, p, q, n)
    return
  }
  const pellets = r?.module === 1 ? 8 : 1
  for (let j = 0; j < pellets; j++) {
    const spread = () => (j ? (Math.random() - 0.5) * (alt ? 0.12 : 0.23) : 0)
    const v = aim(p.yaw + spread(), p.pitch + spread()),
      { hit, best } = target(g, p, o, v, r ? r.range : 2.6)
    const end = { x: o.x + v.x * best, y: o.y + v.y * best, z: o.z + v.z * best }
    if (r) g.events.push({ type: 'trace', style, id: p.id, pos: o, end })
    if (!hit) {
      if (best < (r ? r.range : 2.6)) g.events.push({ type: 'impact', style, id: p.id, pos: end })
      continue
    }
    damage(g, p, hit, n)
    if (!r) {
      hit.vx += v.x * 18
      hit.vz += v.z * 18
      hit.vy = 4
    }
    if (r?.module === 2) {
      const chain = g.players.find(
        (q) =>
          q !== hit &&
          q !== p &&
          q.online &&
          q.hp &&
          distance(q, hit) < 5 &&
          wall(eye(hit), { x: q.x - hit.x, y: q.y - hit.y, z: q.z - hit.z }) >= 1,
      )
      if (chain) {
        g.events.push({ type: 'trace', style: 'arc', id: p.id, pos: eye(hit), end: eye(chain), chain: true })
        damage(g, p, chain, Math.round(n * 0.55))
      }
    }
  }
}
function pickup(g: State, p: Player, k: number) {
  for (const l of g.items) {
    if (l.ready > g.tick || distance(l, p) > 1.65) continue
    if (wall(eye(p), { x: l.x - p.x, y: l.y - p.y - 1, z: l.z - p.z }) < 1) continue
    const kind = l.kind
    if (kind < 9) {
      if (p.bag[kind] >= 9) continue
      p.bag[kind]++
    } else if (kind <= 10) {
      if (p.hp >= 100) continue
      p.hp = Math.min(100, p.hp + (kind === 9 ? 25 : 50))
    } else if (kind <= 12) {
      if (p.armor >= 100) continue
      p.armor = Math.min(100, p.armor + (kind === 11 ? 25 : 50))
    } else if (kind === 13) {
      const w = equipped(p)
      if (!w || w.ammo === recipes[w.id].capacity) continue
      w.ammo = recipes[w.id].capacity
      p.reload = 0
    } else if (l.weapon && k & 256 && !p.craft) {
      const slot = !p.guns[1] ? 1 : !p.guns[2] ? 2 : 0
      if (!slot) continue
      p.slot = slot
      p.guns[slot] = l.weapon
      p.reload = 0
    } else continue
    event(g, p, 'loot', lootNames[kind])
    if (l.expires) {
      l.expires = g.tick
      l.ready = Infinity
    } else l.ready = g.tick + (kind >= 6 && kind <= 8 ? 2700 : 900)
  }
}
function act(g: State, p: Player, i: Input) {
  p.ack = i.seq
  if (!p.hp) return
  p.yaw = i.yaw
  p.pitch = i.pitch
  move(p, i)
  if (p.y < -4) {
    p.shield = 0
    damage(g, p, p, 300)
    return
  }
  if (p.shield) p.shield--
  if (p.cool) p.cool--
  const k = i.keys
  pickup(g, p, k)
  if (p.craft) {
    if (--p.craft === 0) {
      const r = recipes[p.building]
      r.needs.forEach((part) => p.bag[part]--)
      p.slot = p.guns[1] ? 2 : 1
      p.guns[p.slot] = { id: r.id, ammo: r.capacity }
      p.building = -1
      event(g, p, 'build', r.name)
    }
    return
  }
  if (k & 512) discard(g, p)
  for (let s = 0; s < 3; s++)
    if (k & (2048 << s) && (s === 0 || p.guns[s]) && s !== p.slot) {
      p.slot = s
      p.reload = 0
    }
  const w = equipped(p)
  if (
    i.craft !== undefined &&
    recipes[i.craft]?.needs.every((part) => p.bag[part]) &&
    (!p.guns[1] || !p.guns[2])
  ) {
    p.building = i.craft
    p.craft = 45
    p.reload = 0
    return
  }
  if (p.reload) {
    if (!--p.reload && w) w.ammo = recipes[w.id].capacity
    return
  }
  if (k & 1024 && w && w.ammo < recipes[w.id].capacity) {
    p.reload = 72
    return
  }
  shoot(g, p, k)
}
function finish(g: State, p: Player) {
  g.winner = p.name
  g.phase = 'results'
  g.time = 900
}
function reset(g: State, playing: boolean) {
  g.phase = playing ? 'playing' : 'waiting'
  g.time = 36000
  g.winner = ''
  g.items = supplies()
  g.shots = []
  for (const p of g.players) {
    p.hp = 0
    p.frags = p.deaths = 0
  }
  g.players.forEach((p) => spawn(g, p))
}
export function step(g: State, inputs: Map<string, Input>) {
  g.tick++
  const active = g.players.filter((p) => p.online)
  if (g.phase === 'results') {
    if (--g.time <= 0) reset(g, active.length >= 2)
    return
  }
  if (g.players.length < 2 && (g.phase === 'playing' || g.phase === 'overtime')) reset(g, false)
  if (g.phase === 'waiting' && active.length >= 2) reset(g, true)
  if (g.phase === 'playing' && !--g.time) g.phase = 'overtime'
  for (const p of active) {
    act(g, p, inputs.get(p.id) ?? { seq: p.ack, yaw: p.yaw, pitch: p.pitch, keys: 0 })
    if (g.winner) return
  }
  g.items = g.items.filter((l) => !l.expires || l.expires > g.tick)
  g.shots = g.shots.filter((s) => {
    const owner = g.players.find((p) => p.id === s.owner)
    if (!owner) return false
    const { best, hit } = target(g, owner, s, { x: s.dx, y: s.dy, z: s.dz }, 1)
    s.x += s.dx * best
    s.y += s.dy * best
    s.z += s.dz * best
    if (best === 1 && --s.life) return true
    // Keep impact on the near side of a wall for the splash visibility test.
    if (!hit) {
      s.x -= s.dx * 0.001
      s.y -= s.dy * 0.001
      s.z -= s.dz * 0.001
    }
    const style = s.kind ?? 'rocket'
    g.events.push({ type: 'blast', id: owner.id, pos: pos(s), style })
    if (style === 'plasma') {
      if (hit) damage(g, owner, hit, s.damage)
      return false
    }
    for (const q of active) {
      if (!q.hp || q.shield) continue
      const d = distance(eye(q), s)
      if (q !== hit && (d >= 3.5 || wall(s, { x: q.x - s.x, y: q.y + 1.48 - s.y, z: q.z - s.z }) < 1))
        continue
      const strength = Math.max(0, 1 - d / 3.5),
        self = q === owner
      const amount = q === hit ? s.damage : Math.round(s.damage * strength * (self ? 0.32 : 1))
      if (amount) damage(g, owner, q, amount)
      if (!q.hp) continue
      const dir = { x: q.x - s.x, y: q.y + 0.85 - s.y, z: q.z - s.z }
      const force = ((self ? 22 : 14) * Math.sqrt(strength)) / Math.max(0.35, Math.hypot(dir.x, dir.y, dir.z))
      q.vx += dir.x * force
      q.vz += dir.z * force
      q.vy = Math.min(16, Math.max(0, q.vy) * 0.55 + Math.max(0, dir.y) * force)
      q.ground = false
      q.boost = 50
      if (self && q.vy > 8) event(g, q, 'launch')
    }
    return false
  })
  // Finish all pellets and explosions at the old location, then respawn before broadcasting.
  for (const p of active) if (!p.hp && !g.winner) spawn(g, p)
  if (g.phase === 'overtime' && active.length >= 2) {
    active.sort(rank)
    if (active[0].frags > active[1].frags) finish(g, active[0])
  }
}
export function bot(g: State, p: Player): Input {
  const q = g.players[0],
    d = distance(p, q)
  const yaw = Math.atan2(q.x - p.x, p.z - q.z)
  return {
    seq: p.ack + 1,
    yaw: yaw + 0.04 * Math.sin(g.tick * 0.05),
    pitch: Math.atan2(q.y - p.y, Math.max(d, 1)),
    keys:
      (d > 10 ? 1 : 0) |
      (g.tick % 240 < 120 ? 4 : 8) |
      (g.tick % 140 < 22 ? 64 : 0) |
      (g.tick % 90 === 0 ? 32 : 0),
    craft: !p.guns[1] ? 0 : undefined,
  }
}
