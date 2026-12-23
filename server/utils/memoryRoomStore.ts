import {
  createRoomState,
  RATE_LIMITS,
  reduceRoomAction,
  toRoomSnapshot,
  type CreateRoomInput,
  type RoomActionError,
  type RoomSnapshot,
  type RoomState,
} from '../../shared/room'
import { consumeMemoryBucket } from './rateLimitCore'

const PRESENCE_TTL_MS = 15_000

interface MemoryRoomRecord {
  state: RoomState
  presence: Map<string, number>
}

interface MemoryRoomGlobals {
  __terrminRooms?: Map<string, MemoryRoomRecord>
}

type MemoryMutationResult = { ok: true, snapshot: RoomSnapshot } | RoomActionError

function getRooms(): Map<string, MemoryRoomRecord> {
  const scope = globalThis as MemoryRoomGlobals
  scope.__terrminRooms ??= new Map()
  return scope.__terrminRooms
}

function touchPresence(record: MemoryRoomRecord, sessionId: string | undefined, now: number): void {
  if (!sessionId) return
  record.presence.set(sessionId, now)
}

function getPresence(record: MemoryRoomRecord, now: number): { online: number, sessions: string[] } {
  const sessions: string[] = []
  for (const [sessionId, lastSeen] of record.presence) {
    if (now - lastSeen <= PRESENCE_TTL_MS) sessions.push(sessionId)
    else record.presence.delete(sessionId)
  }
  return { online: sessions.length, sessions }
}

function snapshotOf(record: MemoryRoomRecord, now: number): RoomSnapshot {
  return toRoomSnapshot(record.state, getPresence(record, now), now)
}

export function memoryCreate(
  slug: string,
  input: CreateRoomInput,
  now: number = Date.now(),
): { ok: true, snapshot: RoomSnapshot } | RoomActionError {
  const rooms = getRooms()
  const existing = rooms.get(slug)
  if (existing) {
    if (existing.state.room.expiresAt > now) {
      return {
        ok: false,
        status: 409,
        code: 'room_exists',
        message: 'That room link is already in use.',
      }
    }
    rooms.delete(slug)
  }

  const state = createRoomState(slug, input, now)
  const record: MemoryRoomRecord = { state, presence: new Map() }
  rooms.set(slug, record)
  return { ok: true, snapshot: snapshotOf(record, now) }
}

export function memoryGetState(
  slug: string,
  sessionId: string | undefined,
  now: number = Date.now(),
): { status: 'ok', snapshot: RoomSnapshot } | { status: 'gone' } | { status: 'expired' } {
  const rooms = getRooms()
  const record = rooms.get(slug)
  if (!record) return { status: 'gone' }

  if (record.state.room.expiresAt <= now) {
    rooms.delete(slug)
    return { status: 'expired' }
  }

  touchPresence(record, sessionId, now)
  return { status: 'ok', snapshot: snapshotOf(record, now) }
}

export function memoryMutate(
  slug: string,
  sessionId: string,
  rawAction: unknown,
  now: number = Date.now(),
): MemoryMutationResult {
  const rooms = getRooms()
  const record = rooms.get(slug)
  if (!record) {
    return {
      ok: false,
      status: 404,
      code: 'room_not_found',
      message: 'This room is gone.',
    }
  }

  if (record.state.room.expiresAt <= now) {
    rooms.delete(slug)
    return {
      ok: false,
      status: 410,
      code: 'room_expired',
      message: 'This room expired.',
    }
  }

  touchPresence(record, sessionId, now)

  const limit = consumeMemoryBucket(
    `room:${slug}:mut:${sessionId}`,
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

  const result = reduceRoomAction(record.state, sessionId, rawAction, now)
  if (!result.ok) return result

  record.state = result.state
  return { ok: true, snapshot: snapshotOf(record, now) }
}
