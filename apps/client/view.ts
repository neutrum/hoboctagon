import { ArsenalFX } from './effects.ts'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { blocks, clamp, distance } from '../../packages/map.ts'
import { eye, recipes, equipped, type Player, type State, type Effect } from '../../packages/shared.ts'
import { itemSprite, texture, sky, fighter, drawWeapon, weaponPose, surface } from './art.ts'

function bitmap(canvas: HTMLCanvasElement) {
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.magFilter = T.NearestFilter
  t.minFilter = T.NearestMipmapLinearFilter
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
export class View {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(82, 1, 0.04, 140)
  renderer = new T.WebGLRenderer({ canvas: document.querySelector('#world')!, antialias: false })
  ctx = document.querySelector<HTMLCanvasElement>('#overlay')!.getContext('2d')!
  skins = new Map<number, T.Texture>()
  actors = new Map<string, T.Sprite>()
  loot: T.Sprite[] = []
  labels = new Map<string, T.Texture>()
  particles: { m: T.Mesh; v: T.Vector3; until: number }[] = []
  fx = new ArsenalFX(this.scene)
  lamps: T.PointLight[] = []
  lastOverlay = ''
  firedAt = -Infinity
  firedStyle?: Effect['style']
  swing = 0
  hit = 0
  hurt = 0
  cube = new T.BoxGeometry(0.09, 0.09, 0.09)
  fire = new T.MeshBasicMaterial({ color: 0xff9b34 })
  blood = new T.MeshBasicMaterial({ color: 0xb81923 })
  constructor() {
    const scene = this.scene
    scene.fog = new T.FogExp2(0xb45661, 0.016)
    const bg = bitmap(sky())
    bg.mapping = T.EquirectangularReflectionMapping
    scene.background = bg
    const light = new T.DirectionalLight(0xffbb89, 2.1)
    light.position.set(-15, 20, 12)
    scene.add(light, new T.HemisphereLight(0xffddfa, 0xb889c3, 1.67))
    let seed = 86
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const groups = new Map<string, T.BoxGeometry[]>()
    function box(x: number, y: number, z: number, w: number, h: number, d: number, kind: string) {
      const geo = new T.BoxGeometry(w, h, d)
      geo.translate(x, y, z)
      const uv = geo.attributes.uv
      if (!kind.startsWith('#')) {
        const scale =
          kind === 'flat' ? 7 : kind === 'road' ? 5 : kind === 'brick' ? 4 : kind === 'cement' ? 3 : 0
        for (let j = 0; j < uv.count; j++) {
          const width = j < 8 ? d : w,
            height = j >= 8 && j < 16 ? d : h
          uv.setXY(
            j,
            uv.getX(j) * (scale ? Math.max(0.25, width / scale) : 1),
            uv.getY(j) * (scale ? Math.max(0.2, height / scale) : 1),
          )
        }
      }
      if (!groups.has(kind)) groups.set(kind, [])
      groups.get(kind)!.push(geo)
    }
    for (const b of blocks) {
      const { x, y, z, w, h, d, kind } = b
      box(x, y, z, w, h, d, kind)
      if (kind === 'car') {
        box(x, y + 0.69, z, w * 0.54, 0.64, d * 0.92, '#302336')
        box(x, y + 1, z, w * 0.56, 0.13, d * 0.94, '#964439')
        for (const s of [-1, 1])
          for (const a of [-1, 1]) box(x + a * w * 0.32, 0.4, z + (s * d) / 2, 0.8, 0.8, 0.22, '#1c1824')
      }
      if (kind === 'bin') box(x, y + h / 2, z, w + 0.14, 0.12, d + 0.12, '#233038')
    }
    for (const s of [-1, 1]) {
      for (const z of [-11, 3, 13]) {
        box(s * 23.75, 10, z, 0.25, 20, 0.25, '#4e3540')
        box(s * 23.6, 4.2, z, 0.36, 2.4, 1.6, '#392937')
      }
      for (let z = -13; z < 16; z += 2) box(s * 16.1, 3.38, z, 0.08, 0.8, 0.08, '#4a3242')
      for (const z of [-6, 11]) box(s * 16.1, 3.8, z, 0.09, 0.09, z === 11 ? 9 : 15, '#623d45')
      for (const x of [6, 14]) {
        box(s * x, 10, -21.7, 0.2, 20, 0.2, '#483041')
        box(s * x, 1.55, -21.8, 2.6, 3.1, 0.5, '#34283d')
        box(s * x, 3.25, -21.6, 2.5, 0.18, 0.45, '#ffb44d')
      }
    }

    // City silhouettes and an observation deck beyond the parking lot.
    for (let i = -6; i <= 6; i++) {
      const h = 12 + random() * 11
      box(i * 8, h / 2, 50 + random() * 6, 8, h, 6, 'flat')
      box(i * 8, h + 1, 51, 2, 2, 3, '#211b31')
    }
    for (const s of [-1, 1]) {
      const pillar = new T.BoxGeometry(1.1, 27, 1.3)
      pillar.rotateZ(s * 0.12)
      pillar.translate(-7 + s * 2.35, 14, 44)
      groups.get('#211b31')!.push(pillar)
    }
    for (let i = 0; i < 5; i++)
      box(-7, 27 + i * 0.42, 44, 6 + Math.min(i, 4 - i) * 4, 0.44, 4, i === 3 ? '#ffc56c' : '#211b31')
    box(-7, 31, 44, 0.26, 6, 1, '#211b31')
    for (let i = -4; i <= 4; i++) {
      box(i * 4, 5, 23.91, 0.34, 10, 0.3, '#51313d')
      box(i * 4, 9.95, 23.88, 4, 0.27, 0.5, '#352338')
    }
    // Courtyard lawns, worn paths and birch branches.
    const lawn = surface(128, 128)
    lawn.fillStyle = '#57543a'
    lawn.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 4200; i++) {
      lawn.fillStyle = ['#a48349', '#413c31', '#8a7044', '#525036', '#2f3431'][i % 5]
      lawn.fillRect((random() * 128) | 0, (random() * 128) | 0, 2, 2)
    }
    const grass = new T.MeshLambertMaterial({ map: bitmap(lawn.canvas) })
    const shadowCanvas = surface(64, 64),
      shade = shadowCanvas.createRadialGradient(32, 32, 1, 32, 32, 32)
    shade.addColorStop(0, '#160d26eb')
    shade.addColorStop(0.72, '#190e2590')
    shade.addColorStop(1, '#0e061700')
    shadowCanvas.fillStyle = shade
    shadowCanvas.fillRect(0, 0, 64, 64)
    const shadowMat = new T.MeshBasicMaterial({
      map: bitmap(shadowCanvas.canvas),
      transparent: true,
      depthWrite: false,
    })
    function patch(x: number, z: number, w: number, d: number, mat: T.Material, y = 0.01) {
      const mesh = new T.Mesh(new T.PlaneGeometry(w, d), mat)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.set(x, y, z)
      scene.add(mesh)
    }
    for (const b of blocks)
      if (b.y > 0 && b.y < 3 && b.kind !== 'step')
        patch(b.x, b.z, b.w * 1.6 + 1, b.d * 1.7 + 1, shadowMat, 0.022)
    for (const s of [-1, 1]) {
      for (const z of [-4, 3]) {
        patch(s * 7, z, 10, 5.5, grass)
        for (const dz of [-2.8, 2.8]) box(s * 7, 0.04, z + dz, 10.2, 0.08, 0.14, '#968076')
        for (const dx of [-5, 5]) box(s * 7 + dx, 0.04, z, 0.13, 0.08, 5.6, '#806c61')
        for (let j = 0; j < 90; j++)
          box(
            s * 7 + random() * 9.8 - 4.9,
            0.05,
            z + random() * 5.4 - 2.7,
            0.04,
            0.05 + random() * 0.22,
            0.05,
            j % 3 ? '#897242' : '#593d34',
          )
      }
      for (let j = 0; j < 6; j++) {
        const x = s * (2 + j * 3)
        box(x, 0.015, 20, 0.12, 0.02, 6, '#c7ab7b')
      }
      const branch = (start: T.Vector3, end: T.Vector3, r: number) => {
        const len = start.distanceTo(end),
          m = new T.BoxGeometry(r, len, r)
        m.applyQuaternion(
          new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), end.clone().sub(start).normalize()),
        )
        m.translate((start.x + end.x) / 2, (start.y + end.y) / 2, (start.z + end.z) / 2)
        const key = '#392937'
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key)!.push(m)
      }
      for (let j = 0; j < 16; j++) {
        const base = new T.Vector3(7.5 * s, 3 + random() * 2.5, -1.7),
          az = random() * Math.PI * 2
        const end = base.clone().add(new T.Vector3(Math.cos(az) * 2, random() * 4 + 1, Math.sin(az) * 2))
        branch(base, end, 0.1)
        for (let k = 0; k < 6; k++) {
          const a = base.clone().lerp(end, 0.45 + k * 0.1),
            b = a.clone().add(new T.Vector3(random() * 2 - 1, random() * 1.6, random() * 2 - 1))
          branch(a, b, 0.055)
          if (k % 2 === 0) box(b.x, b.y, b.z, 0.55 + random(), 0.22, 0.55, k ? '#7b4034' : '#b95327')
        }
      }
      for (const x of [3, 9, 16]) {
        box(s * x, 21, -22, 0.08, 3, 0.08, '#261e30')
        for (let j = 0; j < 3; j++) box(s * x, 21.5 + j * 0.35, -22, 1.5, 0.06, 0.06, '#261e30')
      }
      for (const z of [12, -13]) {
        box(16.5 * s, 5.3, z, 0.11, 4.6, 0.11, '#251e2f')
        box(16 * s, 7.6, z, 1.3, 0.15, 0.25, '#342234')
        box(15.65 * s, 7.48, z, 0.6, 0.1, 0.2, '#ffb545')
      }
    }
    for (let j = 0; j < 3; j++) {
      const pts = Array.from(
        { length: 42 },
        (_, i) =>
          new T.Vector3(i * 1.2 - 24, 12 + j * 0.6 + Math.pow(i - 20, 2) * 0.013, -7 + j * 3 + 0.2 * i),
      )
      scene.add(
        new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x1b1126 })),
      )
    }
    for (let i = 0; i < 95; i++)
      box(
        Math.random() * 42 - 21,
        0.009,
        Math.random() * 40 - 20,
        0.1 + Math.random() * 0.3,
        0.01,
        0.16,
        i % 2 ? '#b08974' : '#261f34',
      )
    for (const [kind, geos] of groups) {
      const mat = new T.MeshLambertMaterial(
        kind.startsWith('#') ? { color: kind } : { map: bitmap(texture(kind)) },
      )
      scene.add(new T.Mesh(mergeGeometries(geos), mat))
      geos.forEach((g) => g.dispose())
    }
    for (const side of [-1, 1]) {
      const lamp = new T.PointLight(side > 0 ? 0x52d3ff : 0xff7c2d, 8, 7)
      lamp.position.set(20 * side, 2.4, side > 0 ? 1 : 7)
      this.lamps.push(lamp)
      this.scene.add(lamp)
    }
    const sign = (text: string, x: number, y: number, z: number, rot: number, w: number, col: string) => {
      const c = surface(256, 48)
      c.fillStyle = '#2a1c30'
      c.fillRect(0, 0, 256, 48)
      c.fillStyle = col
      c.font = 'bold 34px monospace'
      c.textAlign = 'center'
      c.fillText(text, 128, 36, 246)
      const m = new T.Mesh(
        new T.PlaneGeometry(w, (w * 48) / 256),
        new T.MeshBasicMaterial({ map: bitmap(c.canvas) }),
      )
      m.position.set(x, y, z)
      m.rotation.y = rot
      scene.add(m)
    }
    sign('PENTAGON', 0, 12.4, -21.88, 0, 13, '#ff9457')
    sign('VRAKUŇA', 0, 5, 23.9, Math.PI, 12, '#efa845')
    sign('PIVÁREŇ', -20, 1.55, 4.35, 0, 5, '#ffd56b')
    sign('PIVNICA', 20, 1.55, 3.65, Math.PI, 5, '#60d9c8')
    sign('STAVBÁRSKA', -23.9, 5, 9, Math.PI / 2, 6, '#fff2d6')
    sign('ŽIADNY DOMOV', 23.9, 5, 9, -Math.PI / 2, 7, '#ff5633')
  }
  resize(height: number) {
    const width = Math.round((height * innerWidth) / innerHeight)
    this.lastOverlay = ''
    this.renderer.setSize(width, height, false)
    this.ctx.canvas.width = width
    this.ctx.canvas.height = height
    this.camera.aspect = width / height
    // Keep about 60 degrees of horizontal vision on portrait screens.
    const portraitFov = 2 * Math.atan(Math.tan(Math.PI / 6) / this.camera.aspect)
    this.camera.fov = clamp(T.MathUtils.radToDeg(portraitFov), 82, 108)
    this.camera.updateProjectionMatrix()
  }
  effect(e: Effect, id: string, t: number, gore: boolean) {
    this.fx.add(e, t)
    if (e.type === 'fire' && e.id === id) {
      this.firedAt = t
      this.firedStyle = e.style
      this.swing = e.style === 'melee' ? t + 260 : 0
    }
    if (e.type === 'hit') {
      if (e.id === id) this.hit = t + 140
      if (e.victim === id) this.hurt = t + 240
    }
    if (e.type !== 'hit') return
    for (let j = 0; j < 6; j++) {
      const m = new T.Mesh(this.cube, gore && e.type === 'hit' ? this.blood : this.fire)
      m.position.copy(e.pos)
      this.scene.add(m)
      this.particles.push({
        m,
        v: new T.Vector3(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(0.12),
        until: t + 280,
      })
    }
  }
  label(kind: number) {
    const key = String(kind)
    if (!this.labels.has(key)) this.labels.set(key, bitmap(itemSprite(kind)))
    return this.labels.get(key)!
  }
  render(g: State, p: Player, t: number, shake: boolean, previous?: State, alpha = 1) {
    this.lamps[0].intensity = t % 4200 < 130 ? 1 : 9
    this.lamps[1].intensity = 8 + Math.sin(t * 0.04)
    const cam = this.camera
    cam.position.copy(eye(p))
    cam.rotation.set(p.pitch, -p.yaw, shake && this.hurt > t ? 0.025 * Math.sin(t * 0.1) : 0, 'YXZ')
    for (const [id, m] of this.actors)
      if (!g.players.find((q) => q.id === id && q.online && q.hp)) {
        this.scene.remove(m)
        m.material.dispose()
        this.actors.delete(id)
      }
    for (const q of g.players) {
      if (q.id === p.id || !q.online || !q.hp) continue
      if (!this.actors.has(q.id)) {
        const m = new T.Sprite(new T.SpriteMaterial({ alphaTest: 0.5 }))
        m.scale.set(1.08, 1.95, 1)
        this.actors.set(q.id, m)
        this.scene.add(m)
      }
      const m = this.actors.get(q.id)!
      const d = ((Math.round(((Math.atan2(p.x - q.x, q.z - p.z) - q.yaw) * 4) / Math.PI) % 8) + 8) % 8
      const frame = Math.hypot(q.vx, q.vz) > 1 ? 1 + (Math.floor(t / 150) % 2) : 0
      const key = q.skin * 24 + d * 3 + frame
      if (!this.skins.has(key)) this.skins.set(key, bitmap(fighter(q.skin, d, frame)))
      m.material.map = this.skins.get(key)!
      m.material.color.set(q.shield ? 0x88ccff : 0xffffff)
      const old = previous?.players.find((a) => a.id === q.id)
      m.position.copy(q)
      if (old && old.deaths === q.deaths && distance(q, old) < 3) m.position.lerp(old, 1 - alpha)
      m.position.y += 0.97
    }
    this.loot.forEach((m) => (m.visible = false))
    g.items.forEach((l, i) => {
      if (l.ready > g.tick) return
      if (!this.loot[i]) {
        const m = new T.Sprite(new T.SpriteMaterial({ alphaTest: 0.3 }))
        this.loot[i] = m
        this.scene.add(m)
        m.scale.set(1.2, 0.45, 1)
      }
      const m = this.loot[i]
      m.visible = true
      const size = clamp(distance(p, l) * 0.11, 0.49, 1.06)
      m.scale.set(size, size, 1)
      m.position.set(l.x, l.y + 0.38 + 0.08 * Math.sin(t * 0.004 + i), l.z)
      m.material.map = this.label(l.kind)
    })
    const gun = equipped(p)
    const elapsed = gun && this.firedStyle === recipes[gun.id].style ? t - this.firedAt : Infinity
    const pose = weaponPose(p, t, elapsed)
    // The portrait slot bar no longer covers the bottom of the weapon art.
    if (cam.aspect < 1) pose.y += Math.round(37 * Math.min(1, (1 - cam.aspect) * 2.5))
    this.fx.render(cam, g, p.id, t, alpha, pose)
    this.particles = this.particles.filter((a) => {
      if (a.until < t) {
        this.scene.remove(a.m)
        return false
      }
      a.v.y -= 0.01
      a.m.position.add(a.v)
      return true
    })
    this.renderer.render(this.scene, cam)
    // The overlay is a separate canvas. Keep a still frame when only the camera moves.
    const overlay = [
      this.ctx.canvas.width,
      this.ctx.canvas.height,
      p.hp,
      p.guns[p.slot]?.id,
      !!p.reload,
      !!p.craft,
      this.hit > t,
    ].join('/')
    const animated = pose.active || (!p.slot && this.swing > t)
    if (!animated && this.lastOverlay === overlay) return
    this.lastOverlay = animated ? '' : overlay
    drawWeapon(
      this.ctx,
      p,
      t,
      pose,
      Math.sin(clamp((this.swing - t) / 260, 0, 1) * Math.PI),
      Number(this.hit > t),
    )
  }
}
