import { DurableObject } from 'cloudflare:workers'
import {
  createRoomState,
  isValidRoomSlug,
  isValidSessionId,
  MAX_WS_CONNECTIONS,
  MAX_WS_CONNECTIONS_PER_SESSION,
  MAX_WS_MESSAGE_BYTES,
  parseCreateRoomInput,
  RATE_LIMITS,
  reduceRoomAction,
  toRoomSnapshot,
  type RoomActionError,
  type RoomServerMessage,
  type RoomSnapshot,
  type RoomState,
  type StoredRoomCity,
} from '../../shared/room'
import { consumeSqlBucket, RATE_LIMIT_SCHEMA } from './rateLimitSql'

const ROOM_SCHEMA = `
  CREATE TABLE IF NOT EXISTS rooms (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    date TEXT NOT NULL,
    duration INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    confirmed_start INTEGER,
    confirmed_end INTEGER,
    confirmed_date TEXT,
    confirmed_at INTEGER
  );
  CREATE TABLE IF NOT EXISTS cities (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    timezone TEXT NOT NULL,
    person TEXT NOT NULL,
    work_start INTEGER NOT NULL,
    work_end INTEGER NOT NULL,
    session_id TEXT,
    kind TEXT NOT NULL DEFAULT 'city',
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
`

interface RoomRow {
  slug: string
  name: string
  date: string
  duration: number
  created_at: number
  expires_at: number
  confirmed_start: number | null
  confirmed_end: number | null
  confirmed_date: string | null
  confirmed_at: number | null
}

interface CityRow {
  id: string
  label: string
  timezone: string
  person: string
  work_start: number
  work_end: number
  session_id: string | null
  kind: string
  hidden: number
  created_at: number
}

interface SocketAttachment {
  sessionId: string
  connectionId: string
}

type MutationResult = { ok: true, snapshot: RoomSnapshot } | RoomActionError

function jsonResponse(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...headers,
    },
  })
}

function errorResponse(
  status: number,
  code: string,
  message: string,
  retryAfter?: number,
): Response {
  const headers: Record<string, string> = {}
  if (retryAfter !== undefined) headers['retry-after'] = String(retryAfter)
  return jsonResponse({ error: { code, message, retryAfter } }, status, headers)
}

export class RoomDurableObject extends DurableObject {
  private readonly sql: any

  constructor(ctx: any, env: any) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(ROOM_SCHEMA)
    this.sql.exec(RATE_LIMIT_SCHEMA)
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      return this.handleUpgrade(request)
    }

    const url = new URL(request.url)

    if (request.method === 'GET' && url.pathname === '/state') {
      const state = this.loadState()
      if (!state) return jsonResponse({ status: 'gone' })
      if (this.isExpired(state, Date.now())) {
        await this.destroyRoom()
        return jsonResponse({ status: 'expired' })
      }
      return jsonResponse({
        status: 'ok',
        snapshot: this.buildSnapshot(state, Date.now()),
      })
    }

    if (request.method === 'POST' && url.pathname === '/create') {
      return this.handleCreate(request)
    }

    if (request.method === 'POST' && url.pathname === '/mutate') {
      return this.handleMutate(request)
    }

    return errorResponse(404, 'not_found', 'Not found.')
  }

  private async handleCreate(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const slug = url.searchParams.get('slug') ?? ''

    if (!isValidRoomSlug(slug)) {
      return errorResponse(400, 'invalid_slug', 'That room link is not valid.')
    }

    let payload: unknown
    try {
      payload = await request.json()
    }
    catch {
      return errorResponse(400, 'invalid_json', 'Request body must be JSON.')
    }

    const now = Date.now()
    const input = parseCreateRoomInput(payload, now)
    if (!input) return errorResponse(400, 'invalid_room', 'Room details are not valid.')

    const existing = this.loadState()
    if (existing) {
      if (!this.isExpired(existing, now)) {
        return errorResponse(409, 'room_exists', 'That room link is already in use.')
      }
      await this.destroyRoom()
    }

    const state = createRoomState(slug, input, now)
    this.insertRoom(state)
    this.replaceCities(state.cities)
    await this.ctx.storage.setAlarm(state.room.expiresAt)

    return jsonResponse(
      { status: 'created', snapshot: this.buildSnapshot(state, now) },
      201,
    )
  }

  private async handleMutate(request: Request): Promise<Response> {
    let payload: { sessionId?: unknown, action?: unknown }
    try {
      payload = await request.json() as typeof payload
    }
    catch {
      return errorResponse(400, 'invalid_json', 'Request body must be JSON.')
    }

    if (!isValidSessionId(payload.sessionId)) {
      return errorResponse(400, 'invalid_session', 'A valid room session is required.')
    }

    const result = await this.mutateAndBroadcast(payload.sessionId, payload.action)
    if (!result.ok) {
      return errorResponse(result.status, result.code, result.message, result.retryAfter)
    }
    return jsonResponse(result.snapshot)
  }

  private async handleUpgrade(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const sessionId = url.searchParams.get('session') ?? ''
    if (!isValidSessionId(sessionId)) {
      return errorResponse(400, 'invalid_session', 'A valid room session is required.')
    }

    const state = this.loadState()
    if (!state) return errorResponse(404, 'room_not_found', 'This room is gone.')

    const now = Date.now()
    if (this.isExpired(state, now)) {
      await this.destroyRoom()
      return errorResponse(410, 'room_expired', 'This room expired.')
    }

    const existingSockets = this.ctx.getWebSockets() as any[]
    if (existingSockets.length >= MAX_WS_CONNECTIONS) {
      return errorResponse(
        429,
        'too_many_connections',
        'This room has too many open connections. Try again shortly.',
        5,
      )
    }

    const sessionSockets = existingSockets.filter((socket) => {
      const attachment = this.getAttachment(socket)
      return attachment?.sessionId === sessionId
    })
    if (sessionSockets.length >= MAX_WS_CONNECTIONS_PER_SESSION) {
      return errorResponse(
        429,
        'too_many_connections',
        'You have too many open connections to this room. Close a tab and try again.',
        5,
      )
    }

    const pair = new (globalThis as any).WebSocketPair()
    const client = pair[0]
    const server = pair[1]
    this.ctx.acceptWebSocket(server)
    const attachment: SocketAttachment = {
      sessionId,
      connectionId: crypto.randomUUID(),
    }
    server.serializeAttachment(attachment)

    const snapshot = this.buildSnapshot(state, now, undefined, server)
    this.send(server, { type: 'snapshot', snapshot })
    this.broadcast({ type: 'snapshot', snapshot }, server)

    return new Response(null, { status: 101, webSocket: client } as any)
  }

  private async mutateAndBroadcast(sessionId: string, rawAction: unknown): Promise<MutationResult> {
    const state = this.loadState()
    if (!state) {
      return {
        ok: false,
        status: 404,
        code: 'room_not_found',
        message: 'This room is gone.',
      }
    }

    const now = Date.now()
    if (this.isExpired(state, now)) {
      await this.destroyRoom()
      return {
        ok: false,
        status: 410,
        code: 'room_expired',
        message: 'This room expired.',
      }
    }

    const limit = consumeSqlBucket(
      this.sql,
      `mut:${sessionId}`,
      { limit: RATE_LIMITS.mutate.limit, windowMs: RATE_LIMITS.mutate.windowMs },
      now,
    )
    if (!limit.allowed) {
      return {
        ok: false,
        status: 429,
        code: 'rate_limited',
        message: `Too many changes. Try again in ${limit.retryAfter}s.`,
        retryAfter: limit.retryAfter,
      }
    }

    const result = reduceRoomAction(state, sessionId, rawAction, now)
    if (!result.ok) return result

    this.updateRoom(result.state)
    this.replaceCities(result.state.cities)
    const snapshot = this.buildSnapshot(result.state, now)
    this.broadcast({ type: 'snapshot', snapshot })
    return { ok: true, snapshot }
  }

  private loadState(): RoomState | null {
    const rows = this.sql.exec('SELECT * FROM rooms LIMIT 1').toArray() as RoomRow[]
    const room = rows[0]
    if (!room) return null

    const cityRows = this.sql.exec(
      'SELECT * FROM cities ORDER BY created_at, id',
    ).toArray() as CityRow[]

    return {
      room: {
        slug: room.slug,
        name: room.name,
        date: room.date,
        duration: room.duration,
        createdAt: room.created_at,
        expiresAt: room.expires_at,
        confirmed: room.confirmed_start !== null && room.confirmed_end !== null
          ? {
              start: room.confirmed_start,
              end: room.confirmed_end,
              ...(room.confirmed_date ? { date: room.confirmed_date } : {}),
            }
          : null,
        confirmedAt: room.confirmed_at,
      },
      cities: cityRows.map(row => ({
        id: row.id,
        label: row.label,
        timezone: row.timezone,
        person: row.person,
        workStart: row.work_start,
        workEnd: row.work_end,
        sessionId: row.session_id,
        kind: row.kind === 'viewer' ? 'viewer' : 'city',
        hidden: row.hidden === 1,
        createdAt: row.created_at,
      })),
    }
  }

  private insertRoom(state: RoomState): void {
    const room = state.room
    this.sql.exec(
      `INSERT INTO rooms (
        slug, name, date, duration, created_at, expires_at,
        confirmed_start, confirmed_end, confirmed_date, confirmed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      room.slug,
      room.name,
      room.date,
      room.duration,
      room.createdAt,
      room.expiresAt,
      room.confirmed?.start ?? null,
      room.confirmed?.end ?? null,
      room.confirmed?.date ?? null,
      room.confirmedAt,
    )
  }

  private updateRoom(state: RoomState): void {
    const room = state.room
    this.sql.exec(
      `UPDATE rooms SET
        name = ?,
        date = ?,
        duration = ?,
        expires_at = ?,
        confirmed_start = ?,
        confirmed_end = ?,
        confirmed_date = ?,
        confirmed_at = ?
      WHERE slug = ?`,
      room.name,
      room.date,
      room.duration,
      room.expiresAt,
      room.confirmed?.start ?? null,
      room.confirmed?.end ?? null,
      room.confirmed?.date ?? null,
      room.confirmedAt,
      room.slug,
    )
  }

  private replaceCities(cities: StoredRoomCity[]): void {
    const existingRows = this.sql.exec('SELECT id FROM cities').toArray() as Array<{ id: string }>
    const nextIds = new Set(cities.map(city => city.id))
    for (const row of existingRows) {
      if (!nextIds.has(row.id)) {
        this.sql.exec('DELETE FROM cities WHERE id = ?', row.id)
      }
    }

    for (const city of cities) {
      this.sql.exec(
        `INSERT INTO cities (
          id, label, timezone, person, work_start, work_end,
          session_id, kind, hidden, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          label = excluded.label,
          timezone = excluded.timezone,
          person = excluded.person,
          work_start = excluded.work_start,
          work_end = excluded.work_end,
          session_id = excluded.session_id,
          kind = excluded.kind,
          hidden = excluded.hidden,
          created_at = excluded.created_at`,
        city.id,
        city.label,
        city.timezone,
        city.person,
        city.workStart,
        city.workEnd,
        city.sessionId,
        city.kind,
        city.hidden ? 1 : 0,
        city.createdAt,
      )
    }
  }

  private isExpired(state: RoomState, now: number): boolean {
    return state.room.expiresAt <= now
  }

  private buildSnapshot(
    state: RoomState,
    now: number,
    exclude?: any,
    include?: any,
  ): RoomSnapshot {
    return toRoomSnapshot(state, this.getPresence(exclude, include), now)
  }

  private getPresence(
    exclude?: any,
    include?: any,
  ): { online: number, sessions: string[] } {
    const sessions: string[] = []
    const sockets = this.ctx.getWebSockets() as any[]
    const seenSockets = new Set<any>()

    const addSocket = (socket: any) => {
      if (!socket || socket === exclude || seenSockets.has(socket)) return
      seenSockets.add(socket)
      const attachment = this.getAttachment(socket)
      if (attachment && !sessions.includes(attachment.sessionId)) {
        sessions.push(attachment.sessionId)
      }
    }

    for (const socket of sockets) addSocket(socket)
    if (include) addSocket(include)

    return { online: sessions.length, sessions }
  }

  private getAttachment(socket: any): SocketAttachment | null {
    try {
      const attachment = socket.deserializeAttachment() as SocketAttachment | null
      if (attachment?.sessionId && attachment?.connectionId) return attachment
    }
    catch {
      // Ignore sockets without usable metadata.
    }
    return null
  }

  private send(socket: any, message: RoomServerMessage): void {
    try {
      socket.send(JSON.stringify(message))
    }
    catch {
      // Socket already closed.
    }
  }

  private broadcast(message: RoomServerMessage, except?: any): void {
    for (const socket of this.ctx.getWebSockets() as any[]) {
      if (socket === except) continue
      this.send(socket, message)
    }
  }

  private broadcastSnapshot(except?: any): void {
    const state = this.loadState()
    if (!state) return
    const now = Date.now()
    if (this.isExpired(state, now)) return
    const snapshot = this.buildSnapshot(state, now, except)
    this.broadcast({ type: 'snapshot', snapshot }, except)
  }

  async webSocketMessage(socket: any, message: string | ArrayBuffer): Promise<void> {
    const attachment = this.getAttachment(socket)
    if (!attachment) {
      try {
        socket.close(1008, 'invalid_session')
      }
      catch {
        // Already closed.
      }
      return
    }

    const text = typeof message === 'string'
      ? message
      : new TextDecoder().decode(message)
    const bytes = new TextEncoder().encode(text).byteLength
    if (bytes > MAX_WS_MESSAGE_BYTES) {
      this.send(socket, {
        type: 'error',
        id: null,
        code: 'payload_too_large',
        message: 'That message is too large.',
      })
      try {
        socket.close(1009, 'payload_too_large')
      }
      catch {
        // Already closed.
      }
      return
    }

    const now = Date.now()
    const limit = consumeSqlBucket(
      this.sql,
      `ws:${attachment.sessionId}`,
      { limit: RATE_LIMITS.wsMessage.limit, windowMs: RATE_LIMITS.wsMessage.windowMs },
      now,
    )
    if (!limit.allowed) {
      this.send(socket, {
        type: 'error',
        id: null,
        code: 'rate_limited',
        message: `Too many messages. Slow down for ${limit.retryAfter}s.`,
        retryAfter: limit.retryAfter,
      })
      return
    }

    let payload: Record<string, unknown>
    try {
      payload = JSON.parse(text) as Record<string, unknown>
    }
    catch {
      this.send(socket, {
        type: 'error',
        id: null,
        code: 'invalid_message',
        message: 'Message must be JSON.',
      })
      return
    }

    if (payload?.type === 'ping') {
      this.send(socket, { type: 'pong' })
      return
    }

    if (payload?.type !== 'action') {
      this.send(socket, {
        type: 'error',
        id: null,
        code: 'invalid_message',
        message: 'Unknown message type.',
      })
      return
    }

    const id = typeof payload.id === 'string' || typeof payload.id === 'number'
      ? payload.id
      : null
    const result = await this.mutateAndBroadcast(attachment.sessionId, payload.action)
    if (result.ok) {
      this.send(socket, { type: 'ack', id: id ?? 0 })
    }
    else {
      this.send(socket, {
        type: 'error',
        id,
        code: result.code,
        message: result.message,
        ...(result.retryAfter !== undefined ? { retryAfter: result.retryAfter } : {}),
      })
    }
  }

  async webSocketClose(socket: any, code: number, reason: string, _wasClean: boolean): Promise<void> {
    try {
      socket.close(code, reason || 'closed')
    }
    catch {
      // Already closed.
    }
    this.broadcastSnapshot(socket)
  }

  async webSocketError(socket: any, _error: unknown): Promise<void> {
    try {
      socket.close(1011, 'socket_error')
    }
    catch {
      // Already closed.
    }
    this.broadcastSnapshot(socket)
  }

  async alarm(): Promise<void> {
    const state = this.loadState()
    if (!state) {
      await this.ctx.storage.deleteAlarm()
      return
    }

    const now = Date.now()
    if (!this.isExpired(state, now)) {
      await this.ctx.storage.setAlarm(state.room.expiresAt)
      return
    }

    await this.destroyRoom()
  }

  private async destroyRoom(): Promise<void> {
    for (const socket of this.ctx.getWebSockets() as any[]) {
      try {
        socket.close(4001, 'room_expired')
      }
      catch {
        // Already closed.
      }
    }
    this.sql.exec('DELETE FROM cities')
    this.sql.exec('DELETE FROM rooms')
    this.sql.exec('DELETE FROM rate_buckets')
    await this.ctx.storage.deleteAlarm()
  }
}
