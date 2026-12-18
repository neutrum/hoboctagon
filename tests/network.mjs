import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'

const url = (process.env.URL || 'http://localhost:8787').replace(/^http/, 'ws') + '/play'
const clients = new Set()
async function until(check, timeout = 5000) {
  const end = Date.now() + timeout
  while (!check()) {
    if (Date.now() > end) throw new Error('Timed out waiting for ' + check.toString())
    await delay(20)
  }
}
async function connect(room, token, ms = 0) {
  const client = { socket: new WebSocket(url), seq: 0 }
  const socket = client.socket
  clients.add(client)
  client.send = (msg) =>
    setTimeout(() => {
      if (socket.readyState === 1) socket.send(JSON.stringify(msg))
    }, ms)
  socket.onopen = () => client.send({ type: 'join', room, token, name: 'Guest', skin: 2 })
  socket.onmessage = (e) =>
    setTimeout(() => {
      const m = JSON.parse(e.data)
      if (m.type === 'error') client.error = m.message
      if (m.type === 'welcome') Object.assign(client, m)
      if (m.type === 'state') client.g = m.state
      if (m.type === 'ping') client.send({ type: 'pong', stamp: m.stamp })
    }, ms)
  await until(() => client.error || client.g)
  return client
}
try {
  const a = await connect(undefined, undefined, 50)
  const b = await connect(a.code, undefined, 50)
  await until(() => a.g.players.length === 2)
  assert.equal(a.g.phase, 'playing')
  assert.notEqual(a.g.players[0].name, a.g.players[1].name)
  const input = (c, keys, craft) => {
    const p = c.g.players.find((q) => q.id === c.id),
      target = c.g.players.find((q) => q.id !== c.id)
    const yaw = Math.atan2(target.x - p.x, p.z - target.z)
    const pitch = Math.atan2(target.y - p.y - 0.32, Math.hypot(target.x - p.x, target.z - p.z))
    c.send({ type: 'input', frames: [0, 1, 2].map(() => ({ seq: ++c.seq, yaw, pitch, keys, craft })) })
  }
  const fight = setInterval(() => {
    if (!a.g || a.g.players.length < 2 || !b.g || b.g.players.length < 2) return
    input(a, 64, 0)
    input(b, 64)
  }, 50)
  try {
    await until(() => a.g.players[0].frags === 1 && b.g.players[1].deaths === 1, 9000)
    console.log('Both clients saw the same frag at 100ms simulated RTT')
    if (process.env.FULL_MATCH) {
      await until(() => a.g.phase === 'results' && b.g.phase === 'results', 240000)
      assert.equal(a.g.winner, b.g.winner)
      assert.equal(a.g.players[0].frags, 30)
      console.log('30-frag match won by', a.g.winner)
      await until(() => a.g.phase === 'playing' && a.g.players[0].frags === 0, 18000)
      console.log('Match rotated successfully')
    }
  } finally {
    clearInterval(fight)
  }
  b.socket.close()
  await until(() => !a.g.players[1].online)
  const bad = await connect(a.code, 'invalid')
  assert(bad.error)
  const recovered = await connect(a.code, b.token)
  assert.equal(recovered.id, b.id)
  assert.equal(recovered.g.players.length, 2)
  assert.equal(recovered.g.players[1].deaths, a.g.players[1].deaths)
  for (let n = 0; n < 6; n++) await connect(a.code)
  const extra = await connect(a.code)
  assert.equal(extra.error, 'Room full')
  console.log('Reconnect, identity, score and 8-seat capacity checks passed')
} finally {
  for (const c of clients)
    if (c.socket.readyState === 1) {
      c.socket.send(JSON.stringify({ type: 'leave' }))
      c.socket.close()
    }
}
