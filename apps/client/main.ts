import { itemSprite, ready, palette } from './art.ts'
import { menu, modal, panel, el, html, close, face, options } from './menu.ts'
import { View } from './view.ts'
import { settings, sound, voice } from './audio.ts'
import { distance, move, clamp, DT, type Input } from '../../packages/map.ts'
import {
  lootNames,
  recipes,
  parts,
  rank,
  clock,
  equipped,
  type State,
  type Player,
  type ServerMessage,
  type Join,
} from '../../packages/shared.ts'

let view: View,
  ws: WebSocket | undefined,
  join: Join,
  id = '',
  code = '',
  token = '',
  g: State | undefined,
  prev: State | undefined,
  p: Player | undefined
let queued: Input[] = [],
  seq = 0,
  keys = 0,
  tap = 0,
  craft: number | undefined,
  last = 0,
  bank = 0,
  snapshot = 0
let scores = false,
  wheel = false,
  paused = false,
  dead = false,
  trying = 0,
  selected = [0, 3, -1],
  noteUntil = 0
const feed: { text: string; until: number }[] = []
const game = el('game')
const resize = () => view?.resize(settings.resolution)
window.addEventListener('resize', resize)
function clear() {
  keys = tap = 0
  scores = false
  craft = undefined
}
function unlock() {
  if (document.pointerLockElement) document.exitPointerLock()
}
function lock() {
  void game.requestPointerLock()?.catch(() => {
    el('prompt').textContent = 'Click to capture mouse'
  })
}
function resume() {
  close()
  paused = false
  wheel = false
  el('wheel').hidden = true
  lock()
}
function leave() {
  const old = ws
  ws = undefined
  if (old?.readyState === 1) old.send(JSON.stringify({ type: 'leave' }))
  old?.close()
  close()
  unlock()
  clear()
  g = prev = p = undefined
  token = code = id = ''
  feed.length = 0
  trying = 0
  queued = []
  paused = wheel = dead = false
  game.hidden = true
  el('home').hidden = false
  el('wheel').hidden = true
  history.replaceState(null, '', location.pathname)
}
function share() {
  const link = new URL(location.href)
  link.searchParams.set('room', code)
  navigator.clipboard
    ?.writeText(link.toString())
    .then(() => {
      if (el('copy')) el('copy').textContent = 'Link copied'
    })
    .catch(() => window.prompt('Invite link', link.toString())) ??
    window.prompt('Invite link', link.toString())
}
function pause() {
  if (!g) return
  paused = true
  wheel = false
  el('wheel').hidden = true
  clear()
  unlock()
  modal(
    'Match menu',
    (join.practice
      ? ''
      : '<p class="code">' + code + '</p><button id="copy" class="action">Copy invite link</button>') +
      '<button class="action primary" id="resume">Resume</button><button class="action" id="tune">Settings</button><button class="action" id="leave">Leave match</button>',
    resume,
  )
  if (!join.practice) el('copy').onclick = share
  el('resume').onclick = resume
  el('tune').onclick = () => options(pause, resize)
  el('leave').onclick = leave
}
function note(s: string) {
  el('note').textContent = s
  noteUntil = performance.now() + 1400
}
function receive(state: State) {
  const q = state.players.find((a) => a.id === id)
  if (!q) return
  const now = performance.now()
  const respawned = !!p && q.deaths > p.deaths && q.hp > 0
  const reset = !g || respawned || (dead && q.hp > 0) || (state.phase === 'playing' && g.phase !== 'playing')
  prev = g
  g = state
  snapshot = now
  if (reset) {
    if (state.phase === 'playing') feed.length = 0
    queued = []
    selected = [0, 3, -1]
  }
  const orientation = p && !reset ? { yaw: p.yaw, pitch: p.pitch } : {}
  p = { ...q, ...orientation }
  queued = queued.filter((i) => i.seq > q.ack)
  if (q.hp && state.phase !== 'results') for (const i of queued) move(p, i)
  dead = !q.hp
  if ((respawned || dead || state.phase === 'results') && wheel) resume()
  for (const e of state.events) {
    if (!(respawned && e.victim === id && e.type === 'hit')) view.effect(e, id, now, settings.gore)
    sound(e, p)
    if (e.type === 'hit' && e.victim === id) {
      const from = state.players.find((a) => a.id === e.id)
      if (from)
        el('direction').style.transform =
          'rotate(' + (Math.atan2(from.x - p.x, p.z - from.z) - p.yaw) + 'rad)'
    }
    if (e.type === 'launch' && e.id === id) note('Rocket jump!')
    if (e.type === 'kill' && e.id === id && e.victim !== id) voice(p.skin)
    if (e.type === 'kill') feed.push({ text: e.text!, until: now + 4400 })
    if (e.id === id && (e.type === 'loot' || e.type === 'build'))
      note((e.type === 'build' ? 'Built ' : '+ ') + e.text!)
  }
  if (respawned) {
    view.hurt = view.swing = 0
    view.firedAt = -Infinity
    note('Respawned')
  }
  if (wheel) drawWheel()
  hud(state, p, now)
}
function connect(retry = false) {
  const socket = new WebSocket(
    (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/play',
  )
  ws = socket
  seq = 0
  queued = []
  socket.onopen = () => socket.send(JSON.stringify(retry ? { ...join, room: code, token } : join))
  socket.onmessage = (ev) => {
    if (socket !== ws) return
    const m: ServerMessage = JSON.parse(ev.data)
    if (m.type === 'error') {
      failure(m.message)
      return
    }
    if (m.type === 'welcome') {
      if (retry) {
        g = prev = undefined
        last = performance.now()
        bank = 0
        clear()
      }
      id = m.id
      code = m.code
      token = m.token
      trying = 0
      game.hidden = false
      el('home').hidden = true
      if (!retry) {
        close()
        paused = false
        lock()
        last = performance.now()
        bank = 0
        el('note').textContent = ''
      }
    } else if (m.type === 'state') receive(m.state)
    else if (m.type === 'ping') socket.send(JSON.stringify({ type: 'pong', stamp: m.stamp }))
  }
  socket.onclose = () => {
    if (ws !== socket) return
    if (token && trying++ < 12) {
      note('Reconnecting…')
      setTimeout(() => {
        if (ws === socket) connect(true)
      }, 1500)
    } else failure('Connection lost. Please try again.')
  }
}
function failure(message: string) {
  if (el('error') && panel.open && !token) {
    ws?.close()
    ws = undefined
    el('error').textContent = message
    ;(el('go') as HTMLButtonElement).disabled = false
  } else {
    leave()
    modal('Disconnected', '<p id="reason"></p>', close)
    el('reason').textContent = message
  }
}
menu(async (name, skin, room, practice) => {
  const go = el('go') as HTMLButtonElement
  go.disabled = true
  try {
    await ready
    if (!go.isConnected || !panel.open) return
    if (!view) {
      view = new View()
      resize()
    }
  } catch (e) {
    console.error(e)
    go.disabled = false
    el('error').textContent = 'WebGL 2 is required. Enable hardware acceleration.'
    return
  }
  join = { type: 'join', name, skin, room, practice }
  connect()
})
panel.addEventListener('close', () => {
  panel.oninput = null
  if (!id && ws) {
    const old = ws
    ws = undefined
    old.close()
  }
})
function hud(state: State, q: Player, t: number) {
  const gun = equipped(q),
    r = gun && recipes[gun.id],
    result = state.phase === 'results'
  const mode =
    state.phase === 'waiting'
      ? 'ROOM ' + code + ' · WAITING FOR PLAYERS'
      : state.phase === 'practice'
        ? 'PRACTICE'
        : state.phase === 'overtime'
          ? 'SUDDEN DEATH'
          : clock(state.time) + ' / 30 FRAGS'
  el('top').textContent = mode
  while (feed.length && feed[0].until < t) feed.shift()
  el('feed').innerText = feed
    .slice(-5)
    .map((f) => f.text)
    .join('\n')
  if (t > noteUntil) el('note').textContent = ''
  el('direction').hidden = view.hurt <= t || dead
  el('red').style.opacity = view.hurt > t ? '1' : '0'
  html(
    'slots',
    q.guns
      .map((w, i) =>
        w || !i
          ? '<span class="' +
            (q.slot === i ? 'active' : '') +
            '">' +
            (w ? recipes[w.id].name : 'Wrench') +
            ' [' +
            (i + 1) +
            ']</span>'
          : '',
      )
      .join(''),
  )
  html(
    'hud',
    '<div>HEALTH<strong>' +
      q.hp +
      '</strong></div><div>ARMOR<strong>' +
      q.armor +
      '</strong></div><span class="face ' +
      (!q.hp ? 'dead' : view.hurt > t ? 'hit' : q.hp < 35 ? 'wounded' : '') +
      '" style="' +
      face(q.skin) +
      '"></span><div class="gun">[' +
      (q.slot + 1) +
      '] WEAPON<strong style="color:' +
      palette[r?.style ?? 'melee'] +
      '">' +
      (r ? r.name : 'Eviction Notice') +
      '</strong></div><div>AMMO<strong>' +
      (gun ? gun.ammo : '∞') +
      '</strong></div><div>FRAGS<strong>' +
      q.frags +
      '</strong></div><div>SCRAP<strong>' +
      q.bag.reduce((a, b) => a + b, 0) +
      '</strong></div>',
  )
  el('prompt').textContent =
    wheel || result
      ? ''
      : !document.pointerLockElement
        ? 'Click to capture mouse'
        : q.craft
          ? 'Assembling…'
          : q.reload
            ? 'Reloading…'
            : r?.style === 'rocket'
              ? 'Fire at your feet • Rocket jump'
              : state.phase === 'waiting'
                ? 'Esc • Copy invite link   /   Q • Craft'
                : !q.guns[1] && !q.guns[2]
                  ? 'Q • Craft weapon'
                  : 'Q • Craft    Tab • Scores'
  const item = state.items
    .filter((l) => l.ready <= state.tick && distance(l, q) < 3.3)
    .sort((a, b) => distance(a, q) - distance(b, q))[0]
  el('near').textContent =
    !item || wheel || result || !q.hp
      ? ''
      : item.weapon
        ? '[E] ' + recipes[item.weapon.id].name
        : lootNames[item.kind]
  el('scores').hidden = !result && !scores
  if (result || scores) {
    html(
      'scores',
      '<h2>' +
        (result ? state.winner + ' wins' : 'Frag table') +
        '</h2><table><tr><th>Fighter</th><th>Frags</th><th>Deaths</th><th>K/D</th><th>Ping</th></tr>' +
        [...state.players]
          .sort(rank)
          .map(
            (a, i) =>
              '<tr class="' +
              (a.id === id ? 'mine' : '') +
              '"><td>' +
              (i + 1) +
              '. ' +
              a.name +
              (a.online ? '' : ' (offline)') +
              '</td><td>' +
              a.frags +
              '</td><td>' +
              a.deaths +
              '</td><td>' +
              (a.frags / Math.max(a.deaths, 1)).toFixed(2) +
              '</td><td>' +
              a.ping +
              ' ms</td></tr>',
          )
          .join('') +
        '</table><br>' +
        (result
          ? 'Next round in ' + clock(state.time)
          : join.practice
            ? 'Solo practice'
            : 'Room ' + code + ' • Esc to invite'),
    )
  }
}
const icons: string[] = []
function icon(i: number) {
  return (icons[i] ??= itemSprite(i).toDataURL())
}
function drawWheel() {
  if (!p) return
  const q = p,
    recipe = recipes[selected[0] * 12 + (selected[1] - 3) * 4 + (selected[2] < 0 ? 0 : selected[2] - 5)]
  const reason =
    q.guns[1] && q.guns[2]
      ? 'Drop a gun [G]'
      : !recipe.needs.every((n) => q.bag[n])
        ? 'Missing parts'
        : q.craft
          ? 'Building…'
          : 'Build [Enter]'
  const content =
    parts
      .map((n, i) => {
        const a = ((i - 1) * Math.PI * 2) / 9
        return (
          '<button data-part="' +
          i +
          '" style="left:' +
          (50 + 40 * Math.sin(a)) +
          '%;top:' +
          (50 - 40 * Math.cos(a)) +
          '%" class="' +
          (selected.includes(i) ? 'selected' : '') +
          '" ' +
          (q.bag[i] ? '' : 'disabled') +
          '>' +
          '<img width="34" height="34" style="display:block;margin:auto" src="' +
          icon(i) +
          '">' +
          n +
          ' ×' +
          q.bag[i] +
          '</button>'
        )
      })
      .join('') +
    '<div class="core"><strong style="color:' +
    palette[recipe.style] +
    '">' +
    recipe.name +
    '</strong><br>DMG ' +
    recipe.damage +
    ' • MAG ' +
    recipe.capacity +
    '<br>Base + module<br>' +
    ['Optional modifier', 'Tape • larger mag', 'Spring • faster', 'Battery • damage'][recipe.mod] +
    '<button id="build" ' +
    (reason.startsWith('Build ') ? '' : 'disabled') +
    '>' +
    reason +
    '</button><br>Q • Close</div>'
  if (el('wheel').dataset.content === content) return
  el('wheel').dataset.content = content
  html('wheel', content)
  el('wheel')
    .querySelectorAll<HTMLButtonElement>('[data-part]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const i = Number(b.dataset.part),
            j = Math.floor(i / 3)
          selected[j] = j === 2 && selected[j] === i ? -1 : i
          drawWheel()
        }),
    )
  el('build').onclick = () => {
    craft = recipe.id
    resume()
  }
}
function toggle() {
  if (wheel) {
    resume()
    return
  }
  if (dead || paused || !g || g.phase === 'results' || !p) return
  const bag = p.bag
  if (!bag[selected[0]]) selected[0] = [0, 1, 2].find((i) => bag[i]) ?? 0
  if (!bag[selected[1]]) selected[1] = [3, 4, 5].find((i) => bag[i]) ?? 3
  if (!bag[selected[2]]) selected[2] = -1
  wheel = true
  keys &= ~192
  tap = 0
  unlock()
  el('wheel').hidden = false
  drawWheel()
}
const codes: Record<string, number> = {
  KeyW: 1,
  KeyS: 2,
  KeyA: 4,
  KeyD: 8,
  ShiftLeft: 16,
  Space: 32,
  KeyE: 256,
  KeyG: 512,
  KeyR: 1024,
  Digit1: 2048,
  Digit2: 4096,
  Digit3: 8192,
}
window.addEventListener('keydown', (e) => {
  if (!g || paused || e.ctrlKey || e.altKey || e.metaKey) return
  e.preventDefault()
  if (e.repeat) return
  if (e.code === 'Escape') {
    if (wheel) resume()
    else pause()
    return
  }
  if (e.code === 'KeyQ') {
    toggle()
    return
  }
  if (wheel && e.code === 'Enter') {
    el('build').click()
    return
  }
  if (e.code === 'Tab') scores = true
  const key = codes[e.code] || 0
  if (key >= 512) tap |= key
  else keys |= key
})
window.addEventListener('keyup', (e) => {
  keys &= ~(codes[e.code] || 0)
  if (e.code === 'Tab') scores = false
})
window.addEventListener('blur', clear)
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && g && !wheel && !paused) pause()
})
game.addEventListener('contextmenu', (e) => e.preventDefault())
game.addEventListener('mousedown', (e) => {
  if (wheel || paused) return
  if (!document.pointerLockElement) {
    lock()
    return
  }
  const bit = e.button === 0 ? 64 : e.button === 2 ? 128 : 0
  keys |= bit
  tap |= bit
})
window.addEventListener('mouseup', (e) => (keys &= ~(e.button === 0 ? 64 : 128)))
document.addEventListener('mousemove', (e) => {
  if (!p || wheel || paused || !document.pointerLockElement) return
  p.yaw += e.movementX * 0.00045 * settings.sensitivity
  p.pitch = clamp(p.pitch - e.movementY * 0.00045 * settings.sensitivity, -1.5, 1.5)
})
function frame(t: number) {
  requestAnimationFrame(frame)
  if (!g || !p || !ws || ws.readyState !== 1) return
  bank += Math.min(0.1, (t - last) / 1000)
  last = t
  const frames: Input[] = []
  while (bank >= DT) {
    bank -= DT
    const input = { seq: ++seq, keys: keys | tap, yaw: p.yaw, pitch: p.pitch, craft }
    tap = 0
    craft = undefined
    if (p.hp && g.phase !== 'results') {
      move(p, input)
      queued.push(input)
    }
    frames.push(input)
  }
  if (frames.length) ws.send(JSON.stringify({ type: 'input', frames }))
  if (queued.length > 30) queued.splice(0, queued.length - 30)
  view.render(g, p, t, settings.shake, prev, clamp((t - snapshot) / 50, 0, 1))
}
requestAnimationFrame(frame)
