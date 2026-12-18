import http from 'node:http'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { WebSocketServer, type WebSocket } from 'ws'
import { game, player, step, bot } from '../../packages/simulation.ts'
import type { ResultsSink, Player, ServerMessage, ClientMessage } from '../../packages/shared.ts'
import { clamp, type Input } from '../../packages/map.ts'

const port = Number(process.env.PORT ?? 8787)
const dev = process.argv.includes('--dev')
const vite = dev
  ? await (
      await import('vite')
    ).createServer({
      root: 'apps/client',
      server: { middlewareMode: true, hmr: false, fs: { allow: [process.cwd()] } },
    })
  : null
const server = http.createServer(async (req, res) => {
  if (req.url === '/health') {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ rooms: rooms.size }))
    return
  }
  if (vite) {
    vite.middlewares(req, res)
    return
  }
  const name = req.url!.split('?')[0].slice(1) || 'index.html'
  if (!/^[a-zA-Z0-9_./-]+$/.test(name) || name.includes('..') || name.startsWith('/')) {
    res.writeHead(400).end()
    return
  }
  try {
    const file = await readFile(path.join('dist', name))
    const types: Record<string, string> = {
      '.html': 'text/html',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.png': 'image/png',
      '.svg': 'image/svg+xml',
      '.woff2': 'font/woff2',
    }
    res.setHeader('content-type', types[path.extname(name)] || 'application/octet-stream')
    res.end(file)
  } catch {
    res.writeHead(404).end('Build the game with npm run build first.')
  }
})
type Seat = {
  p: Player
  socket: WebSocket | null
  token: string
  until: number
  held?: Input
  grace?: number
  queue: Input[]
  last: number
  stamp: number
}
type Room = { code: string; g: ReturnType<typeof game>; seats: Seat[]; practice: boolean }
// Swap this sink for persistence when player accounts are introduced.
const results: ResultsSink = {
  record(result) {
    console.info('Round ended', result.room, result.scores.length)
  },
}
const rooms = new Map<string, Room>()
function send(ws: WebSocket, m: ServerMessage) {
  if (ws.readyState === 1) ws.send(JSON.stringify(m))
}
function fail(ws: WebSocket, message: string) {
  send(ws, { type: 'error', message })
  ws.close()
}
function room(practice: boolean) {
  let code: string
  do {
    code = randomBytes(3).toString('hex').toUpperCase()
  } while (rooms.has(code))
  const r = { code, practice, g: game(practice), seats: [] }
  rooms.set(code, r)
  return r
}
const wss = new WebSocketServer({ server, path: '/play', maxPayload: 4096 })
wss.on('connection', (ws: WebSocket) => {
  let r: Room | undefined,
    s: Seat | undefined,
    leaving = false
  const timeout = setTimeout(() => {
    if (!s) ws.close()
  }, 8000)
  ws.on('error', () => ws.terminate())
  ws.on('close', () => {
    clearTimeout(timeout)
    if (s && s.socket === ws) {
      s.socket = null
      s.p.online = false
      s.until = leaving ? 0 : Date.now() + 30000
      s.held = undefined
      s.queue = []
    }
  })
  ws.on('message', (data: Buffer) => {
    try {
      const m: ClientMessage = JSON.parse(data.toString())
      if (!s) {
        if (
          m.type !== 'join' ||
          typeof m.name !== 'string' ||
          !Number.isInteger(m.skin) ||
          m.skin < 0 ||
          m.skin > 7
        )
          return fail(ws, 'Invalid fighter')
        if (!m.room && rooms.size >= 100) return fail(ws, 'Server busy')
        r = m.room ? rooms.get(m.room) : room(!!m.practice)
        if (!r) return fail(ws, 'Room not found. Check the code.')
        const old = r.seats.find((x) => x.token === m.token && x.until > Date.now() && !x.socket)
        if (old) {
          s = old
          s.socket = ws
          s.p.online = true
          s.last = s.p.ack = 0
          s.stamp = Date.now()
        } else {
          if (m.token) return fail(ws, 'Reconnect expired. Join again.')
          if (r.seats.length >= (r.practice ? 1 : 8))
            return fail(ws, r.practice ? 'Private practice' : 'Room full')
          const preferred =
            m.name
              .replace(/[^\p{L}\p{N} _.-]/gu, '')
              .trim()
              .slice(0, 16) || 'Hobo'
          let name = preferred,
            n = 1
          while (r.g.players.some((q) => q.name === name)) name = preferred + ' ' + ++n
          const p = player(r.g, randomBytes(6).toString('hex'), name, m.skin)
          s = {
            p,
            socket: ws,
            token: randomBytes(24).toString('hex'),
            until: 0,
            queue: [],
            last: 0,
            stamp: Date.now(),
          }
          r.seats.push(s)
          if (r.practice) {
            const b = player(r.g, 'bot', 'Rudo [CPU]', 1)
            Object.assign(b, { x: -7, y: 0, z: -5 })
          }
        }
        send(ws, { type: 'welcome', code: r.code, token: s.token, id: s.p.id })
        return
      }
      if (m.type === 'leave') {
        leaving = true
        ws.close()
        return
      }
      if (m.type === 'pong' && m.stamp === s.stamp) s.p.ping = Date.now() - s.stamp
      if (m.type !== 'input' || !Array.isArray(m.frames) || m.frames.length > 10) return
      for (const f of m.frames) {
        if (
          !Number.isSafeInteger(f.seq) ||
          f.seq <= s.last ||
          !Number.isFinite(f.yaw) ||
          !Number.isFinite(f.pitch) ||
          !Number.isInteger(f.keys)
        )
          continue
        s.last = f.seq
        if (s.queue.length >= 10) s.queue.shift()
        s.queue.push({
          seq: f.seq,
          yaw: f.yaw % (Math.PI * 2),
          pitch: clamp(f.pitch, -1.5, 1.5),
          keys: f.keys & 16383,
          craft: Number.isInteger(f.craft) && f.craft! >= 0 && f.craft! < 36 ? f.craft : undefined,
        })
      }
    } catch {
      fail(ws, 'Invalid message')
    }
  })
})
let next = performance.now()
function tick() {
  const now = Date.now()
  for (const [code, r] of rooms) {
    const g = r.g,
      inputs = new Map<string, Input>()
    r.seats = r.seats.filter((s) => {
      if (!s.socket && s.until <= now) {
        g.players = g.players.filter((p) => p !== s.p)
        return false
      }
      if (s.socket && s.queue.length) {
        const frame = s.queue.shift()!
        inputs.set(s.p.id, frame)
        // Bridge small frame gaps without repeating discrete commands.
        s.held = { ...frame, keys: frame.keys & 255, craft: undefined }
        s.grace = 3
      } else if (s.socket && s.held && s.grace) {
        inputs.set(s.p.id, s.held)
        s.grace--
      }
      return true
    })
    if (!r.seats.length) {
      rooms.delete(code)
      continue
    }
    if (r.practice) inputs.set('bot', bot(g, g.players[1]))
    const reporting = g.phase !== 'results'
    step(g, inputs)
    if (reporting && g.phase === 'results')
      results.record({
        room: code,
        winner: g.winner,
        scores: g.players.map(({ id, name, frags, deaths }) => ({ id, name, frags, deaths })),
      })
    if (g.tick % 3 === 0) {
      const packet = JSON.stringify({ type: 'state', state: g })
      for (const s of r.seats)
        if (s.socket && s.socket.readyState === 1) {
          if (s.socket.bufferedAmount > 512000) {
            s.socket.terminate()
            continue
          }
          s.socket.send(packet)
          if (g.tick % 120 === 0) {
            s.stamp = now
            send(s.socket, { type: 'ping', stamp: now })
          }
        }
      g.events = []
    }
  }
}
function loop() {
  const now = performance.now()
  if (next < now - 200) next = now
  while (next <= now) {
    tick()
    next += 1000 / 60
  }
  setTimeout(loop, Math.max(1, next - performance.now()))
}
server.listen(port, process.env.HOST ?? '0.0.0.0', () => {
  console.log('Hoboctagon http://localhost:' + port)
  loop()
})
