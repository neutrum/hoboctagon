import type { Vec, Body, Input } from './map.ts'
export const cast = ['Fero', 'Rudo', 'Pišta', 'Laco', 'Dežo', 'Boris', 'Jožo', 'Miro']
export const parts = [
  'Pipe',
  'Umbrella',
  'Cart frame',
  'Scrap shooter',
  'Pressure blaster',
  'Electric coil',
  'Duct tape',
  'Spring',
  'Battery',
]
const styles = ['slug', 'scatter', 'arc', 'rain', 'frost', 'rail', 'cart', 'rocket', 'plasma'] as const
export type Style = (typeof styles)[number] | 'melee'
export const recipes = Array.from({ length: 36 }, (_, id) => {
  const base = Math.floor(id / 12),
    mod = id % 4,
    module = Math.floor(id / 4) % 3
  const style = styles[base * 3 + module]
  const name = [
    'Dôchodca 3000',
    'Bratislava Blaster',
    'Tesco Thunder',
    'Rainmaker',
    'Storm Drain',
    'Slovak Railgun',
    'Cart Cannon',
    'The Landlord',
    'Plasma Vortex',
  ][base * 3 + module]
  return {
    id,
    style,
    base,
    mod,
    module,
    name: name + ['', ' • T', ' • S', ' • B'][mod],
    needs: [base, module + 3, ...(mod ? [5 + mod] : [])],
    damage:
      style === 'rail'
        ? mod === 3
          ? 116
          : 90
        : style === 'plasma'
          ? mod === 3
            ? 41
            : 30
          : Math.round([17, 11, 38][module] * [1, 0.9, 1.25][base] * (mod === 3 ? 1.35 : 1)),
    delay: Math.round(
      (style === 'plasma' ? 10 : style === 'rail' ? 35 : [8, 40, 25][module] * [1, 0.85, 1.2][base]) *
        (mod === 2 ? 0.76 : 1),
    ),
    capacity: [24, 6, 10][module] + (mod === 1 ? 6 : 0),
    range: style === 'rail' ? 90 : [40, 17, 14][module] + (base === 1 ? 22 : 0),
  }
})
export type Weapon = { id: number; ammo: number }
export type Player = Body & {
  id: string
  name: string
  skin: number
  yaw: number
  pitch: number
  hp: number
  armor: number
  bag: number[]
  guns: (Weapon | null)[]
  slot: number
  shield: number
  craft: number
  building: number
  reload: number
  cool: number
  frags: number
  deaths: number
  ping: number
  ack: number
  online: boolean
}
export type Loot = Vec & { kind: number; ready: number; weapon?: Weapon; expires?: number }
export type Shot = Vec & {
  kind?: 'plasma' | 'rocket'
  owner: string
  dx: number
  dy: number
  dz: number
  damage: number
  life: number
}
export type Effect = {
  type: 'hit' | 'fire' | 'kill' | 'loot' | 'build' | 'impact' | 'trace' | 'blast' | 'launch'
  style?: Style
  end?: Vec
  chain?: boolean
  id: string
  pos: Vec
  text?: string
  victim?: string
}
export type State = {
  tick: number
  phase: 'waiting' | 'playing' | 'overtime' | 'results' | 'practice'
  time: number
  players: Player[]
  items: Loot[]
  shots: Shot[]
  events: Effect[]
  winner: string
}
export type Join = {
  type: 'join'
  name: string
  skin: number
  room?: string
  token?: string
  practice?: boolean
}
export type ClientMessage =
  Join | { type: 'leave' } | { type: 'input'; frames: Input[] } | { type: 'pong'; stamp: number }
export type ServerMessage =
  | { type: 'welcome'; code: string; token: string; id: string }
  | { type: 'state'; state: State }
  | { type: 'ping'; stamp: number }
  | { type: 'error'; message: string }
export const rank = (a: Player, b: Player) => b.frags - a.frags || a.deaths - b.deaths
export const lootNames = [...parts, 'Canned food', 'Guláš', 'Cardboard', 'Trash lid', 'Ammo', 'Weapon']
export const equipped = (p: Player) => p.guns[p.slot]
export const eye = (p: Vec) => ({ x: p.x, y: p.y + 1.48, z: p.z })
export const pos = (p: Vec) => ({ x: p.x, y: p.y, z: p.z })
export const aim = (yaw: number, pitch: number) => ({
  x: Math.sin(yaw) * Math.cos(pitch),
  y: Math.sin(pitch),
  z: -Math.cos(yaw) * Math.cos(pitch),
})
export const clock = (ticks: number) => {
  const sec = Math.ceil(ticks / 60)
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')
}

export type MatchResult = {
  room: string
  winner: string
  scores: Pick<Player, 'id' | 'name' | 'frags' | 'deaths'>[]
}
export interface ResultsSink {
  record(result: MatchResult): void
}
