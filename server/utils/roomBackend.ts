import type {
  CreateRoomInput,
  RoomActionError,
  RoomSnapshot,
} from '../../shared/room'
import { memoryCreate, memoryGetState, memoryMutate } from './memoryRoomStore'
import { getRuntimeEnv } from './runtime'

export type BackendCreateResult = { ok: true, snapshot: RoomSnapshot } | RoomActionError
export type BackendGetResult =
  | { status: 'ok', snapshot: RoomSnapshot }
  | { status: 'gone' }
  | { status: 'expired' }
export type BackendMutateResult = { ok: true, snapshot: RoomSnapshot } | RoomActionError

export interface RoomBackend {
  create: (slug: string, input: CreateRoomInput) => Promise<BackendCreateResult>
  get: (slug: string, sessionId?: string) => Promise<BackendGetResult>
  mutate: (slug: string, sessionId: string, action: unknown) => Promise<BackendMutateResult>
}

function parseDoError(payload: any, fallbackStatus: number): RoomActionError {
  const error = payload?.error
  return {
    ok: false,
    status: typeof error?.status === 'number' ? error.status : fallbackStatus,
    code: typeof error?.code === 'string' ? error.code : 'room_error',
    message: typeof error?.message === 'string' ? error.message : 'Room request failed.',
    ...(typeof error?.retryAfter === 'number' ? { retryAfter: error.retryAfter } : {}),
  }
}

function createDurableBackend(env: any): RoomBackend {
  async function call(slug: string, path: string, init?: RequestInit): Promise<Response> {
    const id = env.ROOM.idFromName(slug)
    const stub = env.ROOM.get(id)
    return stub.fetch(new Request(`https://room.internal${path}`, init))
  }

  return {
    async create(slug, input) {
      const response = await call(slug, `/create?slug=${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(input),
      })
      const payload = await response.json().catch(() => ({})) as any
      if (response.ok && payload?.snapshot) {
        return { ok: true, snapshot: payload.snapshot as RoomSnapshot }
      }
      return parseDoError(payload, response.status || 500)
    },

    async get(slug) {
      const response = await call(slug, '/state', { method: 'GET' })
      const payload = await response.json().catch(() => ({})) as any
      if (payload?.status === 'ok' && payload.snapshot) {
        return { status: 'ok', snapshot: payload.snapshot as RoomSnapshot }
      }
      if (payload?.status === 'expired') return { status: 'expired' }
      return { status: 'gone' }
    },

    async mutate(slug, sessionId, action) {
      const response = await call(slug, '/mutate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId, action }),
      })
      const payload = await response.json().catch(() => ({})) as any
      if (response.ok && payload?.room) {
        return { ok: true, snapshot: payload as RoomSnapshot }
      }
      return parseDoError(payload, response.status || 500)
    },
  }
}

function createMemoryBackend(): RoomBackend {
  return {
    async create(slug, input) {
      return memoryCreate(slug, input)
    },
    async get(slug, sessionId) {
      return memoryGetState(slug, sessionId)
    },
    async mutate(slug, sessionId, action) {
      return memoryMutate(slug, sessionId, action)
    },
  }
}

export function getRoomBackend(event: any): RoomBackend {
  const env = getRuntimeEnv(event)
  if (env?.ROOM && typeof env.ROOM.idFromName === 'function') {
    return createDurableBackend(env)
  }
  return createMemoryBackend()
}
