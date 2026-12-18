import { palette, type Pose } from './art.ts'
import * as T from 'three'
import { type Effect, type State, type Style } from '../../packages/shared.ts'
import { type Vec, clamp } from '../../packages/map.ts'

const color = (style: Style = 'melee') => parseInt(palette[style].slice(1), 16)
const cyan = color('rail')
const vec = (v: Vec) => new T.Vector3(v.x, v.y, v.z)
type Burst = { origin?: T.Vector3; e: Effect; t: number; duration: number; seed: number }
const up = new T.Vector3(0, 1, 0)
const forward = new T.Vector3(0, 0, 1)
const dummy = new T.Object3D()
const tint = new T.Color()
const count = 2304
// All beams, ember streaks and blast rings share a capped pair of draw calls.
function pool(geometry: T.BufferGeometry) {
  const m = new T.InstancedMesh(
    geometry,
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
    count,
  )
  m.frustumCulled = false
  m.count = 0
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return m
}
function stamp(m: T.InstancedMesh, rgb: number, light: number) {
  if (m.count >= count) return
  dummy.updateMatrix()
  m.setMatrixAt(m.count, dummy.matrix)
  m.setColorAt(m.count++, tint.setHex(rgb).multiplyScalar(light))
}
function line(m: T.InstancedMesh, a: T.Vector3, b: T.Vector3, r: number, rgb: number, light = 1) {
  const len = a.distanceTo(b)
  if (len < 0.0001) return
  dummy.position.lerpVectors(a, b, 0.5)
  dummy.scale.set(r, r, len)
  dummy.quaternion.setFromUnitVectors(forward, b.clone().sub(a).normalize())
  stamp(m, rgb, light)
}
export class ArsenalFX {
  bars = pool(new T.BoxGeometry())
  dots = pool(new T.PlaneGeometry())
  bursts: Burst[] = []
  constructor(scene: T.Scene) {
    scene.add(this.bars, this.dots)
  }
  add(e: Effect, t: number) {
    const duration =
      e.type === 'trace'
        ? e.style === 'rail'
          ? 550
          : e.style === 'arc'
            ? 190
            : e.style === 'frost'
              ? 220
              : e.style === 'cart'
                ? 155
                : e.style === 'rain'
                  ? 144
                  : 110
        : e.type === 'blast'
          ? e.style === 'plasma'
            ? 300
            : 540
          : e.type === 'impact'
            ? 205
            : e.type === 'fire' && e.style !== 'melee'
              ? 85
              : 0
    if (duration) this.bursts.push({ e, t, duration, seed: Math.random() * 91 })
    if (this.bursts.length > 180) this.bursts.splice(0, this.bursts.length - 180)
  }
  render(camera: T.PerspectiveCamera, g: State, id: string, t: number, alpha: number, pose: Pose) {
    // Project the same HUD front sight into camera space at barrel depth.
    const pixelAngle = Math.tan((camera.fov * Math.PI) / 360) / 180
    const muzzle = new T.Vector3((pose.x - 320) * pixelAngle, (180 - pose.y) * pixelAngle, -1)
      .multiplyScalar(0.82)
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    const { dots, bars } = this
    bars.count = dots.count = 0
    const pixel = (point: T.Vector3, size: number, col: number, intensity = 1) => {
      dummy.position.copy(point)
      dummy.quaternion.copy(camera.quaternion)
      dummy.scale.set(size, size, 1)
      stamp(dots, col, intensity)
    }
    const flare = (p: T.Vector3, size: number, col: number, f: number) => {
      pixel(p, size * 2.7, col, f * 0.1)
      pixel(p, size * 1.6, col, f * 0.28)
      pixel(p, size, col, f)
      pixel(p, size * 0.55, 0xffffff, f)
    }
    for (const s of g.shots) {
      const v = new T.Vector3(s.dx, s.dy, s.dz)
      const p = vec(s).addScaledVector(v, -Math.min((1 - alpha) * 3, 99 - s.life))
      if (s.owner === id) {
        const age = 100 - s.life
        if (age < 7) p.lerp(muzzle, Math.pow(1 - age / 7, 2))
      }
      const col = color(s.kind),
        plasma = s.kind === 'plasma'
      flare(p, plasma ? 0.31 : 0.23, col, 1)
      if (plasma) {
        for (let j = 0; j < 14; j++) {
          const theta = (j * Math.PI) / 7 + t * 0.011
          const spin = new T.Vector3(
            Math.cos(theta) * 0.24,
            Math.sin(theta) * 0.18,
            Math.sin(theta * 2) * 0.07,
          )
          pixel(spin.applyQuaternion(camera.quaternion).add(p), 0.065, j % 3 === 0 ? 0xffa4ff : col, 0.94)
        }
      } else line(bars, p, p.clone().addScaledVector(v, -1.25), 0.11, 0xff3f0b, 0.94)
      for (let i = 1; i <= 8; i++) {
        const a = p.clone().addScaledVector(v, -i * 0.34)
        a.y += Math.sin(t * 0.02 - i) * 0.036
        pixel(
          a,
          plasma ? 0.19 - i * 0.016 : 0.19 + i * 0.008,
          plasma ? col : i < 3 ? 0xffec6a : 0xfe3307,
          (1 - i * 0.1) * (plasma ? 0.85 : 0.6),
        )
      }
    }
    this.bursts = this.bursts.filter((b) => t < b.t + b.duration)
    for (const b of this.bursts) {
      const e = b.e,
        a = clamp((t - b.t) / b.duration, 0, 1),
        f = 1 - a,
        col = color(e.style)
      const o = vec(e.pos)
      if (e.type === 'fire') {
        if (e.id !== id) flare(o.add(new T.Vector3(0, -0.32, 0)), 0.36, col, f)
        continue
      }
      if (e.type === 'trace' && e.end) {
        const end = vec(e.end),
          dir = end.clone().sub(o).normalize()
        if (!e.chain && e.id === id) {
          // Pin the first frame to the muzzle, then leave the beam in world space when turning.
          b.origin ??= muzzle.clone()
          o.copy(b.origin)
        } else if (!e.chain) {
          const side = dir.clone().cross(up).normalize()
          o.addScaledVector(side, 0.14).addScaledVector(dir, 0.44)
          o.y -= 0.29
        }
        const length = end.distanceTo(o)
        if (length < 0.1) continue
        if (e.style === 'rail') {
          const axis = end.clone().sub(o).normalize()
          const x = axis.clone().cross(up).normalize(),
            y = axis.clone().cross(x)
          line(bars, o, end, 0.052, 0x027bff, f * f * 0.52)
          line(bars, o, end, 0.018, cyan, f)
          line(bars, o, end, 0.008, 0xffffff, f)
          const n = Math.min(155, Math.ceil(length * 12))
          let last = o
          for (let j = 1; j <= n; j++) {
            const u = j / n,
              ang = u * length * 6 - a * 7,
              rad = (0.085 + a * 0.19) * Math.min(u * length * 0.45, 1)
            const p = o
              .clone()
              .lerp(end, u)
              .addScaledVector(x, rad * Math.cos(ang))
              .addScaledVector(y, rad * Math.sin(ang))
            line(bars, last, p, 0.013, 0x39eaff, f * 0.92)
            if (j % 3 === 0) pixel(p, 0.032, 0x98faff, f)
            last = p
          }
        } else if (e.style === 'arc') {
          let last = o
          const n = Math.min(34, Math.ceil(length * 2.4))
          for (let i = 1; i <= n; i++) {
            const pt = o.clone().lerp(end, i / n)
            if (i < n) {
              pt.y += 0.17 * Math.sin(i * 42 + b.seed + Math.floor(a * 4))
              pt.x += 0.12 * Math.cos(i * 13.4 + b.seed)
            }
            line(bars, last, pt, 0.052, 0xff9300, 0.5 * f)
            line(bars, last, pt, 0.022, col, f)
            if (i % 3 === 0) {
              const fork = pt.clone().add(new T.Vector3(0.26 * Math.sin(i), 0.18, 0.13))
              line(bars, pt, fork, 0.012, col, f)
              line(
                bars,
                fork,
                fork.clone().add(new T.Vector3(0.26 * Math.cos(i), -0.11, -0.19)),
                0.009,
                0xffeba5,
                f,
              )
            }
            last = pt
          }
        } else {
          const start = o.clone().lerp(end, Math.max(0, a - 0.56)),
            tip = o.clone().lerp(end, Math.min(1, 0.32 + a))
          switch (e.style) {
            case 'rain':
              for (let j = 0; j < 7; j++) {
                const u = Math.min(1, a + 0.28 - j * 0.055)
                if (u > 0) pixel(o.clone().lerp(end, u), 0.12 - j * 0.011, col, f)
              }
              break
            case 'cart':
              line(bars, start, tip, 0.033, col, f * 0.68)
              line(bars, start, tip, 0.011, 0xff9942, f)
              for (let j = 0; j < 4; j++) pixel(start.clone().lerp(tip, j * 0.28), 0.075, col, f)
              break
            case 'frost':
              for (let j = 0; j < 3; j++) {
                const u = Math.min(1, a + 0.28 - j * 0.095)
                line(bars, o.clone().lerp(end, u - 0.038), o.clone().lerp(end, u), 0.017, col, f)
              }
              pixel(tip, 0.063, 0xa6f8ff, f)
              break
            case 'scatter':
              line(bars, start, tip, 0.009, col, f * 0.8)
              pixel(tip, 0.048, 0xffd632, f)
              break
            default:
              line(bars, start, tip, 0.014, col, f)
              flare(tip, 0.08, col, f)
          }
        }
        continue
      }
      const big = e.type === 'blast',
        size = big ? (e.style === 'plasma' ? 1.1 : 2.6) : 0.32
      flare(o, size * (0.22 + 0.42 * Math.sin(a * Math.PI)), col, f)
      if (e.style === 'plasma' || e.style === 'frost' || e.style === 'rail') {
        const radius = (e.style === 'rail' ? 0.85 : size) * Math.sqrt(a)
        for (let j = 0; j < 16; j++) {
          const theta = (j * Math.PI) / 8
          const dot = new T.Vector3(radius * Math.sin(theta), radius * Math.cos(theta), 0)
            .applyQuaternion(camera.quaternion)
            .add(o)
          pixel(dot, 0.08 * f, col, f)
        }
      } else if (big) {
        const radius = size * Math.sqrt(a)
        for (let i = 0; i < 36; i++) {
          const angle = (i * Math.PI) / 18
          const p = o
            .clone()
            .add(new T.Vector3(Math.cos(angle) * radius, 0.07 + a * 0.32, Math.sin(angle) * radius))
          pixel(p, 0.15 * f, col, f)
        }
      }
      for (let i = 0; i < (big ? 25 : e.style === 'scatter' || e.style === 'frost' ? 3 : 7); i++) {
        const angle = b.seed + i * 2.4
        const v = new T.Vector3(Math.cos(angle), 0.5 + Math.sin(angle * 13), Math.sin(angle)).multiplyScalar(
          size * (0.6 + 0.5 * Math.sin(i * 17)),
        )
        const p = o.clone().addScaledVector(v, a)
        p.y -= a * a * size * 0.82
        line(bars, p, p.clone().addScaledVector(v, 0.16 * f), big ? 0.036 : 0.016, i % 2 ? col : 0xffe6be, f)
        if (big) pixel(p, 0.17 * f, col, f)
      }
    }
    for (const m of [dots, bars]) {
      m.visible = m.count > 0
      if (!m.visible) continue
      for (const attr of [m.instanceMatrix, m.instanceColor]) {
        if (!attr) continue
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, m.count * attr.itemSize)
        attr.needsUpdate = true
      }
    }
  }
}
