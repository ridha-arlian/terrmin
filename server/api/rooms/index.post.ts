import { defineEventHandler, setResponseHeader, setResponseStatus } from 'h3'
import {
  MAX_CREATE_BODY_BYTES,
  parseCreateRoomInput,
  RATE_LIMITS,
} from '../../../shared/room'
import { ApiError, readJsonPayload, sendJsonError } from '../../utils/api'
import { enforceRateLimit } from '../../utils/rateLimitHttp'
import { getRoomBackend } from '../../utils/roomBackend'

function generateSlug(): string {
  const bytes = new Uint8Array(4)
  globalThis.crypto.getRandomValues(bytes)
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

export default defineEventHandler(async (event) => {
  try {
    await enforceRateLimit(event, 'create', RATE_LIMITS.create)

    const raw = await readJsonPayload(event, MAX_CREATE_BODY_BYTES)
    const input = parseCreateRoomInput(raw, Date.now())
    if (!input) {
      throw new ApiError(400, 'invalid_room', 'Room details are not valid.')
    }

    const backend = getRoomBackend(event)
    let lastConflict: unknown = null
    for (let attempt = 0; attempt < 4; attempt++) {
      const slug = generateSlug()
      const result = await backend.create(slug, input)
      if (result.ok) {
        setResponseStatus(event, 201)
        setResponseHeader(event, 'cache-control', 'no-store')
        return result.snapshot
      }
      if (result.code !== 'room_exists') {
        throw new ApiError(result.status, result.code, result.message, result.retryAfter)
      }
      lastConflict = result
    }

    console.error('[rooms] slug collision', lastConflict)
    throw new ApiError(500, 'slug_collision', 'Could not allocate a room link. Try again.')
  }
  catch (error) {
    return sendJsonError(event, error)
  }
})
