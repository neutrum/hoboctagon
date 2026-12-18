declare module 'ws' {
  import { EventEmitter } from 'node:events'
  import type { Server } from 'node:http'
  export class WebSocketServer extends EventEmitter {
    constructor(options: { server: Server; path: string; maxPayload: number })
  }
  export class WebSocket extends EventEmitter {
    send(data: string): void
    close(): void
    terminate(): void
    readyState: number
    bufferedAmount: number
  }
}
