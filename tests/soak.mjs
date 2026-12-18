import assert from 'node:assert/strict'
const base = process.env.URL || 'http://localhost:8787'
const count = (await (await fetch(base + '/health')).json()).rooms
const clients = [],
  duration = Number(process.env.SECONDS || 1800)
let code,
  ended = false,
  states = 0
for (let n = 0; n < 8; n++)
  await new Promise((resolve, reject) => {
    const ws = new WebSocket(base.replace('http', 'ws') + '/play')
    clients.push(ws)
    ws.onopen = () => ws.send(JSON.stringify({ type: 'join', name: 'Test' + n, skin: n, room: code }))
    ws.onclose = () => {
      if (!ended) throw Error('early close')
    }
    ws.onerror = reject
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      if (m.type === 'welcome') {
        code = m.code
        resolve()
      }
      if (m.type === 'error') reject(Error(m.message))
      if (m.type === 'state') {
        states++
        assert(m.state.players.every((p) => Number.isFinite(p.x) && p.hp >= 0))
        if (ended) return
        const frames = [0, 1, 2].map((j) => ({
          seq: m.state.tick + j,
          keys: 65 + (n % 2 ? 4 : 8),
          yaw: m.state.tick / 120 + n,
          pitch: 0,
          craft: 0,
        }))
        ws.send(JSON.stringify({ type: 'input', frames }))
      }
    }
  })
console.log('8 connected', code, new Date())
setTimeout(async () => {
  ended = true
  clients.forEach((c) => c.close())
  console.log('states', states, new Date())
  assert(states > duration * 8 * 12)
  await new Promise((r) => setTimeout(r, 31500))
  assert.equal((await (await fetch(base + '/health')).json()).rooms, count)
  console.log('Room reclaimed')
}, duration * 1000)
